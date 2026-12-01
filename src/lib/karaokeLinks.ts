import type { Brand } from '../types'

export function karaokeSearchUrl(brand: Brand, title: string, artist: string): string {
  // JOYSOUND 的搜尋只比對歌名，加上歌手反而找不到；DAM 則可以一起搜。
  return brand === 'joysound'
    ? `https://www.joysound.com/web/search/cross?match=1&keyword=${encodeURIComponent(title.trim())}`
    : `https://www.clubdam.com/karaokesearch/?keyword=${encodeURIComponent(`${title} ${artist}`.trim())}`
}
