import { describe, expect, it } from 'vite-plus/test'
import { sortCharts } from './sort'
import type { Chart } from './types'

function chart(over: Partial<Chart>): Chart {
  return {
    id: over.title ?? 'id',
    title: 'T',
    genre: 'ORIGINAL',
    artist: 'A',
    release: '2020-01-01',
    bpm: 150,
    diff: 'MAS',
    level: 14,
    const: 14.0,
    isConstUnknown: false,
    hasMaster: true,
    hasUltima: false,
    score: 0,
    isFullcombo: false,
    isAlljustice: false,
    played: false,
    masterOp: null,
    ultimaOp: null,
    masterTheoreticalOp: null,
    ultimaTheoreticalOp: null,
    ...over,
  }
}

const titles = (list: Chart[]) => list.map((c) => c.title)

describe('sortCharts', () => {
  const charts = [
    chart({ title: 'b', const: 14.5, score: 1005000, played: true }),
    chart({ title: 'a', const: 15.2, score: 1010000, played: true, isAlljustice: true }),
    chart({ title: 'd', const: 14.5 }),
    chart({ title: 'c', const: 13.0, score: 990000, played: true, isFullcombo: true }),
  ]

  it('定数で並べ、同値は曲名昇順 (方向に依らない)', () => {
    expect(titles(sortCharts(charts, 'const', 'desc'))).toEqual(['a', 'b', 'd', 'c'])
    expect(titles(sortCharts(charts, 'const', 'asc'))).toEqual(['c', 'b', 'd', 'a'])
  })

  it('スコア・ランプは未プレイを昇順・降順どちらでも末尾に送る', () => {
    expect(titles(sortCharts(charts, 'score', 'desc'))).toEqual(['a', 'b', 'c', 'd'])
    expect(titles(sortCharts(charts, 'score', 'asc'))).toEqual(['c', 'b', 'a', 'd'])
    expect(titles(sortCharts(charts, 'lamp', 'desc'))).toEqual(['a', 'c', 'b', 'd'])
  })

  it('統計が無い譜面は達成率ソートで末尾', () => {
    const list = [
      chart({ title: 'x' }),
      chart({ title: 'y', statPlayCount: 100, statMaxCount: 10, statAjCount: 50 }),
      chart({ title: 'z', statPlayCount: 100, statMaxCount: 30, statAjCount: 40 }),
    ]
    expect(titles(sortCharts(list, 'statMax', 'asc'))).toEqual(['y', 'z', 'x'])
    expect(titles(sortCharts(list, 'statAj', 'desc'))).toEqual(['y', 'z', 'x'])
  })

  it('元の配列は変更しない', () => {
    const before = titles(charts)
    sortCharts(charts, 'title', 'asc')
    expect(titles(charts)).toEqual(before)
  })
})
