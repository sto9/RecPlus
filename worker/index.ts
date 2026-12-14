// recplus.nurunchu.com で dist/ の静的アセットを配信する Worker。
// パスがアセットに一致するリクエストは Worker を通らずに配信されるので、ここに届くのは次の 2 つだけ:
//   - 旧 URL (nurunchu.com/recplus/*) → 新ドメインへ 301
//   - アセットに無いパス              → トップページを返す
interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> }
}

const ORIGIN = 'https://recplus.nurunchu.com'

/** 旧 URL (nurunchu.com/recplus/*) を受けるホストと、そのベースパス */
const LEGACY_HOSTS = new Set(['nurunchu.com', 'www.nurunchu.com'])
const LEGACY_BASE = '/recplus'

/** 旧 URL に対応する新 URL。旧 URL でなければ null */
export function legacyRedirectUrl(url: URL): string | null {
  if (!LEGACY_HOSTS.has(url.hostname)) return null
  const { pathname } = url
  const isUnderBase = pathname === LEGACY_BASE || pathname.startsWith(`${LEGACY_BASE}/`)
  const path = isUnderBase ? pathname.slice(LEGACY_BASE.length) : pathname
  return `${ORIGIN}${path || '/'}${url.search}`
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    const redirectTo = legacyRedirectUrl(url)
    if (redirectTo) return Response.redirect(redirectTo, 301)

    url.pathname = '/'
    return env.ASSETS.fetch(new Request(url, req))
  },
}
