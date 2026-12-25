// GET /api/karaoke?title=…&artist=… → 這首歌在 DAM 與 JOYSOUND 的收錄機種。
// 只給登入歌單的使用者用（檢查 Supabase access token），避免變成任何人都能用的代理。
import type { BrandLookup, KaraokeLookup } from '../../src/lib/karaoke'
import { lookupDam, lookupJoysound } from '../_lib/karaoke'

interface Env {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

const CACHE_SECONDS = 24 * 60 * 60

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

async function signedIn(request: Request, env: Env): Promise<boolean> {
  const auth = request.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ') || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return false
  const res = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: env.VITE_SUPABASE_ANON_KEY },
  })
  return res.ok
}

export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
    return json({ error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in Cloudflare Pages' }, 500)
  }
  if (!(await signedIn(request, env))) return json({ error: 'Sign-in required' }, 401)

  const params = new URL(request.url).searchParams
  const title = params.get('title')?.trim() ?? ''
  const artist = params.get('artist')?.trim() ?? ''
  if (!title) return json({ error: 'Missing title' }, 400)

  // 快取鍵不含使用者資訊，同一首歌一天內只向官網查一次。查詢邏輯改變時把 v 加一，讓舊結果失效。
  // fresh=1（使用者按「重新查詢官網」）時跳過快取，一定重新查詢。
  const cache = (globalThis.caches as unknown as { default?: Cache } | undefined)?.default
  const key = new Request(`https://cache.uta-list.internal/karaoke?${new URLSearchParams({ v: '4', title, artist })}`)
  const hit = params.get('fresh') === '1' ? undefined : await cache?.match(key)
  if (hit) return hit

  const [dam, joysound] = await Promise.all([lookupDam(title, artist), lookupJoysound(title, artist)])
  const body: KaraokeLookup = { dam, joysound }
  const res = json(body)
  // 出錯或搜尋結果完全空白（可能被官網擋下）都不快取，並記到 Cloudflare 的 log 方便追查。
  const suspicious = (r: BrandLookup) => r.status === 'error' || (r.status === 'not_found' && r.candidates === 0)
  for (const [brand, r] of Object.entries(body)) {
    if (suspicious(r)) console.warn(`karaoke lookup ${brand}: ${JSON.stringify(r)} for ${JSON.stringify({ title, artist })}`)
  }
  if (!suspicious(dam) && !suspicious(joysound)) {
    await cache?.put(key, new Response(res.clone().body, { headers: { ...Object.fromEntries(res.headers), 'Cache-Control': `max-age=${CACHE_SECONDS}` } }))
  }
  return res
}
