<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { fetchAllSongs, fetchFavorites, fetchUserRecords, saveFavorite } from './api'
import { buildCharts, isPlayedRecord } from './charts'
import { favoriteKey } from './favorites'
import { defaultFilterState, filterCharts } from './filters'
import { loadSettings, saveSettings } from './settings'
import { sortCharts } from './sort'
import { SETTINGS_HASH, viewFromHash } from './view'
import type { Chart, SortKey, Song, UserRecord } from './types'
import ColumnSettings from './components/ColumnSettings.vue'
import FilterPanel from './components/FilterPanel.vue'
import Pagination from './components/Pagination.vue'
import ResultTable from './components/ResultTable.vue'
import UserPanel from './components/UserPanel.vue'

const PAGE_SIZE = 50

// ----- 状態 -----
const songs = ref<Song[] | null>(null)
const userRecords = ref<UserRecord[] | null>(null)

const loadingSongs = ref(true)
const songsError = ref('')

const loadingUser = ref(false)
const userError = ref('')
const userInfo = ref('') // 取得成功時のメッセージ

// お気に入り (ホワイトリストに入っているユーザーだけ。使えないときは null)
const favorites = ref<Set<string> | null>(null)
/** favorites を取得したときのユーザー ID (変更の送信先) */
const favoritesUser = ref('')
/** 保存のリクエストを送っている最中の譜面 */
const pendingFavorites = ref(new Set<string>())
const favoriteError = ref('')

// 永続化する設定 (ユーザー ID・絞り込み・ソート・列)
const settings = loadSettings()
const userId = ref(settings.userId)
const filter = reactive(settings.filter)
const sort = reactive(settings.sort)
const columns = ref(settings.columns)
const page = ref(1)

function persist() {
  saveSettings({ userId: userId.value, filter, sort, columns: columns.value })
}

// ----- 画面 (一覧 / 表示設定)。フッターのリンクで切り替える -----
const view = ref(viewFromHash(location.hash))
function onHashChange() {
  view.value = viewFromHash(location.hash)
  window.scrollTo(0, 0)
}

function handleSort(key: SortKey) {
  if (sort.key === key) {
    sort.dir = sort.dir === 'asc' ? 'desc' : 'asc'
  } else {
    sort.key = key
    sort.dir = 'asc'
  }
}

// ----- 算出 -----
// 認証バッジを出すか: 入力欄の ID が、ホワイトリストに入っていると確認できた ID のままのとき
const verified = computed(
  () => favorites.value !== null && userId.value.trim() === favoritesUser.value,
)

const scoreEnabled = computed(() => userRecords.value !== null)

const charts = computed<Chart[]>(() =>
  songs.value ? buildCharts(songs.value, userRecords.value) : [],
)

const filtered = computed<Chart[]>(() =>
  sortCharts(filterCharts(charts.value, filter, favorites.value), sort.key, sort.dir),
)

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const startIndex = computed(() => (page.value - 1) * PAGE_SIZE)
const pagedCharts = computed(() =>
  filtered.value.slice(startIndex.value, startIndex.value + PAGE_SIZE),
)

// 件数が減って現在のページが無くなったら最終ページへ
watch(pageCount, (count) => {
  if (page.value > count) page.value = count
})
// 絞り込み条件が変わったら 1 ページ目へ戻す
watch(
  filter,
  () => {
    page.value = 1
    persist()
  },
  { deep: true },
)
watch(sort, persist)
watch(columns, persist)

// 表示設定のプレビューに出す譜面 (いま一覧に出ているものの先頭)
const previewCharts = computed(() =>
  (filtered.value.length ? filtered.value : charts.value).slice(0, 5),
)

// ----- アクション -----
async function loadSongs() {
  loadingSongs.value = true
  songsError.value = ''
  try {
    songs.value = await fetchAllSongs()
  } catch (e) {
    songsError.value = e instanceof Error ? e.message : String(e)
  } finally {
    loadingSongs.value = false
  }
}

function resetUser() {
  userRecords.value = null
  userError.value = ''
  userInfo.value = ''
  favorites.value = null
  favoritesUser.value = ''
  pendingFavorites.value.clear()
  favoriteError.value = ''
}

/** お気に入りを取得する。使えないユーザーなら何も起きない (スコアの取得とは独立に動く) */
async function loadFavorites(name: string) {
  const result = await fetchFavorites(name)
  // 待っている間に別の ID で取得し直されていたら捨てる
  if (userId.value.trim() !== name) return
  favorites.value = result
  favoritesUser.value = result ? name : ''
}

/** 行の # をクリックしたとき。画面を先に切り替えてから保存し、失敗したら元に戻す */
async function toggleFavorite(chart: Chart) {
  const set = favorites.value
  const user = favoritesUser.value
  if (!set || !user) return
  const key = favoriteKey(chart.id, chart.diff)
  if (pendingFavorites.value.has(key)) return

  const next = !set.has(key)
  const apply = (on: boolean) => (on ? set.add(key) : set.delete(key))
  pendingFavorites.value.add(key)
  apply(next)
  try {
    await saveFavorite(user, chart.id, chart.diff, next)
    favoriteError.value = ''
  } catch (e) {
    apply(!next)
    // 途中でユーザーを切り替えていたら、前のユーザーの失敗は表示しない
    if (favorites.value === set) favoriteError.value = e instanceof Error ? e.message : String(e)
  } finally {
    pendingFavorites.value.delete(key)
  }
}

