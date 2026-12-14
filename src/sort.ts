// 結果テーブルのソート。
import type { Chart, SortDir, SortKey } from './types'
import { ajRate, lampLabel, maxRate } from './filters'

export const SORT_KEYS: readonly SortKey[] = [
  'title',
  'diff',
  'const',
  'genre',
  'bpm',
  'video',
  'score',
  'lamp',
  'statMax',
  'statAj',
]

export const DEFAULT_SORT: { key: SortKey; dir: SortDir } = { key: 'const', dir: 'desc' }

function lampRank(c: Chart): number {
  switch (lampLabel(c)) {
    case 'AJC':
      return 4
    case 'AJ':
      return 3
    case 'FC':
      return 2
    default:
      return c.played ? 1 : 0
  }
}

function sortValue(c: Chart, key: SortKey): string | number {
  switch (key) {
    case 'title':
      return c.title
    case 'diff':
      // 難易度はレベル値で並べる (降順=高難度が先頭)
      return c.level
    case 'const':
      // 暫定値(is_const_unknown)も数値として扱う。const が 0/欠損ならレベルで代替。
      return c.const || c.level
    case 'genre':
      return c.genre
    case 'bpm':
      return c.bpm ?? -1
    case 'video':
      return c.videoLengthSec ?? -1
    case 'score':
      return c.score
    case 'lamp':
      return lampRank(c)
    case 'statMax':
      return maxRate(c) ?? -1
    case 'statAj':
      return ajRate(c) ?? -1
  }
}

/** その列に表示できるデータがあるか (無い場合はソート方向に依らず末尾へ送る) */
function hasSortData(c: Chart, key: SortKey): boolean {
  switch (key) {
    case 'bpm':
      return !!c.bpm && c.bpm > 0
    case 'video':
      return c.videoLengthSec != null
    case 'score':
    case 'lamp':
      return c.played
    case 'statMax':
      return maxRate(c) != null
    case 'statAj':
      return ajRate(c) != null
    default:
      return true
  }
}

function compareTitle(a: Chart, b: Chart): number {
  return a.title.localeCompare(b.title, 'ja')
}

/** 並べ替えた新しい配列を返す。データの無い譜面は末尾、同値は曲名昇順 (どちらも方向に依らない)。 */
export function sortCharts(charts: Chart[], key: SortKey, dir: SortDir): Chart[] {
  const sign = dir === 'asc' ? 1 : -1
  return charts.slice().sort((a, b) => {
    const ha = hasSortData(a, key)
    const hb = hasSortData(b, key)
    if (ha !== hb) return ha ? -1 : 1
    if (!ha) return compareTitle(a, b)

    const va = sortValue(a, key)
    const vb = sortValue(b, key)
    const cmp =
      typeof va === 'string' && typeof vb === 'string'
        ? va.localeCompare(vb, 'ja')
        : (va as number) - (vb as number)
    return cmp !== 0 ? cmp * sign : compareTitle(a, b)
  })
}
