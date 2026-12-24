<script setup lang="ts">
// chunisupport のユーザー ID 入力と、取得結果の表示。
defineProps<{
  loading: boolean
  /** 取得失敗時のメッセージ */
  error: string
  /** 取得成功時のメッセージ */
  info: string
  /** 取得したユーザーの名前 (プレイヤー名。取れなければユーザー ID) */
  userName: string
  /** ホワイトリストに登録されているユーザーか (名前の右に認証バッジを出す) */
  verified: boolean
}>()
const emit = defineEmits<{ load: []; clear: [] }>()
const userId = defineModel<string>('userId', { required: true })
</script>

<template>
  <div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
    <label for="user-id" class="mb-1 block text-sm font-bold text-slate-700">
      chunisupport ユーザー ID
    </label>
    <p class="mb-3 text-xs text-slate-400">入力するとスコア・達成状況を反映します（任意）。</p>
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
    <div v-else-if="info" class="mt-3">
      <div v-if="userName" class="flex items-center gap-1" data-testid="user-name">
        <span class="min-w-0 truncate text-sm font-bold text-slate-800">{{ userName }}</span>
        <!-- 認証バッジ (ホワイトリストに登録されているユーザー) -->
        <svg
          v-if="verified"
          data-testid="verified-badge"
          class="size-5 shrink-0 text-master"
          viewBox="0 0 24 24"
          fill="currentColor"
          role="img"
          aria-label="認証済みユーザー"
        >
          <title>認証済みユーザー</title>
          <path
            d="M12 1.5l2.6 2.2 3.4-.4 1.2 3.2 3 1.6-.8 3.4 1.6 3-2.6 2.2-.2 3.4-3.4.6-2 2.8-3-1.4-3 1.4-2-2.8-3.4-.6-.2-3.4L.6 14.5l1.6-3-.8-3.4 3-1.6 1.2-3.2 3.4.4z"
          />
          <path
            d="M7.6 12.4l3 3 5.8-6.2"
            fill="none"
            stroke="#fff"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>
      <div class="mt-1 flex items-center justify-between text-xs">
        <span class="font-medium text-emerald-600">{{ info }}</span>
        <button type="button" class="text-slate-400 hover:underline" @click="emit('clear')">
          クリア
        </button>
      </div>
    </div>
  </div>
</template>
