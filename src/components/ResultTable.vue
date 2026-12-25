<script setup lang="ts">
import { computed } from 'vue'
import { columnDef, type ColumnId, type ColumnSetting } from '../columns'
import { favoriteKey } from '../favorites'
import type { Chart, SortDir, SortKey } from '../types'
import { ajRate, formatDuration, lampLabel, levelLabel, maxRate, scoreRank } from '../filters'

/** OP 値を小数2桁へ。null は '-'。 */
function opStr(op: number | null): string {
  return op == null ? '-' : op.toFixed(2)
}
/** a が b より低いか (両方数値のときのみ true。同率・null は false)。 */
function isLower(a: number | null, b: number | null): boolean {
  return a != null && b != null && a < b
}

const props = defineProps<{
  charts: Chart[]
  startIndex: number
  scoreEnabled: boolean
  sortKey: SortKey
  sortDir: SortDir
  /** お気に入りの譜面 (favoriteKey の集合)。お気に入り機能を使えないときは null */
  favorites: ReadonlySet<string> | null
  /** 保存中の譜面 (連打で二重に送らないよう、その間はクリックを受け付けない) */
  pendingFavorites: ReadonlySet<string>
  /** 列の設定 (表示するか・並び順・幅)。表示する列だけをこの順で描く */
  columns: ColumnSetting[]
  /** 見出しの右端をドラッグして列幅を変えられるようにする (表示設定のプレビュー用) */
  resizable?: boolean
}>()
const emit = defineEmits<{
  sort: [key: SortKey]
  toggleFavorite: [chart: Chart]
  resizeColumn: [id: ColumnId, width: number]
}>()

// ----- 列 -----
const cols = computed(() =>
  props.columns.filter((c) => c.visible).map((c) => ({ ...c, def: columnDef(c.id) })),
)
type Col = (typeof cols.value)[number]

/**
 * 表示する列がすべて幅指定のときは、余った幅を受け持つ空の列を末尾に足す
 * (表は親の幅いっぱいに広がるので、受け皿が無いと指定した幅より広がってしまう)。
 */
const needsFiller = computed(() => cols.value.every((c) => c.width !== null))

const ALIGN_CLASS = { left: 'text-left', center: 'text-center', right: 'text-right' } as const

/** 幅を指定した列は、見出しもセルもその幅に固定する */
function sizeStyle(col: Col) {
  if (col.width === null) return undefined
  const width = `${col.width}px`
  return { width, minWidth: width, maxWidth: width }
}

/** セル (td) のクラス */
function cellClass(col: Col, c: Chart): string {
  const sized = col.width !== null ? ' overflow-hidden' : ''
  switch (col.id) {
    case 'index':
      return (
        (props.favorites
          ? 'px-1 py-2 text-right text-xs tabular-nums'
          : 'px-2 py-2 text-right text-xs text-slate-400 tabular-nums') + sized
      )
    case 'title':
      // 幅が自動のときは、長い曲名で列が広がりすぎないよう上限を付ける
      return `px-3 py-2${col.width === null ? ' max-w-[22rem]' : sized}`
    case 'const':
      return `px-2 py-2 text-center tabular-nums ${
        !c.const ? 'text-slate-400' : c.isConstUnknown ? 'italic text-rose-600' : 'text-slate-600'
      }${sized}`
    case 'genre':
      return `px-2 py-2 text-center text-xs text-slate-500 whitespace-nowrap${sized}`
    case 'bpm':
    case 'video':
      return `px-2 py-2 text-center tabular-nums text-slate-600${sized}`
    case 'score':
    case 'statMax':
    case 'statAj':
      return `px-2 py-2 text-right tabular-nums${sized}`
    default:
      return `px-2 py-2 text-center${sized}`
  }
}

