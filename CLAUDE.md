# rec+ — CHUNITHM 譜面フィルタ

https://recplus.nurunchu.com/ で配信する Vue 3 のシングルページアプリ。CHUNITHM の MASTER / ULTIMA 譜面を、
chunisupport のスコアや動画の長さなどで絞り込んで一覧表示する。
機能・データ仕様は `README.md`、当初の要件は `設計メモ.md`、ドメイン全体の構成は `../CLAUDE.md` を読むこと。

## コマンド

パッケージ管理は pnpm、開発ツールは [Vite+](https://viteplus.dev/)(`vp`)。npm / npx は使わない。

```bash
vp install
vp run dev          # 開発サーバ(http://localhost:5173/)。本番の API を読む
vp run test         # Vitest(src/**/*.test.ts, worker/**/*.test.ts)
vp run type-check   # vue-tsc -b(.vue の中まで見るのはこちらだけ)
vp check            # 整形(oxfmt)と lint(oxlint)。vp check --fix で自動修正
vp run build        # 型チェック + 本番ビルド(dist/)
vp run dev:worker   # ビルド結果を Worker 経由で確認
vp run deploy       # ビルドして deploy(ユーザーに頼まれたときだけ)
```

ローカルの API を使うときは `.env.local` に `VITE_API_BASE=http://localhost:8787/v1`(`../api/CLAUDE.md` の手順でデータを入れる)。

## git

- `main` が公開中の状態。作業はブランチを切ってコミットする。`main` へのマージと push はユーザーが行う。
- コミットメッセージは日本語で簡潔に(例: `op の計算式をリニューアル`)。
- `design/YYYYMMDD.md` はユーザーからの作業指示書。`tmp/` は git 管理外の作業ファイル。

## 構成

- `src/api.ts` … API からの取得だけを行う。URL はここに集約。
- `src/musicData.ts` … 全曲データに動画情報(`chunithm-videos.json`)と統計(`chunisupport_all_stat.csv`)をマージ。
- `src/charts.ts` … 全曲データ + ユーザーデータ → 表示用の `Chart[]`。
- `src/filters.ts` … 絞り込み条件(`FilterState`)、OVER POWER の計算、表示用ヘルパー。
- `src/favorites.ts` … お気に入り(譜面単位。キーは `楽曲ID:難易度`)。API とのやり取りは `api.ts` の `fetchFavorites` / `saveFavorite`。
- `src/columns.ts` … 一覧の列の定義(`COLUMN_DEFS`)と、ユーザーの設定(表示・並び順・幅。`ColumnSetting[]`)。
  `ResultTable.vue` はこの設定の順に列を描く。**列を足すときは `COLUMN_DEFS` と `ResultTable.vue` のセルの両方に足す**。
  既定で表示しない列(8.0 倍速の動画へのリンク `videoLink8`)は `hiddenByDefault: true` を付ける。
- `src/view.ts` … 画面の切り替え(一覧 / 表示設定)。vue-router は使わず、URL のハッシュ(`#/settings`)で持つ。
- `src/sort.ts` / `src/settings.ts` … 並べ替え / localStorage への保存(保存形式を変えるときは `STORAGE_VERSION` と `parseSettings` を直す)。
- `src/App.vue` … 状態を持ち、`components/`(UserPanel / FilterPanel / ResultTable / Pagination / ColumnSettings)を並べる。
- `public/` … ファビコン。`favicon.svg`(ヘッダーのロゴと同じ緑の「+」)が元で、`favicon.ico` と `apple-touch-icon.png` はそこから作った画像。
- `worker/index.ts` … 旧 URL(`nurunchu.com/recplus/*`)の 301 と、未知のパスのフォールバック。
- `docs/index.html` … 旧 GitHub Pages 版の移転案内(リポジトリの Pages 設定が `docs/` を公開している)。

ロジックは `.vue` の外(`src/*.ts`)に純粋関数として置き、同じ名前の `*.test.ts` でテストする。

## 注意点

- 楽曲 ID は chunisupport の ID で統一(全曲データ・ユーザーデータ・統計・動画情報)。突き合わせは ID + 難易度で行い、曲名では行わない。
- ユーザーデータには未プレイの譜面も `is_played: false` で入っている。
- 色は `src/style.css` の `accent-*`(アクセント。緑)と `master`(MASTER 難易度の紫)を使う。`violet-*` を直接書かない。
- OVER POWER の計算式(`filters.ts` の `calcOverPower`)はユーザーが調整した仕様。変更するときは意図を確認する。
- 動画情報・統計が取れなくても一覧は表示する(`fetchOptional`)。全曲データが取れないときだけエラーにする。
- お気に入りは知り合い向けの機能。API のホワイトリストに入っているユーザー ID を取得したときだけ `App.vue` の `favorites` が Set になり、
  それ以外(未入力・ホワイトリスト外・取得失敗)は `null` で、UI に一切出さない。ホワイトリストの管理は `../api/README.md`。
- お気に入りの切り替えは、先に画面を変えてから保存し、失敗したら元に戻す。保存中の譜面はクリックを受け付けない(`pendingFavorites`)。
- 表示設定(列の設定)はフッターのリンクからだけ開く(あまり使わない機能なので、一覧の画面には操作を置かない)。
- 列幅を変える操作はプレビューの見出しの右端のドラッグだけ、並べ替えは ⠿ のドラッグだけ(スライダーや前へ / 後ろへのボタンは置かない。2026-12-25 のユーザー指示)。
- 列幅は `null` が自動。幅を指定した列は見出しもセルも `width` / `min-width` / `max-width` で固定する。表示する列がすべて幅指定のときは、
  余りを受ける空の列を末尾に足す(`ResultTable.vue` の `needsFiller`)。
- ドラッグ操作(並べ替え・列幅)は pointer イベントで扱う(タッチでも動くように)。並べ替えは行が DOM の中を動くので、window でポインタを追う。
- 認証バッジは、ホワイトリストに入っているユーザー(= お気に入りを使えるユーザー)のとき、ユーザー ID の入力欄の右端に出す。
  入力欄を書き換えたら(確認済みの ID と違う間は)消える。
- 本番ビルドには GA タグが入る(`../CLAUDE.md`)。

## 不明点・要確認

- [ ] GitHub リポジトリ(リモート)と GitHub Pages(`docs/`)を今後も残すか。
- [ ] 旧 URL(`nurunchu.com/recplus/`)で保存された設定を新ドメインへ引き継ぐ必要があるか(現状は引き継がない)。
- [ ] `sample.json`(旧 GAS API の取得データ)と `tmp/` の中身は今も必要か。
