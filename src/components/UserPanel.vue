<script setup lang="ts">
// chunisupport のユーザー ID 入力と、取得結果の表示。
defineProps<{
  loading: boolean
  /** 取得失敗時のメッセージ */
  error: string
  /** 取得成功時のメッセージ */
  info: string
}>()
const emit = defineEmits<{ load: []; clear: [] }>()
const userId = defineModel<string>('userId', { required: true })
</script>

<template>
  <div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
    <label for="user-id" class="mb-1 block text-sm font-bold text-slate-700">
      chunisupport ユーザー ID
    </label>
    <p class="mb-3 text-xs text-slate-400">
      入力するとスコア・達成状況を反映します（任意）。
    </p>
    <div class="flex gap-2">
      <input
        id="user-id"
        v-model="userId"
        type="text"
        maxlength="30"
        placeholder="例: chunithm"
        autocomplete="off"
        class="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
        @keyup.enter="emit('load')"
      />
      <button
        type="button"
        class="shrink-0 rounded-lg bg-accent-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-accent-700 disabled:opacity-50"
        :disabled="loading"
        @click="emit('load')"
      >
        {{ loading ? '取得中…' : '取得' }}
      </button>
    </div>
    <p v-if="error" class="mt-2 text-xs font-medium text-rose-600">{{ error }}</p>
    <div v-else-if="info" class="mt-2 flex items-center justify-between text-xs">
      <span class="font-medium text-emerald-600">{{ info }}</span>
      <button type="button" class="text-slate-400 hover:underline" @click="emit('clear')">
        クリア
      </button>
    </div>
  </div>
</template>