/** セル (td) のツールチップ */
function cellTitle(id: ColumnId, c: Chart): string | undefined {
  switch (id) {
    case 'const':
      return c.const && c.isConstUnknown ? '譜面定数は未確定です' : undefined
    case 'statMax':
      return c.statMaxCount != null
        ? `${fmtCount(c.statMaxCount)} / ${fmtCount(c.statPlayCount)} 人`
        : undefined
    case 'statAj':
      return c.statAjCount != null
        ? `${fmtCount(c.statAjCount)} / ${fmtCount(c.statPlayCount)} 人`
        : undefined
    default:
      return undefined
  }
}

// ----- 列幅のドラッグ (resizable のときだけ) -----
function startResize(event: PointerEvent, id: ColumnId) {
  const handle = event.currentTarget as HTMLElement
  const th = handle.closest('th')
  if (!th) return
  const startX = event.clientX
  const startWidth = th.getBoundingClientRect().width
  handle.setPointerCapture(event.pointerId)
  const onMove = (e: PointerEvent) => emit('resizeColumn', id, startWidth + e.clientX - startX)
  const onEnd = () => {
    handle.removeEventListener('pointermove', onMove)
    handle.removeEventListener('pointerup', onEnd)
    handle.removeEventListener('pointercancel', onEnd)
  }
  handle.addEventListener('pointermove', onMove)
  handle.addEventListener('pointerup', onEnd)
  handle.addEventListener('pointercancel', onEnd)
}

function isFavorite(c: Chart): boolean {
  return props.favorites?.has(favoriteKey(c.id, c.diff)) ?? false
}

/** 達成率を小数1桁の % へ。null は '—'。 */
function fmtRate(r: number | null): string {
  return r == null ? '—' : `${r.toFixed(1)}%`
}
function fmtCount(n?: number): string {
  return n == null ? '' : n.toLocaleString()
}

function arrow(key: SortKey): string {
  if (props.sortKey !== key) return '↕'
  return props.sortDir === 'asc' ? '▲' : '▼'
}

function lampClass(lamp: string): string {
  switch (lamp) {
    case 'AJC':
      return 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
    case 'AJ':
      return 'bg-yellow-100 text-yellow-700 ring-1 ring-yellow-300'
    case 'FC':
      return 'bg-sky-100 text-sky-700 ring-1 ring-sky-300'
    default:
      return 'text-slate-300'
  }
}

function rankClass(rank: string): string {
  if (rank.startsWith('SSS')) return 'text-amber-600 font-bold'
  if (rank.startsWith('SS')) return 'text-accent-600 font-semibold'
  if (rank.startsWith('S')) return 'text-sky-600'
  return 'text-slate-500'
}
</script>

