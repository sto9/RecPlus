// 設定の永続化 (localStorage に 1 つの JSON として保存)。
import { defaultColumns, parseColumns, type ColumnSetting } from './columns'
import { defaultFilterState, type FilterState } from './filters'
import { DEFAULT_SORT, SORT_KEYS } from './sort'
import type { SortDir, SortKey } from './types'

const STORAGE_KEY = 'rec_plus_settings'

export interface Settings {
  /** chunisupport のユーザー ID */
  userId: string
  filter: FilterState
  sort: { key: SortKey; dir: SortDir }
  /** 一覧の列 (表示するか・並び順・幅) */
  columns: ColumnSetting[]
}

/** 保存形式のバージョン。2 = chunisupport 専用 (userId は chunisupport の ID) */
const STORAGE_VERSION = 2

/** 保存する形。曲名検索は永続化しない */
interface StoredSettings {
  version: typeof STORAGE_VERSION
  userId: string
  filter: Omit<FilterState, 'titleQuery'>
  sort: Settings['sort']
  columns: ColumnSetting[]
}

export function defaultSettings(): Settings {
  return {
    userId: '',
    filter: defaultFilterState(),
    sort: { ...DEFAULT_SORT },
    columns: defaultColumns(),
  }
}

/**
 * 保存済みの値 (JSON を parse したもの) を設定に直す。欠けている項目・不正な値は既定値になる。
 *
 * version の無い旧形式 (chunirec に対応していた頃) は
 *   { recordSource: 'rec' | 'support', userIds: { rec, support }, ... } または { userId: <chunirec の ID>, ... }
 * で、chunisupport の ID (userIds.support) だけを引き継ぐ (chunirec の ID は別サービスのものなので使えない)。
 */
export function parseSettings(saved: unknown): Settings {
  const settings = defaultSettings()
  if (!saved || typeof saved !== 'object') return settings
  const s = saved as Record<string, any>

  if (s.version === STORAGE_VERSION) {
    if (typeof s.userId === 'string') settings.userId = s.userId
  } else if (s.userIds && typeof s.userIds === 'object' && typeof s.userIds.support === 'string') {
    settings.userId = s.userIds.support
  }

  if (s.filter && typeof s.filter === 'object') {
    const { genres, ...rest } = s.filter
    Object.assign(settings.filter, rest)
    if (genres && typeof genres === 'object') Object.assign(settings.filter.genres, genres)
  }
  // 曲名検索は復元しない (常に空で開始)
  settings.filter.titleQuery = ''

  if (s.sort && typeof s.sort === 'object') {
    if (SORT_KEYS.includes(s.sort.key)) settings.sort.key = s.sort.key
    if (s.sort.dir === 'asc' || s.sort.dir === 'desc') settings.sort.dir = s.sort.dir
  }

  settings.columns = parseColumns(s.columns)
  return settings
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return parseSettings(raw ? JSON.parse(raw) : null)
  } catch {
    return defaultSettings()
  }
}

export function saveSettings(settings: Settings): void {
  try {
    const { titleQuery: _omit, ...filter } = settings.filter
    const stored: StoredSettings = {
      version: STORAGE_VERSION,
      userId: settings.userId,
      filter,
      sort: settings.sort,
      columns: settings.columns,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch {
    /* 保存できなくても動作は続ける (プライベートブラウズなど) */
  }
}
