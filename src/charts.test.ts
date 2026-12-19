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
  it('同じ曲の MAS / ULT は、両難易度の OP と理論値を共有する', () => {
    const records: UserRecord[] = [
      { id: 'song1', diff: 'MAS', score: 1010000, is_fullcombo: 1, is_alljustice: 1 }, // AJC
      { id: 'song1', diff: 'ULT', score: 1000000, is_fullcombo: 0, is_alljustice: 0 }, // SS
    ]
    const [mas, ult] = buildCharts([song], records)
    expect(mas.diff).toBe('MAS')
    expect(ult.diff).toBe('ULT')

    for (const c of [mas, ult]) {
      // MAS: 理論値 (14.5+3)×5 = 87.5
      expect(c.masterOp).toBeCloseTo(87.5)
      expect(c.masterTheoreticalOp).toBeCloseTo(87.5)
      // ULT: SS ちょうど → (15.0+1.0)×5 = 80.0 / 理論値 (15.0+3)×5 = 90.0
      expect(c.ultimaOp).toBeCloseTo(80.0)
      expect(c.ultimaTheoreticalOp).toBeCloseTo(90.0)
    }
  })

  it('未プレイは OP が null・理論値あり、定数なしは両方 null', () => {
    const noConst: Song = {
      ...song,
      meta: { ...song.meta, id: 'song2', title: 'Song 2' },
      data: { MAS: chartData(0) },
    }
    const [mas, ult, mas2] = buildCharts([song, noConst], null)
    for (const c of [mas, ult]) {
      expect(c.masterOp).toBeNull()
      expect(c.ultimaOp).toBeNull()
      expect(c.masterTheoreticalOp).toBeCloseTo(87.5)
      expect(c.ultimaTheoreticalOp).toBeCloseTo(90.0)
    }
    expect(mas2.masterOp).toBeNull()
    expect(mas2.masterTheoreticalOp).toBeNull()
    expect(mas2.ultimaOp).toBeNull()
    expect(mas2.ultimaTheoreticalOp).toBeNull()
  })

  it('未プレイ補完のレコード (is_played=false) は未プレイとして扱う', () => {
    const records: UserRecord[] = [
      { id: 'song1', diff: 'MAS', score: 0, is_played: false },
      { id: 'song1', diff: 'ULT', score: 1005000, is_played: true },
    ]
    const [mas, ult] = buildCharts([song], records)
    expect(mas.played).toBe(false)
    expect(mas.masterOp).toBeNull()
    expect(mas.ultimaOp).not.toBeNull()
    expect(ult.played).toBe(true)
    expect(ult.score).toBe(1005000)
  })

  it('楽曲 ID が違うレコードは曲名が同じでも使わない', () => {
    const records: UserRecord[] = [{ id: 'other', diff: 'MAS', title: 'Song 1', score: 1000000 }]
    const [mas] = buildCharts([song], records)
    expect(mas.played).toBe(false)
  })
})
