/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** nurunchu.com API のベース URL (既定: https://api.nurunchu.com/v1)。ローカルの API を使うときに .env.local で指定する */
  readonly VITE_API_BASE?: string
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}
