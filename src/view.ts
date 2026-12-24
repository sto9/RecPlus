// 画面の切り替え (vue-router を使うほどではないので、URL のハッシュで持つ)。
//   #/settings … 表示設定 (列の並び・幅)
//   それ以外    … 一覧
export type View = 'list' | 'settings'

export const SETTINGS_HASH = '#/settings'

export function viewFromHash(hash: string): View {
  return hash === SETTINGS_HASH ? 'settings' : 'list'
}
