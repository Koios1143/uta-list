import type { Brand } from '../types'

export function karaokeSearchUrl(brand: Brand, title: string, artist: string): string {
  const keyword = encodeURIComponent(`${title} ${artist}`.trim())
  return brand === 'joysound'
    ? `https://www.joysound.com/web/search/cross?match=1&keyword=${keyword}`
    : `https://www.clubdam.com/karaokesearch/?keyword=${keyword}`
}