async function loadUser() {
  const name = userId.value.trim()
  resetUser()
  if (!name) {
    // ID 未入力ならスコアを使わないモードに戻す
    persist()
    return
  }
  loadingUser.value = true
  void loadFavorites(name)
  try {
    const records = await fetchUserRecords(name)
    userRecords.value = records
    const playedCount = records.filter(isPlayedRecord).length
    userInfo.value = `${playedCount.toLocaleString()} 件のプレイ記録を読み込みました`
    page.value = 1
    persist()
  } catch (e) {
    userError.value = e instanceof Error ? e.message : String(e)
  } finally {
    loadingUser.value = false
  }
}

function clearUser() {
  userId.value = ''
  resetUser()
  persist()
}

function resetFilter() {
  Object.assign(filter, defaultFilterState())
}

onMounted(() => {
  // 全曲データは常に、ユーザーデータは保存済みの ID があれば、
  // ページを開いた瞬間に裏で並行して取得を開始する
  loadSongs()
  if (userId.value.trim()) loadUser()
  window.addEventListener('hashchange', onHashChange)
})
onUnmounted(() => window.removeEventListener('hashchange', onHashChange))
</script>

<template>
  <div
    class="min-h-screen bg-slate-50 text-slate-800 lg:flex lg:h-screen lg:flex-col lg:overflow-hidden"
  >
    <!-- ヘッダー -->
    <header
      class="sticky top-0 z-20 shrink-0 border-b border-slate-800 bg-slate-900/95 backdrop-blur"
    >
      <div class="mx-auto flex max-w-[1800px] items-center px-4 py-3 sm:px-6">
        <span class="text-2xl font-black tracking-tight text-white"
          >rec<span class="text-accent-400">+</span></span
        >
      </div>
    </header>

    <!-- 表示設定 (フッターのリンクから開く) -->
    <main
      v-if="view === 'settings'"
      class="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain"
    >
      <a
        href="#/"
        class="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-accent-700 hover:underline"
      >
        ← 一覧に戻る
      </a>
      <ColumnSettings
        v-model="columns"
        :preview-charts="previewCharts"
        :score-enabled="scoreEnabled"
        :sort-key="sort.key"
        :sort-dir="sort.dir"
      />
    </main>

    <!-- 一覧 -->
    <main v-else class="mx-auto w-full max-w-[1800px] px-4 sm:px-6 lg:min-h-0 lg:flex-1">
      <div class="grid grid-cols-1 gap-6 py-6 lg:h-full lg:grid-cols-[360px_1fr] lg:py-0">
        <!-- 左カラム: ユーザー + 絞り込み (PC では独立スクロール) -->
        <aside
          class="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:py-6 lg:pr-2"
        >
          <UserPanel
            v-model:user-id="userId"
            :loading="loadingUser"
            :error="userError"
            :info="userInfo"
            :verified="verified"
            @load="loadUser"
            @clear="clearUser"
          />

          <!-- 絞り込み -->
          <FilterPanel
            v-model="filter"
            :score-enabled="scoreEnabled"
            :favorite-count="favorites ? favorites.size : null"
            @reset="resetFilter"
          />
        </aside>

        <!-- 右カラム: 結果 (PC では独立スクロール) -->
        <section
          class="space-y-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:py-6 lg:pr-1"
        >
          <!-- サマリ -->
          <div
            class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200 sm:px-5"
          >
            <div class="text-sm text-slate-600">
              <template v-if="loadingSongs">全曲データを読み込み中…</template>
              <template v-else-if="songsError" class="text-rose-600">{{ songsError }}</template>
              <template v-else>
                該当
                <span class="text-lg font-bold text-accent-600">{{
                  filtered.length.toLocaleString()
                }}</span>
                譜面
                <span class="text-slate-400">/ 全 {{ charts.length.toLocaleString() }} 譜面</span>
              </template>
            </div>
            <div v-if="!loadingSongs && filtered.length" class="text-xs text-slate-400">
              {{ startIndex + 1 }}–{{ Math.min(startIndex + PAGE_SIZE, filtered.length) }}
              件目を表示
              （{{ page }}/{{ pageCount }} ページ）
            </div>
          </div>

          <div
            v-if="songsError"
            class="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200"
          >
            {{ songsError }}
            <button type="button" class="ml-2 font-semibold underline" @click="loadSongs">
              再試行
            </button>
          </div>

          <div
            v-if="loadingSongs"
            class="rounded-2xl bg-white p-12 text-center text-slate-400 shadow-sm ring-1 ring-slate-200"
          >
            読み込み中…
          </div>

          <template v-else>
            <div
              v-if="favoriteError"
              role="alert"
              class="flex items-start justify-between gap-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200"
            >
              <span>{{ favoriteError }}</span>
              <button type="button" class="shrink-0 font-semibold" @click="favoriteError = ''">
                閉じる
              </button>
            </div>
            <ResultTable
              :charts="pagedCharts"
              :start-index="startIndex"
              :score-enabled="scoreEnabled"
              :sort-key="sort.key"
              :sort-dir="sort.dir"
              :favorites="favorites"
              :pending-favorites="pendingFavorites"
              :columns="columns"
              @sort="handleSort"
              @toggle-favorite="toggleFavorite"
            />
            <Pagination v-model:page="page" :page-count="pageCount" />
          </template>
        </section>
      </div>
    </main>

    <footer
      class="mx-auto w-full max-w-[1800px] shrink-0 px-4 py-8 text-center text-xs text-slate-400 sm:px-6 lg:py-3"
    >
      データ: chunisupport / 譜面保管所 (sdvx.in)。本ツールは非公式です。
      <span class="mx-1 text-slate-300">|</span>
      <a
        :href="view === 'settings' ? '#/' : SETTINGS_HASH"
        class="underline decoration-slate-300 underline-offset-2 hover:text-slate-600"
        >{{ view === 'settings' ? '一覧に戻る' : '表示設定（玄人向け）' }}</a
      >
    </footer>
  </div>
</template>
