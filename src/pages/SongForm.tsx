import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { fetchSongDetail, saveSong, updateSong } from '../api'
import Artwork from '../components/Artwork'
import Icon from '../components/Icon'
import KeyStepper from '../components/KeyStepper'
import type { NewSongState } from '../components/TrackRow'
import { fetchLyrics } from '../lib/lyrics'
import { searchTracks } from '../lib/music'
import { trackToDraft, type Track } from '../lib/track'
import { useLoad } from '../lib/useLoad'
import { emptySongDraft, type SongDraft } from '../types'

export default function SongForm() {
  const { id } = useParams()
  const location = useLocation()
  const [existing] = useLoad(async () => (id ? (await fetchSongDetail(id)).song : null), [id])

  if (existing.state === 'loading') return <p className="muted">載入中…</p>
  if (existing.state === 'error') return <p className="error">{existing.message}</p>
  const { id: _id, created_at: _c, ...draft } = existing.data ?? { ...emptySongDraft(), id: '', created_at: '' }
  // 從搜尋或歌手、專輯清單點進來時，帶著那首歌的資料。
  const fromTrack = id ? undefined : (location.state as NewSongState | null)?.track
  return (
    <Editor
      key={id ?? fromTrack?.key ?? 'new'}
      id={id}
      initial={fromTrack ? trackToDraft(fromTrack, draft) : draft}
      lyricsFor={fromTrack}
    />
  )
}

function Editor({ id, initial, lyricsFor }: { id?: string; initial: SongDraft; lyricsFor?: Track }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [tagsText, setTagsText] = useState(initial.tags.join(', '))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [lyricsStatus, setLyricsStatus] = useState<string | null>(lyricsFor ? '抓取歌詞中…' : null)

  const set = <K extends keyof SongDraft>(k: K, v: SongDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  function fetchLyricsInto(title: string, artist: string, durationSec: number | null) {
    return fetchLyrics(title, artist, durationSec).then(
      (lyrics) => {
        if (lyrics) setDraft((d) => ({ ...d, lyrics }))
        setLyricsStatus(lyrics ? null : '找不到歌詞，可以自己貼上')
      },
      (err: Error) => setLyricsStatus(err.message),
    )
  }

  function loadLyrics(title: string, artist: string, durationSec: number | null) {
    if (!title.trim()) return
    setLyricsStatus('抓取歌詞中…')
    fetchLyricsInto(title, artist, durationSec)
  }

  useEffect(() => {
    if (lyricsFor) fetchLyricsInto(lyricsFor.title, lyricsFor.artist, lyricsFor.durationSec)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在帶著歌曲資料打開時抓一次
  }, [])

  function pickTrack(t: Track) {
    setDraft((d) => trackToDraft(t, d))
    if (!draft.lyrics.trim()) loadLyrics(t.title, t.artist, t.durationSec)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const tags = tagsText.split(/[,，、]/).map((t) => t.trim()).filter(Boolean)
      const saved = await saveSong({ ...draft, tags }, id)
      // 歌詞還沒抓回來就存檔時，在背景補上。
      if (!id && !draft.lyrics.trim() && draft.title.trim()) {
        fetchLyrics(draft.title, draft.artist, draft.duration_sec)
          .then((lyrics) => (lyrics ? updateSong(saved.id, { lyrics }) : undefined))
          .catch(() => {})
      }
      navigate(`/song/${saved.id}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <button type="button" className="icon-button" aria-label="返回" onClick={() => navigate(-1)}>
          <Icon name="back" />
        </button>
        <h1>{id ? '編輯歌曲' : '新增歌曲'}</h1>
      </div>
      <TrackPicker onPick={pickTrack} editing={Boolean(id)} />
      <form id="song-form" className="card form" onSubmit={submit}>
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
        {/* 存檔前先試聽，確認是不是想的那一首。 */}
        {draft.preview_url ? (
          <audio controls preload="none" src={draft.preview_url} aria-label="試聽" />
        ) : (
          draft.title && <p className="muted small">這首沒有試聽音訊</p>
        )}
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
        <div className="field">
          <span className="field-label">適合的 Key</span>
          <KeyStepper value={draft.key_shift} onChange={(v) => set('key_shift', v)} />
        </div>
        <label>
          標籤（逗號分隔）
          <input placeholder="動畫, 抒情" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
        </label>
        <div className="field">
          <div className="row between">
            <span className="field-label">歌詞</span>
            <button
              type="button"
              className="link small"
              onClick={() => {
                if (draft.lyrics && !confirm('要用抓到的歌詞取代目前的內容嗎？')) return
                loadLyrics(draft.title, draft.artist, draft.duration_sec)
              }}
            >
              {draft.lyrics ? '重新抓取' : '自動抓取'}
            </button>
          </div>
          <textarea rows={6} value={draft.lyrics} onChange={(e) => set('lyrics', e.target.value)} />
          {lyricsStatus && <p className="muted small">{lyricsStatus}</p>}
        </div>
        <label>
          備註
          <textarea rows={3} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
      </form>
      <div className="action-bar">
        <button type="button" onClick={() => navigate(-1)}>取消</button>
        <button form="song-form" className="primary" disabled={busy}>{busy ? '儲存中…' : '儲存'}</button>
      </div>
    </>
  )
}

function TrackPicker({ onPick, editing }: { onPick: (t: Track) => void; editing: boolean }) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    const q = term.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setStatus('搜尋中…')
      searchTracks(q, ctrl.signal).then(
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
      <label className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="搜尋歌曲資料"
          placeholder={editing ? '重新搜尋並帶入資料' : '輸入歌名、歌手，自動帶入資料'}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      {active && status && <p className="muted small">{status}</p>}
      {active && results[0]?.source === 'musicbrainz' && (
        <p className="muted small">Apple Music 找不到或暫時無法使用，以下來自 MusicBrainz</p>
      )}
      {active && results.length > 0 && (
        <ul className="picker-results">
          {results.map((t) => (
            <li key={t.key}>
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
                  <strong>{t.title}</strong>
                  <span className="muted small">
                    {[t.artist, t.album, t.releaseYear].filter(Boolean).join(' · ')}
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
