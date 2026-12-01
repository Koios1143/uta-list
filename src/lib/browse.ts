export type BrowseKind = 'artist' | 'album'

export function browsePath(kind: BrowseKind, song: { itunes_track_id: number | null; artist: string; album: string }) {
  const params = new URLSearchParams({ name: kind === 'artist' ? song.artist : song.album })
  if (kind === 'album') params.set('artist', song.artist)
  if (song.itunes_track_id) params.set('track', String(song.itunes_track_id))
  return `/browse/${kind}?${params}`
}
