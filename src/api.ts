// nurunchu.com API (https://api.nurunchu.com/) からのデータ取得。
import type {
  AllSongsResponse,
  ApiError,
  ShowallResponse,
  Song,
  TargetDiff,
  UserRecord,
  VideosJson,
} from './types'
import { toFavoriteSet } from './favorites'
import { mergeSongData, parseStatsCsv, type StatsMap } from './musicData'

// ローカルの API (api/ で vp run dev) を使うときは .env.local に VITE_API_BASE=http://localhost:8787/v1
const API_BASE = (import.meta.env.VITE_API_BASE || 'https://api.nurunchu.com/v1').replace(/\/$/, '')

// 全曲データ (chunisupport ベース)
const SONGS_URL = `${API_BASE}/otoge-music/chunithm`
// 譜面動画情報 (functions/ の chuni-video-appender の出力)
const VIDEOS_URL = `${API_BASE}/otoge-music/files/musics/chunithm-videos.json`
// 達成人数の統計 (chunisupport の CSV。MASTER / ULTIMA の全譜面が 1 ファイルに入っている)
const STATS_URL = `${API_BASE}/otoge-music/files/stats/chunisupport_all_stat.csv`
// ユーザーデータ (chunisupport のプロキシ)
const USER_DATA_URL = `${API_BASE}/chunithm-userdata-proxy`
// お気に入り (ホワイトリストに入っているユーザーだけが使える)
const RECPLUS_URL = `${API_BASE}/recplus`

/**
 * 任意ファイルを取得する。未登録 (404) やネットワークエラーは null にして、全曲データの表示自体は止めない。
 */
async function fetchOptional(url: string): Promise<Response | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) {
      if (res.status !== 404) console.warn(`${url}: HTTP ${res.status}`)
      return null
    }
    return res
  } catch (e) {
    console.warn(`${url}: ${e instanceof Error ? e.message : String(e)}`)
    return null
  }
}

async function readVideos(res: Response | null): Promise<VideosJson['videos'] | null> {
  if (!res) return null
  try {
    const parsed: VideosJson = await res.json()
    return parsed && typeof parsed.videos === 'object' ? parsed.videos : null
  } catch (e) {
    console.warn('動画情報の解析に失敗しました', e)
    return null
  }
}

async function readStats(res: Response | null): Promise<StatsMap | null> {
  if (!res) return null
  try {
    return parseStatsCsv(await res.text())
  } catch (e) {
    console.warn('統計の解析に失敗しました', e)
    return null
  }
}

/** 全曲データを取得し、動画情報と統計をマージして返す。 */
export async function fetchAllSongs(): Promise<Song[]> {
  const [songsRes, videosRes, statsRes] = await Promise.all([
    fetch(SONGS_URL),
    fetchOptional(VIDEOS_URL),
    fetchOptional(STATS_URL),
  ])
  if (!songsRes.ok) {
    throw new Error(`全曲データの取得に失敗しました (HTTP ${songsRes.status})`)
  }
  const json: AllSongsResponse = await songsRes.json()
  if (!json || !Array.isArray(json.songs)) {
    throw new Error('全曲データの形式が不正です')
  }
  const [videos, stats] = await Promise.all([readVideos(videosRes), readStats(statsRes)])
  return mergeSongData(json.songs, videos, stats)
}

export class UserDataError extends Error {}

export interface UserData {
  /** プレイヤー名 (ゲーム内の名前)。API が返さなかった場合は空文字 */
  playerName: string
  records: UserRecord[]
}

/**
 * chunisupport ユーザーのプレイヤー名と、譜面ごとのプレイ記録を取得する (未プレイの譜面も is_played=false で含まれる)。
 * API がエラー (4xx/5xx) を返した場合や records が無い場合は UserDataError を投げる。
 */
export async function fetchUserData(userName: string): Promise<UserData> {
  const params = new URLSearchParams({ user_name: userName })
  let res: Response
  try {
    res = await fetch(`${USER_DATA_URL}?${params.toString()}`)
  } catch {
    throw new UserDataError('ユーザーデータの取得に失敗しました (ネットワークエラー)')
  }
  const json: ShowallResponse | ApiError | null = await res.json().catch(() => null)

  if (!res.ok) {
    const err = (json ?? {}) as ApiError
    const status = err.upstreamStatus ?? res.status
    if (status === 404) {
      // chunisupport は非公開ユーザーにも 404 を返す
      throw new UserDataError(
        '該当するユーザー ID が見つかりませんでした (非公開設定のユーザーは取得できません)。',
      )
    }
    if (status === 403) {
      throw new UserDataError('このユーザーのデータは非公開、またはアクセスが許可されていません。')
    }
    if (status === 400) {
      // 例: username_invalid_char (ユーザー ID に使えない文字が含まれている)
      throw new UserDataError(
        'ユーザー ID の形式が正しくありません。chunisupport のユーザー ID を確認してください。',
      )
    }
    if (status === 429) {
      throw new UserDataError(
        'アクセスが集中しています。しばらく待ってからもう一度お試しください。',
      )
    }
    throw new UserDataError(
      `ユーザーデータの取得に失敗しました (HTTP ${res.status}${
        err.upstreamStatus ? ` / upstream ${err.upstreamStatus}` : ''
      })`,
    )
  }

  if (!json || !('records' in json) || !Array.isArray((json as ShowallResponse).records)) {
    throw new UserDataError('譜面ごとのスコアを取得できませんでした。')
  }

  const data = json as ShowallResponse
  const name = data.player?.name
  return { playerName: typeof name === 'string' ? name : '', records: data.records }
}

// ===== お気に入り =====

/**
 * お気に入りの一覧を取得する。
 * お気に入り機能を使えないユーザー (ホワイトリストに入っていない) や、取得に失敗したときは null を返す
 * (一覧の表示自体は止めない)。
 */
export async function fetchFavorites(userName: string): Promise<Set<string> | null> {
  const user = encodeURIComponent(userName)
  try {
    const check = await fetch(`${RECPLUS_URL}/whitelist/${user}`)
    if (!check.ok) {
      console.warn(`お気に入りの利用可否を確認できませんでした (HTTP ${check.status})`)
      return null
    }
    const { allowed } = (await check.json()) as { allowed?: boolean }
    if (!allowed) return null

    const res = await fetch(`${RECPLUS_URL}/favorites/${user}`)
    if (!res.ok) {
      console.warn(`お気に入りを取得できませんでした (HTTP ${res.status})`)
      return null
    }
    const { favorites } = (await res.json()) as { favorites?: unknown }
    return toFavoriteSet(favorites)
  } catch (e) {
    console.warn('お気に入りを取得できませんでした', e)
    return null
  }
}

/** 譜面をお気に入りに追加 (favorite = true) または削除 (false) する。失敗したら例外を投げる。 */
export async function saveFavorite(
  userName: string,
  songId: string,
  diff: TargetDiff,
  favorite: boolean,
): Promise<void> {
  const url = `${RECPLUS_URL}/favorites/${encodeURIComponent(userName)}/${encodeURIComponent(songId)}/${diff}`
  let res: Response
  try {
    res = await fetch(url, { method: favorite ? 'PUT' : 'DELETE' })
  } catch {
    throw new Error('お気に入りを保存できませんでした (ネットワークエラー)')
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as ApiError | null
    throw new Error(
      res.status === 403
        ? 'このユーザーはお気に入り機能を利用できません。'
        : `お気に入りを保存できませんでした (${err?.error ?? `HTTP ${res.status}`})`,
    )
  }
}