<template>
  <div class="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
    <table class="w-full border-collapse text-sm">
      <thead>
        <tr class="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
          <th
            v-for="col in cols"
            :key="col.id"
            :data-col="col.id"
            class="relative select-none px-2 py-2.5 font-semibold whitespace-nowrap"
            :class="[ALIGN_CLASS[col.def.align], col.width !== null && 'overflow-hidden']"
            :style="sizeStyle(col)"
          >
            <button
              v-if="col.def.sortKey"
              type="button"
              class="inline-flex cursor-pointer items-center gap-1 transition hover:text-accent-600"
              :class="sortKey === col.def.sortKey ? 'text-accent-600' : ''"
              @click="emit('sort', col.def.sortKey)"
            >
              <span>{{ col.def.label }}</span>
              <span
                class="text-[10px]"
                :class="sortKey === col.def.sortKey ? 'text-accent-500' : 'text-slate-300'"
              >
                {{ arrow(col.def.sortKey) }}
              </span>
            </button>
            <template v-else>{{ col.def.label }}</template>
            <!-- 列幅のつまみ (表示設定のプレビューだけ) -->
            <span
              v-if="resizable"
              class="absolute inset-y-0 right-0 w-2.5 cursor-col-resize touch-none border-r-2 border-slate-300 transition hover:border-accent-500 hover:bg-accent-400/30"
              :title="`${col.def.name ?? col.def.label} の幅をドラッグで変更`"
              @pointerdown.prevent="startResize($event, col.id)"
            ></span>
          </th>
          <th v-if="needsFiller" aria-hidden="true"></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(c, i) in charts"
          :key="c.id + c.diff"
          class="border-b border-slate-100 transition hover:bg-accent-50/40"
        >
          <td
            v-for="col in cols"
            :key="col.id"
            :class="cellClass(col, c)"
            :style="sizeStyle(col)"
            :title="cellTitle(col.id, c)"
            :data-favorite="col.id === 'index' && favorites ? isFavorite(c) : undefined"
          >
            <!-- 番号。お気に入り機能を使えるユーザーには、お気に入りの切り替えボタンになる -->
            <template v-if="col.id === 'index'">
              <button
                v-if="favorites"
                type="button"
                class="min-w-7 cursor-pointer rounded px-1.5 py-0.5 text-right transition disabled:cursor-wait"
                :class="
                  isFavorite(c)
                    ? 'bg-master font-bold text-white hover:opacity-80'
                    : 'text-slate-400 hover:bg-master/10 hover:text-master'
                "
                :aria-pressed="isFavorite(c)"
                :aria-label="`${c.title} (${c.diff}) をお気に入り${isFavorite(c) ? 'から外す' : 'に登録する'}`"
                :title="isFavorite(c) ? 'お気に入りから外す' : 'お気に入りに登録する'"
                :disabled="pendingFavorites.has(favoriteKey(c.id, c.diff))"
                @click="emit('toggleFavorite', c)"
              >
                {{ startIndex + i + 1 }}
              </button>
              <template v-else>{{ startIndex + i + 1 }}</template>
            </template>

            <template v-else-if="col.id === 'title'">
              <div class="truncate font-medium text-slate-800" :title="c.title">
                {{ c.title }}
              </div>
              <div class="truncate text-xs text-slate-400" :title="c.artist">
                {{ c.artist }}
              </div>
            </template>

            <span
              v-else-if="col.id === 'diff'"
              class="inline-block rounded px-2 py-0.5 text-xs font-bold whitespace-nowrap text-white"
              :class="c.diff === 'ULT' ? 'bg-slate-900 ring-1 ring-rose-500' : 'bg-master'"
            >
              {{ c.diff }} {{ levelLabel(c.level) }}
            </span>

            <template v-else-if="col.id === 'const'">
              {{ c.const ? c.const.toFixed(1) : '?' }}
            </template>

            <template v-else-if="col.id === 'genre'">{{ c.genre }}</template>

            <template v-else-if="col.id === 'bpm'">{{ c.bpm ? c.bpm : '—' }}</template>

            <template v-else-if="col.id === 'video'">
              {{ formatDuration(c.videoLengthSec) }}
            </template>

            <template v-else-if="col.id === 'score'">
              <template v-if="scoreEnabled">
                <div class="font-semibold text-slate-800">
                  {{ c.played ? c.score.toLocaleString() : '—' }}
                </div>
                <div v-if="c.played" class="text-xs" :class="rankClass(scoreRank(c.score))">
                  {{ scoreRank(c.score) }}
                </div>
                <div
                  v-if="c.masterOp != null || c.ultimaOp != null"
                  class="text-[11px] font-semibold"
                  title="単曲 OVER POWER / 理論値"
                >
                  <!-- MASTER と ULTIMA が両方ある曲: 3 ブロック (OP値 / 理論値) -->
                  <template v-if="c.hasMaster && c.hasUltima">
                    <div class="flex items-center justify-end gap-1">
                      <!-- ブロック1: OP 値 (低いほうに打消し線・薄い文字) -->
                      <div class="flex flex-col items-end">
                        <span
                          class="text-master"
                          :class="isLower(c.masterOp, c.ultimaOp) ? 'line-through opacity-40' : ''"
                        >
                          {{ opStr(c.masterOp) }}
                        </span>
                        <span
                          class="text-slate-900"
                          :class="isLower(c.ultimaOp, c.masterOp) ? 'line-through opacity-40' : ''"
                        >
                          {{ opStr(c.ultimaOp) }}
                        </span>
                      </div>
                      <!-- ブロック2: / (上下中央・縦に引き延ばす) -->
                      <span class="inline-block scale-y-[2.2] leading-none text-slate-400">/</span>
                      <!-- ブロック3: 理論値 (低いほうに打消し線・薄い文字) -->
                      <div class="flex flex-col items-start">
                        <span
                          class="text-master"
                          :class="
                            isLower(c.masterTheoreticalOp, c.ultimaTheoreticalOp)
                              ? 'line-through opacity-40'
                              : ''
                          "
                        >
                          {{ opStr(c.masterTheoreticalOp) }}
                        </span>
                        <span
                          class="text-slate-900"
                          :class="
                            isLower(c.ultimaTheoreticalOp, c.masterTheoreticalOp)
                              ? 'line-through opacity-40'
                              : ''
                          "
                        >
                          {{ opStr(c.ultimaTheoreticalOp) }}
                        </span>
                      </div>
                    </div>
                  </template>
                  <!-- ULTIMA のみ (念のため) -->
                  <template v-else-if="c.hasUltima">
                    <div class="text-slate-900">
                      {{ opStr(c.ultimaOp) }} / {{ opStr(c.ultimaTheoreticalOp) }}
                    </div>
                  </template>
                  <!-- MASTER のみ -->
                  <template v-else>
                    <div class="text-master">
                      {{ opStr(c.masterOp) }} / {{ opStr(c.masterTheoreticalOp) }}
                    </div>
                  </template>
                </div>
              </template>
              <span v-else class="text-xs text-slate-300">—</span>
            </template>

            <span
              v-else-if="col.id === 'lamp'"
              class="inline-block rounded px-1.5 py-0.5 text-xs font-bold"
              :class="lampClass(lampLabel(c))"
            >
              {{ scoreEnabled ? lampLabel(c) : '-' }}
            </span>

            <template v-else-if="col.id === 'statMax'">
              <div class="font-semibold text-amber-600">{{ fmtRate(maxRate(c)) }}</div>
              <div v-if="c.statMaxCount != null" class="text-[11px] text-slate-400">
                {{ fmtCount(c.statMaxCount) }}人
              </div>
            </template>

            <template v-else-if="col.id === 'statAj'">
              <div class="font-semibold text-yellow-600">{{ fmtRate(ajRate(c)) }}</div>
              <div v-if="c.statAjCount != null" class="text-[11px] text-slate-400">
                {{ fmtCount(c.statAjCount) }}人
              </div>
            </template>

            <template v-else-if="col.id === 'sdvxLink'">
              <a
                v-if="c.sdvxLink"
                :href="c.sdvxLink"
                target="_blank"
                rel="noopener noreferrer"
                class="text-lg text-amber-400 transition hover:text-amber-500"
                title="譜面保管所 (sdvx.in)"
                >★</a
              >
              <span v-else class="text-slate-200">★</span>
            </template>

            <template v-else-if="col.id === 'videoLink'">
              <a
                v-if="c.videoUrl"
                :href="c.videoUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-lg text-rose-400 transition hover:text-rose-500"
                title="譜面動画"
                >★</a
              >
              <span v-else class="text-slate-200">★</span>
            </template>

            <template v-else-if="col.id === 'videoLink8'">
              <a
                v-if="c.videoUrl8"
                :href="c.videoUrl8"
                target="_blank"
                rel="noopener noreferrer"
                class="text-lg text-sky-400 transition hover:text-sky-500"
                title="譜面動画 (8.0 倍速)"
                >★</a
              >
              <span v-else class="text-slate-200">★</span>
            </template>
          </td>
          <td v-if="needsFiller" aria-hidden="true"></td>
        </tr>
        <tr v-if="charts.length === 0">
          <td
            :colspan="cols.length + (needsFiller ? 1 : 0)"
            class="px-4 py-12 text-center text-slate-400"
          >
            条件に一致する譜面がありません。
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
