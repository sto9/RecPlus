<script setup lang="ts">
// 表示設定: 一覧の列について、表示するか・並び順・幅を変える。
// 下のリストで操作すると、上のプレビュー (実際の一覧と同じ表) にすぐ反映される。
import { computed, ref } from 'vue'
import {
  clampWidth,
  COLUMN_WIDTH_MAX,
  COLUMN_WIDTH_MIN,
  columnDef,
  defaultColumns,
  isDefaultColumns,
  moveColumn,
  type ColumnId,
  type ColumnSetting,
} from '../columns'
import type { Chart, SortDir, SortKey } from '../types'
import ResultTable from './ResultTable.vue'

const columns = defineModel<ColumnSetting[]>({ required: true })

defineProps<{
  /** プレビューに出す譜面 (数行) */
  previewCharts: Chart[]
  scoreEnabled: boolean
  sortKey: SortKey
  sortDir: SortDir
}>()

const NO_FAVORITES: ReadonlySet<string> = new Set()

const visibleCount = computed(() => columns.value.filter((c) => c.visible).length)
const isDefault = computed(() => isDefaultColumns(columns.value))

function label(id: ColumnId): string {
  const def = columnDef(id)
  return def.name ?? def.label
}

function update(index: number, patch: Partial<ColumnSetting>) {
  columns.value = columns.value.map((c, i) => (i === index ? { ...c, ...patch } : c))
}

function setWidth(id: ColumnId, width: number | null) {
  const index = columns.value.findIndex((c) => c.id === id)
  if (index >= 0) update(index, { width: width === null ? null : clampWidth(width) })
}

function move(from: number, to: number) {
  columns.value = moveColumn(columns.value, from, to)
}

function reset() {
  columns.value = defaultColumns()
}

// ----- ドラッグで並べ替え (マウスでもタッチでも同じように動くよう、pointer イベントで扱う) -----
const draggingId = ref<ColumnId | null>(null)

function startDrag(event: PointerEvent, id: ColumnId) {
  if (event.button !== 0) return
  draggingId.value = id

  // 並べ替えで行 (つまみ) 自体が DOM の中を動くので、つまみではなく window でポインタを追う
  const onMove = (e: PointerEvent) => {
    // ポインタの下にある行の位置へ、つかんでいる行を動かす
    const row = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-col-id]')
    if (!row) return
    const from = columns.value.findIndex((c) => c.id === id)
    const to = columns.value.findIndex((c) => c.id === row.dataset.colId)
    if (from >= 0 && to >= 0 && from !== to) move(from, to)
  }
  const onEnd = () => {
    draggingId.value = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onEnd)
  window.addEventListener('pointercancel', onEnd)
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-slate-800">表示設定</h2>
          <p class="mt-1 text-xs text-slate-500">
            一覧に表示する列・並び順・幅を変更できます。変更はすぐに保存され、プレビューに反映されます。
          </p>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-200 disabled:opacity-40"
          :disabled="isDefault"
          @click="reset"
        >
          初期設定に戻す
        </button>
      </div>
    </div>

    <div>
      <h3 class="mb-2 px-1 text-sm font-bold text-slate-700">
        プレビュー
        <span class="ml-2 text-xs font-normal text-slate-400">
          見出しの右端をドラッグしても幅を変えられます
        </span>
      </h3>
      <ResultTable
        :charts="previewCharts"
        :start-index="0"
        :score-enabled="scoreEnabled"
        :sort-key="sortKey"
        :sort-dir="sortDir"
        :favorites="null"
        :pending-favorites="NO_FAVORITES"
        :columns="columns"
        resizable
        @resize-column="setWidth"
      />
    </div>

    <div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <ol
        class="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200"
        data-testid="column-list"
      >
        <li
          v-for="(col, i) in columns"
          :key="col.id"
          :data-col-id="col.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-2 px-2 py-2 transition sm:px-3"
          :class="[
            draggingId === col.id ? 'bg-accent-50 ring-1 ring-accent-400' : 'bg-white',
            !col.visible && 'text-slate-400',
          ]"
        >
          <!-- つまみ: ドラッグで並べ替え -->
          <button
            type="button"
            class="flex h-8 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-lg leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
            :aria-label="`${label(col.id)} をドラッグして並べ替え`"
            title="ドラッグして並べ替え"
            @pointerdown.prevent="startDrag($event, col.id)"
          >
            ⠿
          </button>

          <!-- 表示するか -->
          <label class="flex min-w-0 flex-1 basis-40 cursor-pointer select-none items-center gap-2">
            <input
              type="checkbox"
              class="size-4 shrink-0 rounded border-slate-300 accent-accent-600"
              :checked="col.visible"
              :disabled="col.visible && visibleCount <= 1"
              :title="col.visible && visibleCount <= 1 ? '最後の 1 列は非表示にできません' : ''"
              @change="update(i, { visible: ($event.target as HTMLInputElement).checked })"
            />
            <span class="truncate text-sm font-medium" :class="col.visible ? 'text-slate-700' : ''">
              {{ label(col.id) }}
            </span>
          </label>

          <!-- 幅 -->
          <div class="flex shrink-0 items-center gap-2" :class="!col.visible && 'opacity-50'">
            <button
              type="button"
              class="rounded-md px-2 py-1 text-xs font-semibold transition"
              :class="
                col.width === null
                  ? 'bg-accent-600 text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              "
              :aria-pressed="col.width === null"
              title="内容に合わせて幅を決める"
              @click="update(i, { width: null })"
            >
              自動
            </button>
            <input
              type="range"
              class="w-28 accent-accent-600 sm:w-40"
              :min="COLUMN_WIDTH_MIN"
              :max="COLUMN_WIDTH_MAX"
              step="4"
              :value="col.width ?? columnDef(col.id).suggestedWidth"
              :aria-label="`${label(col.id)} の幅`"
              @input="setWidth(col.id, Number(($event.target as HTMLInputElement).value))"
            />
            <span class="w-14 text-right text-xs tabular-nums text-slate-500">
              {{ col.width === null ? '自動' : `${col.width}px` }}
            </span>
          </div>

          <!-- 上下ボタン (キーボード操作用) -->
          <div class="flex shrink-0 gap-1">
            <button
              type="button"
              class="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
              :disabled="i === 0"
              :aria-label="`${label(col.id)} を前へ`"
              title="前へ"
              @click="move(i, i - 1)"
            >
              ▲
            </button>
            <button
              type="button"
              class="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30"
              :disabled="i === columns.length - 1"
              :aria-label="`${label(col.id)} を後ろへ`"
              title="後ろへ"
              @click="move(i, i + 1)"
            >
              ▼
            </button>
          </div>
        </li>
      </ol>
      <p class="mt-2 text-[11px] text-slate-400">
        ⠿ をドラッグ（または ▲▼）で並べ替え、チェックで表示 / 非表示、スライダーで幅を変更します。
      </p>
    </div>
  </div>
</template>
