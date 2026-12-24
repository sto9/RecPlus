import { describe, expect, it } from 'vite-plus/test'
import { defaultColumns } from './columns'
import { defaultFilterState } from './filters'
import { defaultSettings, parseSettings } from './settings'

describe('parseSettings', () => {
  it('保存が無い・壊れている場合は既定値', () => {
    expect(parseSettings(null)).toEqual(defaultSettings())
    expect(parseSettings('oops')).toEqual(defaultSettings())
    expect(parseSettings({ sort: { key: 'nope', dir: 'sideways' } }).sort).toEqual({
      key: 'const',
      dir: 'desc',
    })
  })

  it('現行形式 (version 2) を復元する。曲名検索は復元しない', () => {
    const settings = parseSettings({
      version: 2,
      userId: 'nullmn',
      filter: { levelLower: 14, titleQuery: 'abc', genres: { niconico: false } },
      sort: { key: 'score', dir: 'asc' },
    })
    expect(settings.userId).toBe('nullmn')
    expect(settings.filter.levelLower).toBe(14)
    expect(settings.filter.titleQuery).toBe('')
    // 保存に無いジャンルは既定値 (表示) のまま
    expect(settings.filter.genres).toEqual({ ...defaultFilterState().genres, niconico: false })
    expect(settings.sort).toEqual({ key: 'score', dir: 'asc' })
  })

  it('列の設定を復元する。保存に無ければ既定 (列の設定が無かった頃の保存データ)', () => {
    expect(parseSettings({ version: 2, userId: 'nullmn' }).columns).toEqual(defaultColumns())
    const columns = parseSettings({
      version: 2,
      columns: [
        { id: 'score', visible: true, width: 160 },
        { id: 'genre', visible: false, width: null },
      ],
    }).columns
    expect(columns.slice(0, 2)).toEqual([
      { id: 'score', visible: true, width: 160 },
      { id: 'genre', visible: false, width: null },
    ])
    expect(columns).toHaveLength(defaultColumns().length)
  })

  it('旧形式 (取得元の切り替えあり) からは chunisupport の ID だけを引き継ぐ', () => {
    const settings = parseSettings({
      recordSource: 'rec',
      userIds: { rec: 'rec-user', support: 'support-user' },
      filter: { excludeUnplayed: true },
      sort: { key: 'title', dir: 'asc' },
    })
    expect(settings.userId).toBe('support-user')
    expect(settings.filter.excludeUnplayed).toBe(true)
    expect(settings.sort).toEqual({ key: 'title', dir: 'asc' })
  })

  it('さらに古い形式の userId は chunirec の ID なので引き継がない', () => {
    expect(parseSettings({ userId: 'rec-user' }).userId).toBe('')
    expect(parseSettings({ recordSource: 'rec', userIds: { rec: 'rec-user' } }).userId).toBe('')
  })
})
