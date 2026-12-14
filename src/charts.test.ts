import { describe, expect, it } from 'vite-plus/test'
import { buildCharts } from './charts'
import type { ChartData, Song, UserRecord } from './types'

function chartData(constVal: number): ChartData {
  return { level: Math.floor(constVal), const: constVal, maxcombo: 1000, is_const_unknown: 0 }
}

const song: Song = {
  meta: {
    id: 'song1',
    title: 'Song 1',
    genre: 'ORIGINAL',
    artist: 'A',
    release: '2020-01-01',
    bpm: 180,
  },
  data: { MAS: chartData(14.5), ULT: chartData(15.0) },
}

describe('buildCharts の OP', () => {
  it('MAS / ULT それぞれ独立に OP と理論値を持つ', () => {
    const records: UserRecord[] = [
      { id: 'song1', diff: 'MAS', score: 1010000, is_fullcombo: 1, is_alljustice: 1 }, // AJC
      { id: 'song1', diff: 'ULT', score: 1000000, is_fullcombo: 0, is_alljustice: 0 }, // SS
    ]
    const [mas, ult] = buildCharts([song], records)

    // MAS: 理論値 (14.5+3)×5 = 87.5。ULT の有無に依らず自分の OP を持つ
    expect(mas.diff).toBe('MAS')
    expect(mas.op).toBeCloseTo(87.5)
    expect(mas.theoreticalOp).toBeCloseTo(87.5)

    // ULT: SS ちょうど → (15.0+1.0)×5 = 80.0 / 理論値 (15.0+3)×5 = 90.0
    expect(ult.diff).toBe('ULT')
    expect(ult.op).toBeCloseTo(80.0)
    expect(ult.theoreticalOp).toBeCloseTo(90.0)
  })

  it('未プレイは op=null・理論値あり、定数なしは両方 null', () => {
    const noConst: Song = {
      ...song,
      meta: { ...song.meta, id: 'song2', title: 'Song 2' },
      data: { MAS: chartData(0) },
    }
    const [mas, ult, mas2] = buildCharts([song, noConst], null)
    expect(mas.op).toBeNull()
    expect(mas.theoreticalOp).toBeCloseTo(87.5)
    expect(ult.op).toBeNull()
    expect(ult.theoreticalOp).toBeCloseTo(90.0)
    expect(mas2.op).toBeNull()
    expect(mas2.theoreticalOp).toBeNull()
  })

  it('未プレイ補完のレコード (is_played=false) は未プレイとして扱う', () => {
    const records: UserRecord[] = [
      { id: 'song1', diff: 'MAS', score: 0, is_played: false },
      { id: 'song1', diff: 'ULT', score: 1005000, is_played: true },
    ]
    const [mas, ult] = buildCharts([song], records)
    expect(mas.played).toBe(false)
    expect(mas.op).toBeNull()
    expect(ult.played).toBe(true)
    expect(ult.score).toBe(1005000)
  })

  it('楽曲 ID が違うレコードは曲名が同じでも使わない', () => {
    const records: UserRecord[] = [{ id: 'other', diff: 'MAS', title: 'Song 1', score: 1000000 }]
    const [mas] = buildCharts([song], records)
    expect(mas.played).toBe(false)
  })
})
