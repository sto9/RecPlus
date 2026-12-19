// お気に入り (知り合い向けの機能。API のホワイトリストに入っているユーザーだけが使える)。
// お気に入りは譜面単位 (楽曲 ID + 難易度) で、画面側では "楽曲ID:難易度" をキーにした Set で持つ。
/** API が返すお気に入り 1 件 */
export interface FavoriteEntry {
  id: string
  diff: string
}

export function favoriteKey(id: string, diff: string): string {
  return `${id}:${diff}`
}

/** API のお気に入り一覧を、照合用のキーの集合にする (形の合わない要素は無視) */
export function toFavoriteSet(entries: unknown): Set<string> {
  const set = new Set<string>()
  if (!Array.isArray(entries)) return set
  for (const e of entries as Array<Partial<FavoriteEntry> | null>) {
    if (e && typeof e.id === 'string' && typeof e.diff === 'string') {
      set.add(favoriteKey(e.id, e.diff))
    }
  }
  return set
}
