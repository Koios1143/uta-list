import type { BrowseKind } from './browse'
import { msg } from './i18n'
import { browseApple, searchApple } from './itunes'
import { browseMusicBrainz, searchMusicBrainz } from './musicbrainz'
import type { Track } from './track'

const isAbort = (e: unknown) => (e as Error).name === 'AbortError'

// 先問 Apple；Apple 出錯（限流、網路）或找不到時改問 MusicBrainz。
async function withFallback(apple: () => Promise<Track[]>, musicbrainz: () => Promise<Track[]>): Promise<Track[]> {
  let appleError: Error | null = null
  try {
    const tracks = await apple()
    if (tracks.length) return tracks
  } catch (e) {
    if (isAbort(e)) throw e
    appleError = e as Error
  }
  try {
    const tracks = await musicbrainz()
    if (tracks.length || !appleError) return tracks
  } catch (e) {
    if (isAbort(e) || !appleError) throw e
    throw new Error(`${appleError.message}${msg.errorSeparator}${(e as Error).message}`)
  }
  throw appleError
}

export function searchTracks(term: string, signal?: AbortSignal): Promise<Track[]> {
  return withFallback(
    () => searchApple(term, signal),
    () => searchMusicBrainz(term, signal),
  )
}

export function browseTracks(kind: BrowseKind, name: string, artist: string, itunesId: number | null): Promise<Track[]> {
  return withFallback(
    () => browseApple(kind, name, artist, itunesId),
    () => browseMusicBrainz(kind, name, artist),
  )
}
