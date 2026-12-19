import { describe, expect, it } from 'vite-plus/test'
import { buildCharts } from './charts'
import { favoriteKey } from './favorites'
import { defaultFilterState, filterCharts } from './filters'
import type { ChartData, Song } from './types'

function chartData(constVal: number): ChartData {
  return { level: Math.floor(constVal), const: constVal, maxcombo: 1000, is_const_unknown: 0 }
}
function song(id: string, data: Song['data']): Song {
  return {
    meta: {
      id,
      title: `Song ${id}`,
      genre: 'ORIGINAL',
      artist: 'A',
      release: '2020-01-01',
      bpm: 180,
    },
    data,
  }
}

const charts = buildCharts(
  [
    song('a', { MAS: chartData(14.5), ULT: chartData(15.0) }),
    song('b', { MAS: chartData(14.0) }),
    song('c', { MAS: chartData(13.0) }),
  ],
  null,
)
const keys = (list: typeof charts) => list.map((c) => favoriteKey(c.id, c.diff))

describe('filterCharts: お気に入りのみ', () => {
  const favorites = new Set([favoriteKey('a', 'ULT'), favoriteKey('c', 'MAS')])

  it('既定ではお気に入りで絞り込まない', () => {
    expect(defaultFilterState().favoritesOnly).toBe(false)
    expect(filterCharts(charts, defaultFilterState(), favorites)).toHaveLength(4)
  })

  it('お気に入りの譜面だけを残す (同じ曲でも難易度が違えば別)', () => {
    const f = { ...defaultFilterState(), favoritesOnly: true }
    expect(keys(filterCharts(charts, f, favorites))).toEqual(['a:ULT', 'c:MAS'])
  })

  it('ほかの条件と併用できる', () => {
    const f = { ...defaultFilterState(), favoritesOnly: true, includeUltima: false }
    expect(keys(filterCharts(charts, f, favorites))).toEqual(['c:MAS'])
  })

  it('お気に入りが 1 件も無ければ 0 件になる', () => {
    const f = { ...defaultFilterState(), favoritesOnly: true }
    expect(filterCharts(charts, f, new Set())).toHaveLength(0)
  })

  it('お気に入り機能を使えないとき (null・省略) は、設定が残っていても絞り込まない', () => {
    const f = { ...defaultFilterState(), favoritesOnly: true }
    expect(filterCharts(charts, f, null)).toHaveLength(4)
    expect(filterCharts(charts, f)).toHaveLength(4)
  })
})
