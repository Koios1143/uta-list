import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { fetchSongDetail, saveSong } from '../api'
import Artwork from '../components/Artwork'
import { searchItunes, trackToDraft, type ItunesTrack } from '../lib/itunes'
import { useLoad } from '../lib/useLoad'
import { emptySongDraft, formatKey, type SongDraft } from '../types'

export default function SongForm() {
  const { id } = useParams()
  const [existing] = useLoad(async () => (id ? (await fetchSongDetail(id)).song : null), [id])

  if (existing.state === 'loading') return <p className="muted">載入中…</p>
  if (existing.state === 'error') return <p className="error">{existing.message}</p>
  const { id: _id, created_at: _c, ...draft } = existing.data ?? { ...emptySongDraft(), id: '', created_at: '' }
  return <Editor key={id ?? 'new'} id={id} initial={draft} />
}

function Editor({ id, initial }: { id?: string; initial: SongDraft }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [tagsText, setTagsText] = useState(initial.tags.join(', '))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof SongDraft>(k: K, v: SongDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const tags = tagsText.split(/[,，、]/).map((t) => t.trim()).filter(Boolean)
      const saved = await saveSong({ ...draft, tags }, id)
      navigate(`/song/${saved.id}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <ItunesPicker onPick={(t) => setDraft((d) => trackToDraft(t, d))} />
      <form className="card form" onSubmit={submit}>
        <div className="form-head">
          <Artwork url={draft.artwork_url} size={96} />
          <div className="grow">
            <label>
              歌名
              <input value={draft.title} onChange={(e) => set('title', e.target.value)} required />
            </label>
            <label>
              歌手
              <input value={draft.artist} onChange={(e) => set('artist', e.target.value)} />
            </label>
          </div>
        </div>
        <div className="row">
          <label className="grow">
            專輯
            <input value={draft.album} onChange={(e) => set('album', e.target.value)} />
          </label>
          <label className="narrow">
            年份
            <input
              type="number"
              inputMode="numeric"
              value={draft.release_year ?? ''}
              onChange={(e) => set('release_year', e.target.value ? Number(e.target.value) : null)}
            />
          </label>
        </div>
        <label>
          適合的 Key：<strong>{formatKey(draft.key_shift)}</strong>
          <input
            type="range"
            min={-7}
            max={7}
            step={1}
            value={draft.key_shift}
            onChange={(e) => set('key_shift', Number(e.target.value))}
          />
        </label>
        <label>
          Key 備註
          <input
            placeholder="例：DAM 用 -2，JOYSOUND 用 -3"
            value={draft.key_note}
            onChange={(e) => set('key_note', e.target.value)}
          />
        </label>
        <label>
          標籤（逗號分隔）
          <input placeholder="動畫, 抒情" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
        </label>
        <label>
          記得的歌詞片段
          <input value={draft.lyrics_hint} onChange={(e) => set('lyrics_hint', e.target.value)} />
        </label>
        <label>
          YouTube 連結（前奏複習用）
          <input type="url" value={draft.youtube_url ?? ''} onChange={(e) => set('youtube_url', e.target.value || null)} />
        </label>
        <label>
          備註
          <textarea rows={3} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button type="button" onClick={() => navigate(-1)}>取消</button>
          <button className="primary" disabled={busy}>{busy ? '儲存中…' : '儲存'}</button>
        </div>
      </form>
    </>
  )
}

function ItunesPicker({ onPick }: { onPick: (t: ItunesTrack) => void }) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<ItunesTrack[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    const q = term.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setStatus('搜尋中…')
      searchItunes(q, ctrl.signal).then(
        (r) => {
          setResults(r)
          setStatus(r.length ? null : '找不到，請手動填寫')
        },
        (e: Error) => e.name !== 'AbortError' && setStatus(e.message),
      )
    }, 350)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [term])

  const active = term.trim().length >= 2

  return (
    <section className="card picker">
      <input
        type="search"
        placeholder="從 Apple Music 搜尋自動帶入（歌名 + 歌手）"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {active && status && <p className="muted small">{status}</p>}
      {active && results.length > 0 && (
        <ul className="picker-results">
          {results.map((t) => (
            <li key={t.trackId}>
              <button
                type="button"
                className="song-row"
                onClick={() => {
                  onPick(t)
                  setTerm('')
                }}
              >
                <Artwork url={t.artworkUrl} size={44} />
                <div className="song-meta">
                  <strong>{t.trackName}</strong>
                  <span className="muted small">
                    {[t.artistName, t.collectionName, t.releaseYear].filter(Boolean).join(' · ')}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
