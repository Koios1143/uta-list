// LRCLIB（https://lrclib.net）：開放的社群歌詞資料庫，免 API key、允許 CORS。
import { msg } from './i18n'

interface LrclibRecord {
  trackName: string
  artistName: string
  duration: number
  instrumental: boolean
  plainLyrics: string | null
}

const VARIANT = /live|ライブ|remix|instrumental|acoustic|ver\.|version|karaoke|カラオケ|off vocal/i

async function search(params: Record<string, string>, signal?: AbortSignal): Promise<LrclibRecord[]> {
  const res = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(params)}`, { signal })
  if (!res.ok) throw new Error(msg.lyricsFailed(res.status))
  return (await res.json()) as LrclibRecord[]
}

// 名稱沒有 Live／Remix 等字樣的原版優先，其次是長度最接近的版本。
function rank(r: LrclibRecord, title: string, durationSec: number | null): number {
  const variant = VARIANT.test(r.trackName) && !VARIANT.test(title) ? 1000 : 0
  const durationGap = durationSec ? Math.min(Math.abs(r.duration - durationSec), 999) : 0
  return variant + durationGap
}

export async function fetchLyrics(
  title: string,
  artist: string,
  durationSec: number | null,
  signal?: AbortSignal,
): Promise<string | null> {
  let records = await search({ track_name: title, artist_name: artist }, signal)
  if (!records.some((r) => r.plainLyrics)) records = await search({ q: `${title} ${artist}`.trim() }, signal)
  const best = records
    .filter((r) => !r.instrumental && r.plainLyrics)
    .sort((a, b) => rank(a, title, durationSec) - rank(b, title, durationSec))[0]
  return best?.plainLyrics?.trim() ?? null
}
