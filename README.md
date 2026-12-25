# rec+ — CHUNITHM 譜面フィルタ

chunisupport のデータを参照し、CHUNITHM の **MASTER / ULTIMA** 譜面を絞り込み条件で一覧表示する Web ページ。
ChuniRandomTool のデザイン・絞り込みを参考に、Vue 3 + TypeScript + Tailwind CSS v4 で再構築。

## 機能

- 全曲データ(chunisupport ベース)から MASTER / ULTIMA 譜面を取得
- chunisupport のユーザー ID を入力すると、譜面ごとのスコア・達成状況を反映(任意)
- 絞り込み(ChuniRandomTool 相当 + 動画の長さ)
  - レベル / 定数の範囲
  - ULTIMA を含むか
  - ジャンル(7 ジャンル)
  - 達成済 / 未達成(理論値・99AJ・AJ・SSS+・SSS・SS+・SS)
  - スコア範囲
  - **動画の長さ(秒)** ← 本ツールで追加
  - 未プレイ除外
- 該当譜面を **すべて** 表示(50 件ごとにページング)
- 各行に **譜面保管所(★ → sdvx.in)** と **譜面動画(★ → 動画 URL)** のリンク
- 譜面ごとの MAX 率 / AJ 率(chunisupport の統計)
- **表示設定**(フッターの「表示設定(玄人向け)」から開く。`#/settings`)
  - 一覧の列ごとに、表示 / 非表示・並び順(ドラッグ)・幅(プレビューの見出しの右端をドラッグ)を変えられる
  - **8.0 倍速の譜面動画へのリンク**の列は、既定では非表示(ここで表示にする)
  - 設定はブラウザに保存される。「初期設定に戻す」で元に戻る
- **お気に入り**(知り合い向け。API のホワイトリストに入っているユーザー ID を入力したときだけ有効)
  - 一覧の番号(#)をクリックすると、その譜面をお気に入りに登録 / 解除する(すぐに API へ保存される)
  - 詳細フィルタの一番下に紫色のセクションが出て、「お気に入りのみ表示」で絞り込める
  - ユーザー ID の入力欄の右端に、紫色の認証バッジが付く

## 公開先

https://recplus.nurunchu.com/ (Cloudflare Workers + Static Assets、`wrangler.jsonc`)

旧 URL の `https://nurunchu.com/recplus/` は新ドメインへ 301 する(`worker/index.ts`)。
さらに古い GitHub Pages 版(`docs/`)は移転案内だけを表示する。

## 開発

パッケージ管理は pnpm、開発ツールは [Vite+](https://viteplus.dev/)(`vp`)。

```bash
vp install
vp run dev          # 開発サーバ (http://localhost:5173/)
vp run test         # ユニットテスト
vp check            # 整形と lint (--fix で自動修正)
vp run build        # 型チェック + 本番ビルド (dist/)
vp run dev:worker   # ビルド結果を Worker 経由で確認 (http://localhost:8787/)
vp run deploy       # ビルドして recplus.nurunchu.com にデプロイ
```

ローカルの API(`../api` で `vp run dev`)を使うときは、`.env.local` に
`VITE_API_BASE=http://localhost:8787/v1` を書く(API 側と `dev:worker` はポートが重なるので、どちらかに `--port` を付ける)。

## 構成

```
src/
├── api.ts          # nurunchu.com API からの取得 (全曲・動画・統計・ユーザーデータ・お気に入り)
├── musicData.ts    # 全曲データに動画情報と統計をマージ
├── charts.ts       # 全曲データ + ユーザーデータ → 表示用の譜面一覧 (Chart[])
├── filters.ts      # 絞り込み、OVER POWER の計算、表示用ヘルパー
├── favorites.ts    # お気に入り (譜面単位。知り合い向け)
├── columns.ts      # 一覧の列の定義と設定 (表示・並び順・幅)
├── view.ts         # 画面の切り替え (一覧 / 表示設定。URL のハッシュ)
├── sort.ts         # 並べ替え
├── settings.ts     # 設定の永続化 (localStorage)
├── types.ts
├── App.vue         # 状態の保持と各コンポーネントの配置
└── components/     # UserPanel / FilterPanel / ResultTable / Pagination / ColumnSettings
public/             # ファビコン (favicon.svg が元。ico と apple-touch-icon.png はそこから作った画像)
worker/index.ts     # 静的アセットの配信、旧 URL のリダイレクト
docs/index.html     # 旧 GitHub Pages 版の移転案内
```

## 使用 API

nurunchu.com API(ドキュメント: https://api.nurunchu.com/ )。URL は `src/api.ts` に定義。

| 用途 | エンドポイント |
|---|---|
| 全曲取得(chunisupport ベース) | `GET /v1/otoge-music/chunithm` |
| 譜面動画情報(`../functions` の `chuni-video-appender` の出力) | `GET /v1/otoge-music/files/musics/chunithm-videos.json` |
| 達成人数の統計(chunisupport の CSV) | `GET /v1/otoge-music/files/stats/chunisupport_all_stat.csv` |
| ユーザーデータ(chunisupport プロキシ) | `GET /v1/chunithm-userdata-proxy?user_name=<ユーザーID>` |
| お気に入りを使えるユーザーか | `GET /v1/recplus/whitelist/<ユーザーID>` |
| お気に入りの取得 / 追加 / 削除 | `GET /v1/recplus/favorites/<ユーザーID>`、`PUT` / `DELETE /v1/recplus/favorites/<ユーザーID>/<楽曲ID>/<難易度>` |

動画情報と統計は `src/musicData.ts` でクライアント側にマージする。
どちらも無い場合は該当列が空になるだけで、一覧表示は動く。

## データ仕様メモ

- 楽曲 ID は **chunisupport の ID** で統一している(全曲データの `meta.id`、ユーザーデータの `id`、統計 CSV の `song_id`、動画情報のキー)。
  chunirec の ID とは別物なので、chunirec 時代のデータ(旧統計 CSV など)とは突き合わせられない。
- 対象は各曲の `data.MAS` / `data.ULT`。`WORLD'S END` はジャンル・難易度ともに対象外。
- ユーザーデータには未プレイの譜面も `is_played: false` で入っている。未プレイとして扱う(`src/charts.ts`)。
- 統計 CSV の `rank_*` / `combo_*` は排他的な人数。MAX 率 = `rank_max / player_count`、AJ 率 = `(combo_aj + combo_ajc) / player_count`。
- 動画の長さ(`meta.videoLengthSec`)が無い譜面は、動画長フィルタ指定時に除外。
- 設定(ユーザー ID・絞り込み・ソート)は localStorage の `rec_plus_settings` に保存する。
  保存先はオリジンごとなので、旧 URL(`nurunchu.com/recplus/`)で保存した設定は新ドメインには引き継がれない。
