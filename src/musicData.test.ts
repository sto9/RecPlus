import { describe, expect, it } from 'vite-plus/test'
import { mergeSongData, parseCsv, parseStatsCsv, sdvxChartUrl } from './musicData'
import type { Song } from './types'

describe('parseCsv', () => {
  it('カンマ区切り・クオート・改行・BOM を扱う', () => {
    const rows = parseCsv('﻿a,b,c\r\n"x, y","he said ""hi""",3\nlast,,\n')
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'he said "hi"', '3'],
      ['last', '', ''],
    ])
  })
})

describe('parseStatsCsv', () => {
  const header =
    'difficulty,song_id,title,const,is_const_unknown,player_count,rank_max,rank_sssp,rank_sss,rank_ssp,rank_ss,rank_sp,rank_s,rank_aaal,clear_catastrophy,clear_absolute,clear_brave,clear_hard,clear_clear,clear_failed,combo_ajc,combo_aj,combo_fc,combo_none'
  const csv = [
    '\uFEFF' + header,
    'MASTER,id1,Song A,14.5,false,5825,198,2713,1416,623,516,249,96,13,347,1180,440,1774,2083,1,198,1698,1068,2861',
    'ULTIMA,id1,Song A,15.2,false,100,1,2,3,4,5,6,7,8,9,10,11,12,13,14,1,20,30,49',
    'EXPERT,id1,Song A,11,false,10,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
    'MASTER,,No ID,13,false,10,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
    'MASTER,id3,Broken,13,false,,1',
  ].join('\n')

  it('楽曲 ID + 難易度で引ける統計を作る (AJ 人数は理論値を含む)', () => {
    const map = parseStatsCsv(csv)
    expect([...map.keys()]).toEqual(['id1__MAS', 'id1__ULT'])
    expect(map.get('id1__MAS')).toEqual({
      statPlayCount: 5825,
      statMaxCount: 198,
      statAjCount: 198 + 1698,
    })
    expect(map.get('id1__ULT')).toEqual({ statPlayCount: 100, statMaxCount: 1, statAjCount: 21 })
  })

  it('列の並びが変わっても列名で読む', () => {
    const map = parseStatsCsv(
      'song_id,combo_aj,combo_ajc,rank_max,player_count,difficulty\nid9,3,2,2,50,MASTER\n',
    )
    expect(map.get('id9__MAS')).toEqual({ statPlayCount: 50, statMaxCount: 2, statAjCount: 5 })
  })

  it('必要な列が無い CSV は例外にする (旧 chunirec 形式など)', () => {
    expect(() => parseStatsCsv('曲名,難易度,Lv.,プレイ人数,MAX\nSong A,MAS,13,1000,10\n')).toThrow()
  })
})

describe('mergeSongData', () => {
  const songs: Song[] = [
    {
      meta: {
        id: 'id1',
        title: 'Song A',
        genre: 'POPS&ANIME',
        artist: 'X',
        release: '2020-01-01',
        bpm: 150,
      },
      data: {
        EXP: { level: 10, const: 10, maxcombo: 500, is_const_unknown: 0 },
        MAS: { level: 13, const: 13.2, maxcombo: 900, is_const_unknown: 0 },
        ULT: { level: 14, const: 14.1, maxcombo: 1000, is_const_unknown: 0 },
      },
    },
    {
      meta: {
        id: 'id2',
        title: 'Song B',
        genre: 'VARIETY',
        artist: 'Y',
        release: '2020-01-01',
        bpm: 120,
      },
      data: { MAS: { level: 12, const: 12.5, maxcombo: 800, is_const_unknown: 0 } },
    },
  ]
  const videos = {
    id1: {
      sdvxId: '01046',
      MAS: {
        videoUrl: 'https://www.youtube.com/watch?v=aaa',
        videoLengthSec: 133,
        videoUrl8: 'https://www.youtube.com/watch?v=aaa8',
      },
      ULT: { videoUrl: 'https://www.youtube.com/watch?v=bbb', videoLengthSec: 133 },
    },
  }
  const stats = parseStatsCsv(
    [
      'difficulty,song_id,player_count,rank_max,combo_ajc,combo_aj',
      'MASTER,id1,100,1,1,5',
      'ULTIMA,id1,50,0,0,5',
      // 曲名が同じでも ID が違えば別の曲
      'MASTER,other,999,9,9,9',
    ].join('\n'),
  )

  it('動画情報と統計を MAS / ULT にマージし、他の難易度と元データは変えない', () => {
    const merged = mergeSongData(songs, videos, stats)
    expect(merged[0].meta.videoLengthSec).toBe(133)
    expect(merged[0].data.MAS).toMatchObject({
      level: 13,
      sdvxLink: 'https://sdvx.in/chunithm/_/viewer.php?id=01046&diff=mst',
      videoUrl: 'https://www.youtube.com/watch?v=aaa',
      videoUrl8: 'https://www.youtube.com/watch?v=aaa8',
      statPlayCount: 100,
      statMaxCount: 1,
      statAjCount: 6,
    })
    // 8.0 倍速の動画が無い譜面には videoUrl8 を付けない
    expect(merged[0].data.ULT).not.toHaveProperty('videoUrl8')
    expect(merged[0].data.ULT).toMatchObject({
      sdvxLink: 'https://sdvx.in/chunithm/_/viewer.php?id=01046&diff=ult',
      videoUrl: 'https://www.youtube.com/watch?v=bbb',
      statPlayCount: 50,
      statAjCount: 5,
    })
    expect(merged[0].data.EXP).toEqual(songs[0].data.EXP)
    // 元の配列は変更されない
    expect(songs[0].meta.videoLengthSec).toBeUndefined()
    expect(songs[0].data.MAS!.sdvxLink).toBeUndefined()
  })

  it('動画・統計が無い曲はそのまま', () => {
    const merged = mergeSongData(songs, videos, stats)
    expect(merged[1].meta.videoLengthSec).toBeUndefined()
    expect(merged[1].data.MAS).toEqual(songs[1].data.MAS)
  })

  it('動画情報・統計が null でも動く', () => {
    const merged = mergeSongData(songs, null, null)
    expect(merged).toEqual(songs)
  })

  it('ULT にしか動画長が無い場合は ULT の値を使う', () => {
    const merged = mergeSongData(
      songs,
      { id1: { sdvxId: '01046', ULT: { videoUrl: 'u', videoLengthSec: 200 } } },
      null,
    )
    expect(merged[0].meta.videoLengthSec).toBe(200)
    expect(merged[0].data.MAS!.videoUrl).toBeUndefined()
    expect(merged[0].data.MAS!.sdvxLink).toBe(sdvxChartUrl('01046', 'MAS'))
  })
})
