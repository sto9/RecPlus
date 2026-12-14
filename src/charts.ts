// 全曲データとユーザーのプレイ記録から、表示・絞り込み用の譜面一覧 (MASTER / ULTIMA) を作る。
import { TARGET_DIFFS, type Chart, type Song, type UserRecord } from './types'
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

    for (const diff of TARGET_DIFFS) {
      const data = song.data[diff]
      if (!data) continue

      const rec = recordMap.get(`${song.meta.id}__${diff}`)
      const played = !!rec
      const chart: Chart = {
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
        statPlayCount: data.statPlayCount,
        statMaxCount: data.statMaxCount,
        statAjCount: data.statAjCount,
        score: rec ? Number(rec.score) || 0 : 0,
        isFullcombo: rec ? truthy(rec.is_fullcombo) : false,
        isAlljustice: rec ? truthy(rec.is_alljustice) : false,
        played,
        op: null,
        theoreticalOp: null,
      }
      // OP は MAS / ULT それぞれ独立に計算する (定数が入っている譜面のみ。暫定定数も対象)
      if (chart.const > 0) {
        chart.theoreticalOp = maxOverPower(chart)
        if (played) chart.op = calcOverPower(chart)
      }
      charts.push(chart)
    }
  }
  return charts
}
