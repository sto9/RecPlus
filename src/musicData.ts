// 全曲データに、譜面動画情報 (chunithm-videos.json) と達成人数の統計 (chunisupport の CSV) をマージする。
import {
  TARGET_DIFFS,
  type ChartData,
  type ChartStats,
  type Song,
  type TargetDiff,
  type VideoBundle,
} from './types'

const SDVX_VIEWER_URL = 'https://sdvx.in/chunithm/_/viewer.php'

/** 譜面保管所 (sdvx.in) の譜面ページ URL */
export function sdvxChartUrl(sdvxId: string, diff: TargetDiff): string {
  return `${SDVX_VIEWER_URL}?id=${encodeURIComponent(sdvxId)}&diff=${diff === 'MAS' ? 'mst' : 'ult'}`
}

/** `楽曲ID__難易度` -> 統計 */
export type StatsMap = Map<string, ChartStats>

/** 統計 CSV の難易度表記 -> 本ツールの難易度キー (これ以外の難易度の行は読み飛ばす) */
const STAT_DIFFS: Record<string, TargetDiff> = { MASTER: 'MAS', ULTIMA: 'ULT' }

/** RFC 4180 風の CSV を行ごとの配列にする (ダブルクオート内のカンマ・改行・"" に対応) */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * chunisupport の統計 CSV を StatsMap にする。列は先頭行の列名で探す (並び順には依存しない)。
 *   difficulty, song_id, player_count, rank_max, combo_ajc, combo_aj, ...
 * rank_* / combo_* は排他的な人数 (combo_aj は「AJ だが理論値ではない」人数) なので、
 * AJ 達成人数は combo_aj + combo_ajc で求める。
 * 必要な列が無い CSV は例外、楽曲 ID が空・難易度が対象外・人数が数値でない行は読み飛ばす。
 */
export function parseStatsCsv(csv: string): StatsMap {
  const rows = parseCsv(csv)
  const header = rows[0] ?? []
  const col = (name: string): number => {
    const idx = header.indexOf(name)
    if (idx < 0) throw new Error(`統計 CSV に ${name} 列がありません`)
    return idx
  }
  const iDiff = col('difficulty')
  const iId = col('song_id')
  const iPlay = col('player_count')
  const iMax = col('rank_max')
  const iAjc = col('combo_ajc')
  const iAj = col('combo_aj')

  const num = (v: string | undefined): number | null => {
    if (v === undefined || v.trim() === '') return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  const map: StatsMap = new Map()
  for (const row of rows.slice(1)) {
    const diff = STAT_DIFFS[row[iDiff] ?? '']
    const id = row[iId]
    const play = num(row[iPlay])
    const max = num(row[iMax])
    const ajc = num(row[iAjc])
    const aj = num(row[iAj])
    if (!diff || !id || play === null || max === null || ajc === null || aj === null) continue
    map.set(`${id}__${diff}`, { statPlayCount: play, statMaxCount: max, statAjCount: aj + ajc })
  }
  return map
}

/**
 * 全曲データに動画情報と統計をマージした新しい配列を返す (元の配列は変更しない)。
 * - meta.videoLengthSec: MAS の動画長 (無ければ ULT のもの)
 * - data.MAS / data.ULT: sdvxLink, videoUrl, videoUrl8, 統計 (stat*)
 */
export function mergeSongData(
  songs: Song[],
  videos: Record<string, VideoBundle> | null,
  stats: StatsMap | null,
): Song[] {
  return songs.map((song) => {
    const bundle = videos?.[song.meta.id]
    const meta = { ...song.meta }
    if (bundle) {
      const lengthSec = bundle.MAS?.videoLengthSec ?? bundle.ULT?.videoLengthSec
      if (lengthSec !== undefined) meta.videoLengthSec = lengthSec
    }
    const data: Song['data'] = { ...song.data }
    for (const diff of TARGET_DIFFS) {
      const chart = song.data[diff]
      if (!chart) continue
      const merged: ChartData = { ...chart }
      if (bundle) {
        merged.sdvxLink = sdvxChartUrl(bundle.sdvxId, diff)
        const video = bundle[diff]
        if (video) {
          merged.videoUrl = video.videoUrl
          if (video.videoUrl8) merged.videoUrl8 = video.videoUrl8
        }
      }
      const stat = stats?.get(`${song.meta.id}__${diff}`)
      if (stat) Object.assign(merged, stat)
      data[diff] = merged
    }
    return { meta, data }
  })
}
