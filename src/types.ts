// ===== 全曲データ (nurunchu.com API /v1/otoge-music/chunithm) のレスポンス型 =====
// 元データは chunisupport の chunirec 互換 JSON。meta.id は chunisupport の楽曲 ID で、
// ユーザーデータ・統計・動画情報はすべてこの ID で突き合わせる。

export interface SongMeta {
  id: string
  title: string
  genre: string
  artist: string
  release: string
  bpm: number
  /** 譜面動画の長さ(秒)。動画が無い曲では undefined。 */
  videoLengthSec?: number
}

/** 譜面ごとの達成人数の統計 (統計 CSV がある譜面のみ) */
export interface ChartStats {
  /** プレイ人数 */
  statPlayCount?: number
  /** MAX(理論値)達成人数 */
  statMaxCount?: number
  /** AJ 達成人数 (理論値を含む) */
  statAjCount?: number
}

export interface ChartData extends ChartStats {
  level: number
  const: number
  maxcombo: number
  is_const_unknown: number
  /** 譜面保管所(sdvx.in)へのリンク */
  sdvxLink?: string
  /** 譜面動画(YouTube 等)へのリンク。9.0 倍速 (無ければ 8.0 倍速など) */
  videoUrl?: string
  /** 8.0 倍速の譜面動画へのリンク */
  videoUrl8?: string
}

/** 難易度キー。本ツールでは MAS / ULT のみ扱う。 */
export type DiffKey = 'BAS' | 'ADV' | 'EXP' | 'MAS' | 'ULT' | 'WE'

export interface Song {
  meta: SongMeta
  data: Partial<Record<DiffKey, ChartData>>
}

export interface AllSongsResponse {
  songs: Song[]
  success: boolean
  last_updated?: string
  total_songs?: number
}

// ===== 譜面動画情報 (musics/chunithm-videos.json) =====

export interface VideoEntry {
  videoUrl: string
  /** 8.0 倍速の動画 (無い譜面には項目ごと無い) */
  videoUrl8?: string
  videoLengthSec?: number
}

export interface VideoBundle {
  /** 譜面保管所 (sdvx.in) の曲 ID */
  sdvxId: string
  MAS?: VideoEntry
  ULT?: VideoEntry
}

export interface VideosJson {
  last_updated?: string
  /** 楽曲 ID -> 動画情報 */
  videos: Record<string, VideoBundle>
}

// ===== ユーザーデータ (chunisupport のレコードを chunirec showall.json 互換にしたもの) =====

export interface UserRecord {
  id: string
  diff: string
  title?: string
  score: number
  /** chunisupport は未プレイの譜面も false で返す (score は 0) */
  is_played?: boolean | number
  is_clear?: boolean | number
  is_fullcombo?: boolean | number
  is_alljustice?: boolean | number
  [key: string]: unknown
}

export interface ShowallResponse {
  records: UserRecord[]
  [key: string]: unknown
}

/** nurunchu.com API のエラーレスポンス */
export interface ApiError {
  success: false
  code?: string
  error?: string
  upstream?: string
  upstreamStatus?: number
  upstreamBody?: string
}

// ===== 表示・絞り込み用にフラット化した譜面 =====

export type TargetDiff = 'MAS' | 'ULT'

export const TARGET_DIFFS: readonly TargetDiff[] = ['MAS', 'ULT']

/** ソート可能な列のキー (曲名〜ランプ) */
export type SortKey =
  | 'title'
  | 'diff'
  | 'const'
  | 'genre'
  | 'bpm'
  | 'video'
  | 'score'
  | 'lamp'
  | 'statMax'
  | 'statAj'

export type SortDir = 'asc' | 'desc'

export interface Chart extends ChartStats {
  // 曲メタ
  id: string
  title: string
  genre: string
  artist: string
  release: string
  bpm: number
  videoLengthSec?: number
  // 譜面
  diff: TargetDiff
  level: number
  const: number
  isConstUnknown: boolean
  /** 同じ曲に MASTER 譜面が存在するか */
  hasMaster: boolean
  /** 同じ曲に ULTIMA 譜面が存在するか */
  hasUltima: boolean
  sdvxLink?: string
  videoUrl?: string
  videoUrl8?: string
  // ユーザースコア (未取得・未プレイ時は played=false)
  score: number
  isFullcombo: boolean
  isAlljustice: boolean
  played: boolean
  // OP 表示用 (同一曲の MAS/ULT を横断した値。未プレイ・定数なしは null)
  masterOp: number | null
  ultimaOp: number | null
  // 各難易度の理論値 OP (定数が入っていれば算出、無ければ null)
  masterTheoreticalOp: number | null
  ultimaTheoreticalOp: number | null
}
