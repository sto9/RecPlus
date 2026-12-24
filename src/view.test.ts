import { describe, expect, it } from 'vite-plus/test'
import { SETTINGS_HASH, viewFromHash } from './view'

describe('viewFromHash', () => {
  it('#/settings だけが表示設定、それ以外は一覧', () => {
    expect(viewFromHash(SETTINGS_HASH)).toBe('settings')
    for (const hash of ['', '#', '#/', '#settings', '#/settings/x', '#/other']) {
      expect(viewFromHash(hash)).toBe('list')
    }
  })
})
