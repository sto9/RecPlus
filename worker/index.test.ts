import { describe, expect, it, vi } from 'vite-plus/test'
import worker, { legacyRedirectUrl } from './index'

describe('legacyRedirectUrl', () => {
  it('旧 URL (nurunchu.com/recplus/*) を新ドメインの同じパスに対応させる', () => {
    const to = (u: string) => legacyRedirectUrl(new URL(u))
    expect(to('https://nurunchu.com/recplus')).toBe('https://recplus.nurunchu.com/')
    expect(to('https://nurunchu.com/recplus/')).toBe('https://recplus.nurunchu.com/')
    expect(to('https://nurunchu.com/recplus/assets/a.js?v=1')).toBe(
      'https://recplus.nurunchu.com/assets/a.js?v=1',
    )
    expect(to('https://www.nurunchu.com/recplus/')).toBe('https://recplus.nurunchu.com/')
    // /recplus で始まるだけの別のパスは剥がさない
    expect(to('https://nurunchu.com/recplusx')).toBe('https://recplus.nurunchu.com/recplusx')
  })

  it('新ドメインや workers.dev は対象外', () => {
    expect(legacyRedirectUrl(new URL('https://recplus.nurunchu.com/recplus/'))).toBeNull()
    expect(legacyRedirectUrl(new URL('http://localhost:8787/'))).toBeNull()
  })
})

describe('fetch', () => {
  const assets = { fetch: vi.fn(async (req: Request) => new Response(new URL(req.url).pathname)) }

  it('旧 URL は 301', async () => {
    const res = await worker.fetch(new Request('https://nurunchu.com/recplus/'), {
      ASSETS: assets,
    })
    expect(res.status).toBe(301)
    expect(res.headers.get('Location')).toBe('https://recplus.nurunchu.com/')
  })

  it('アセットに無いパスはトップページを返す', async () => {
    const res = await worker.fetch(new Request('https://recplus.nurunchu.com/unknown/page'), {
      ASSETS: assets,
    })
    expect(await res.text()).toBe('/')
  })
})
