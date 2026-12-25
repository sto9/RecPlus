// 一覧の列の設定 (どの列を、どの順で、どの幅で表示するか)。
// 列の定義 (COLUMN_DEFS) の並びが既定の順。ユーザーの設定は ColumnSetting[] の並びで持つ。
import type { SortKey } from './types'

export const COLUMN_IDS = [
  'index',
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
  'sdvxLink',
  'videoLink',
  'videoLink8',
] as const
export type ColumnId = (typeof COLUMN_IDS)[number]

export interface ColumnDef {
  id: ColumnId
  /** 一覧の見出し */
  label: string
  /** 設定画面での名前 (見出しだけでは分かりにくい列用。無ければ label) */
  name?: string
  /** 見出しをクリックして並べ替えられる列 */
  sortKey?: SortKey
  align: 'left' | 'center' | 'right'
  /** 既定では表示しない列 (表示設定で足す列)。無ければ既定で表示 */
  hiddenByDefault?: boolean
}

export const COLUMN_DEFS: readonly ColumnDef[] = [
  { id: 'index', label: '#', name: '番号 (#)', align: 'right' },
  {
    id: 'title',
    label: '曲名 / アーティスト',
    sortKey: 'title',
    align: 'left',
  },
  { id: 'diff', label: '難易度', sortKey: 'diff', align: 'center' },
  { id: 'const', label: '定数', sortKey: 'const', align: 'center' },
  { id: 'genre', label: 'ジャンル', sortKey: 'genre', align: 'center' },
  { id: 'bpm', label: 'BPM', sortKey: 'bpm', align: 'center' },
  { id: 'video', label: '動画長', sortKey: 'video', align: 'center' },
  { id: 'score', label: 'スコア / OP', sortKey: 'score', align: 'right' },
  { id: 'lamp', label: 'ランプ', sortKey: 'lamp', align: 'center' },
  { id: 'statMax', label: 'MAX率', sortKey: 'statMax', align: 'right' },
  { id: 'statAj', label: 'AJ率', sortKey: 'statAj', align: 'right' },
  {
    id: 'sdvxLink',
    label: '保管所',
    name: '保管所へのリンク',
    align: 'center',
  },
  { id: 'videoLink', label: '動画', name: '動画へのリンク', align: 'center' },
  {
    id: 'videoLink8',
    label: '動画8.0',
    name: '動画へのリンク (8.0 倍速)',
    align: 'center',
    hiddenByDefault: true,
  },
]

const DEF_BY_ID = new Map(COLUMN_DEFS.map((d) => [d.id, d]))

export function columnDef(id: ColumnId): ColumnDef {
  return DEF_BY_ID.get(id)!
}

/** 列幅 (px) の範囲 */
export const COLUMN_WIDTH_MIN = 40
export const COLUMN_WIDTH_MAX = 600

export interface ColumnSetting {
  id: ColumnId
  visible: boolean
  /** 列幅 (px)。null は自動 (内容に合わせる) */
  width: number | null
}

function defaultSetting(def: ColumnDef): ColumnSetting {
  return { id: def.id, visible: !def.hiddenByDefault, width: null }
}

/** 既定の設定 (定義順、幅は自動。hiddenByDefault の列だけ非表示) */
export function defaultColumns(): ColumnSetting[] {
  return COLUMN_DEFS.map(defaultSetting)
}

/** 列幅を範囲に収めた整数にする。数値でなければ null (自動) */
export function clampWidth(width: unknown): number | null {
  if (typeof width !== 'number' || !Number.isFinite(width)) return null
  return Math.min(COLUMN_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, Math.round(width)))
}

/**
 * 保存済みの値を列の設定に直す。
 * - 知らない列・重複は捨てる。保存後に増えた列は既定の設定で末尾に足す。
 * - 1 列も表示されない設定は、一覧が空になるので既定に戻す。
 */
export function parseColumns(saved: unknown): ColumnSetting[] {
  if (!Array.isArray(saved)) return defaultColumns()
  const columns: ColumnSetting[] = []
  const seen = new Set<ColumnId>()
  for (const item of saved as Array<Partial<ColumnSetting> | null>) {
    const id = item?.id as ColumnId
    if (!item || !DEF_BY_ID.has(id) || seen.has(id)) continue
    seen.add(id)
    columns.push({ id, visible: item.visible !== false, width: clampWidth(item.width) })
  }
  for (const def of COLUMN_DEFS) {
    if (!seen.has(def.id)) columns.push(defaultSetting(def))
  }
  return columns.some((c) => c.visible) ? columns : defaultColumns()
}

/** from 番目の列を to 番目へ動かした新しい配列を返す (範囲外なら元のまま) */
export function moveColumn(columns: ColumnSetting[], from: number, to: number): ColumnSetting[] {
  const next = [...columns]
  if (from === to || from < 0 || to < 0 || from >= next.length || to >= next.length) return next
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved!)
  return next
}

/** 既定の設定から変更されているか */
export function isDefaultColumns(columns: ColumnSetting[]): boolean {
  return (
    columns.length === COLUMN_DEFS.length &&
    columns.every((c, i) => {
      const def = COLUMN_DEFS[i]!
      return c.id === def.id && c.visible === !def.hiddenByDefault && c.width === null
    })
  )
}
