// 全曲データとユーザーのプレイ記録から、表示・絞り込み用の譜面一覧 (MASTER / ULTIMA) を作る。
import { TARGET_DIFFS, type Chart, type Song, type TargetDiff, type UserRecord } from './types'
import { calcOverPower, maxOverPower } from './filters'

function truthy(v: unknown): boolean {
  return v === true || v === 1 || v === '1'
}

/** プレイ済みのレコードか (is_played が無いデータはプレイ済みとして扱う) */
export function isPlayedRecord(r: UserRecord): boolean {
  return r.is_played === undefined || r.is_played === null || truthy(r.is_played)
}

/**
 * 全曲データと(任意の)ユーザー記録をマージし、MASTER/ULTIMA 譜面の一覧を作る。
 * userRecords が null の場合はスコア未取得 (played=false) として扱う。
 * 全曲データとユーザー記録はどちらも chunisupport の楽曲 ID を持つので、楽曲 ID + 難易度で突き合わせる。
 */
export function buildCharts(songs: Song[], userRecords: UserRecord[] | null): Chart[] {
  const recordMap = new Map<string, UserRecord>()
  for (const r of userRecords ?? []) {
    if (isPlayedRecord(r)) recordMap.set(`${r.id}__${r.diff}`, r)
  }

  const charts: Chart[] = []
  for (const song of songs) {
    const hasUltima = !!song.data.ULT
    const hasMaster = !!song.data.MAS

    // まず曲内の MAS/ULT の Chart を組み立てる
    const built: Partial<Record<TargetDiff, Chart>> = {}
    for (const diff of TARGET_DIFFS) {
      const data = song.data[diff]
      if (!data) continue

      const rec = recordMap.get(`${song.meta.id}__${diff}`)
      const played = !!rec
      built[diff] = {
        id: song.meta.id,
        title: song.meta.title,
        genre: song.meta.genre,
        artist: song.meta.artist,
        release: song.meta.release,
        bpm: song.meta.bpm,
        videoLengthSec: song.meta.videoLengthSec,
        diff,
        level: data.level,
        const: data.const,
        isConstUnknown: !!data.is_const_unknown,
        hasMaster,
        hasUltima,
        sdvxLink: data.sdvxLink,
        videoUrl: data.videoUrl,
        videoUrl8: data.videoUrl8,
        statPlayCount: data.statPlayCount,
        statMaxCount: data.statMaxCount,
        statAjCount: data.statAjCount,
        score: rec ? Number(rec.score) || 0 : 0,
        isFullcombo: rec ? truthy(rec.is_fullcombo) : false,
        isAlljustice: rec ? truthy(rec.is_alljustice) : false,
        played,
        masterOp: null,
        ultimaOp: null,
        masterTheoreticalOp: null,
        ultimaTheoreticalOp: null,
      }
    }

    // 曲横断の OP を計算 (プレイ済みかつ定数が入っている譜面。暫定定数も対象)
    const opOf = (ch?: Chart): number | null =>
      ch && ch.played && ch.const > 0 ? calcOverPower(ch) : null
    const theoOf = (ch?: Chart): number | null => (ch && ch.const > 0 ? maxOverPower(ch) : null)
    const masterOp = opOf(built.MAS)
    const ultimaOp = opOf(built.ULT)
    const masterTheoreticalOp = theoOf(built.MAS)
    const ultimaTheoreticalOp = theoOf(built.ULT)

    for (const diff of TARGET_DIFFS) {
      const ch = built[diff]
      if (!ch) continue
      ch.masterOp = masterOp
      ch.ultimaOp = ultimaOp
      ch.masterTheoreticalOp = masterTheoreticalOp
      ch.ultimaTheoreticalOp = ultimaTheoreticalOp
      charts.push(ch)
    }
  }
  return charts
}
