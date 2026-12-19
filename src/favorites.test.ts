import { describe, expect, it } from 'vite-plus/test'
import { favoriteKey, toFavoriteSet } from './favorites'

describe('toFavoriteSet', () => {
  it('API の一覧を 楽曲ID:難易度 の集合にする', () => {
    const set = toFavoriteSet([
      { id: 'a', diff: 'MAS' },
      { id: 'a', diff: 'ULT' },
      { id: 'b', diff: 'MAS' },
    ])
    expect(set.size).toBe(3)
    expect(set.has(favoriteKey('a', 'ULT'))).toBe(true)
    expect(set.has(favoriteKey('b', 'ULT'))).toBe(false)
  })

  it('形の合わない要素や、配列でない値は無視する', () => {
    expect(toFavoriteSet([null, {}, { id: 1, diff: 'MAS' }, { id: 'a' }, 'a:MAS']).size).toBe(0)
    expect(toFavoriteSet(undefined).size).toBe(0)
    expect(toFavoriteSet({ a: 1 }).size).toBe(0)
  })
})
