import { describe, expect, it } from 'vite-plus/test'
import {
  clampWidth,
  COLUMN_IDS,
  COLUMN_WIDTH_MAX,
  COLUMN_WIDTH_MIN,
  defaultColumns,
  isDefaultColumns,
  moveColumn,
  parseColumns,
} from './columns'

const ids = (cols: { id: string }[]) => cols.map((c) => c.id)

describe('defaultColumns', () => {
  it('全列を定義順に、幅は自動で返す。8.0 倍速の動画の列だけ非表示', () => {
    const cols = defaultColumns()
    expect(ids(cols)).toEqual([...COLUMN_IDS])
    expect(cols.every((c) => c.width === null)).toBe(true)
    expect(ids(cols.filter((c) => !c.visible))).toEqual(['videoLink8'])
    expect(isDefaultColumns(cols)).toBe(true)
  })
})

describe('clampWidth', () => {
  it('範囲に収めた整数にする。数値でなければ自動 (null)', () => {
    expect(clampWidth(123.6)).toBe(124)
    expect(clampWidth(1)).toBe(COLUMN_WIDTH_MIN)
    expect(clampWidth(99999)).toBe(COLUMN_WIDTH_MAX)
    for (const v of [null, undefined, '120', NaN, Infinity]) expect(clampWidth(v)).toBeNull()
  })
})

describe('parseColumns', () => {
  it('保存した順・表示・幅を復元する', () => {
    const saved = [
      { id: 'score', visible: true, width: 200 },
      { id: 'title', visible: true, width: null },
      { id: 'genre', visible: false, width: 90 },
    ]
    const cols = parseColumns(saved)
    expect(cols.slice(0, 3)).toEqual(saved)
    // 保存されていない列は、既定の設定で後ろに足す
    expect(ids(cols)).toHaveLength(COLUMN_IDS.length)
    expect(new Set(ids(cols)).size).toBe(COLUMN_IDS.length)
    expect(ids(cols).slice(3, 5)).toEqual(['index', 'diff'])
    expect(cols.slice(3).every((c) => c.width === null)).toBe(true)
    // 既定で非表示の列 (保存後に増えた列を含む) は非表示のまま足す
    expect(ids(cols.filter((c) => !c.visible))).toEqual(['genre', 'videoLink8'])
    expect(isDefaultColumns(cols)).toBe(false)
  })

  it('知らない列・重複・壊れた要素は捨て、幅は範囲に収める', () => {
    const cols = parseColumns([
      null,
      'title',
      { id: 'unknown', visible: true, width: 100 },
      { id: 'title', visible: true, width: 5 },
      { id: 'title', visible: false, width: 300 },
      { id: 'bpm', width: '80' },
    ])
    expect(cols.slice(0, 2)).toEqual([
      { id: 'title', visible: true, width: COLUMN_WIDTH_MIN },
      { id: 'bpm', visible: true, width: null },
    ])
    expect(ids(cols)).toHaveLength(COLUMN_IDS.length)
  })

  it('配列でない値や、1 列も表示されない設定は既定に戻す', () => {
    for (const saved of [undefined, null, {}, 'x']) {
      expect(parseColumns(saved)).toEqual(defaultColumns())
    }
    const allHidden = defaultColumns().map((c) => ({ ...c, visible: false }))
    expect(parseColumns(allHidden)).toEqual(defaultColumns())
  })

  it('既定で非表示の列も、表示にした設定は復元する', () => {
    const cols = parseColumns([{ id: 'videoLink8', visible: true, width: null }])
    expect(cols[0]).toEqual({ id: 'videoLink8', visible: true, width: null })
    expect(isDefaultColumns(cols)).toBe(false)
  })
})

describe('moveColumn', () => {
  it('列を前後に動かす (元の配列は変えない)', () => {
    const cols = defaultColumns()
    expect(ids(moveColumn(cols, 0, 2)).slice(0, 3)).toEqual(['title', 'diff', 'index'])
    expect(ids(moveColumn(cols, 2, 0)).slice(0, 3)).toEqual(['diff', 'index', 'title'])
    expect(ids(moveColumn(cols, 13, 0))[0]).toBe('videoLink8')
    expect(ids(cols)).toEqual([...COLUMN_IDS])
  })

  it('範囲外・同じ位置なら並びは変わらない', () => {
    const cols = defaultColumns()
    for (const [from, to] of [
      [3, 3],
      [-1, 2],
      [2, 14],
    ] as const) {
      expect(ids(moveColumn(cols, from, to))).toEqual([...COLUMN_IDS])
    }
  })
})
