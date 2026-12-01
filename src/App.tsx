import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { fetchCatalog } from './api'
import { authRedirect, supabase } from './lib/supabase'
import { useLoad } from './lib/useLoad'
import Login from './pages/Login'
import SetPassword from './pages/SetPassword'
import SongDetailPage from './pages/SongDetail'
import SongForm from './pages/SongForm'
import SongList from './pages/SongList'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [recovering, setRecovering] = useState(authRedirect.recovery)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <p className="center muted">載入中…</p>
  if (session === null) return <Login initialError={authRedirect.error} />
  if (recovering) return <SetPassword onDone={() => setRecovering(false)} />
  return <SignedIn userId={session.user.id} />
}

function SignedIn({ userId }: { userId: string }) {
  const [catalog] = useLoad(fetchCatalog, [userId])
  const { pathname } = useLocation()
  const editing = pathname === '/new' || pathname.endsWith('/edit')

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">歌リスト</Link>
        <button className="link" onClick={() => confirm('確定要登出嗎？') && supabase.auth.signOut()}>登出</button>
      </header>
      <main>
        {catalog.state === 'loading' && <p className="muted">載入中…</p>}
        {catalog.state === 'error' && <p className="error">{catalog.message}</p>}
        {catalog.state === 'ready' && (
          <Routes>
            <Route path="/" element={<SongList catalog={catalog.data} />} />
            <Route path="/new" element={<SongForm />} />
            <Route path="/song/:id" element={<SongDetailPage catalog={catalog.data} />} />
            <Route path="/song/:id/edit" element={<SongForm />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      {!editing && (
        <Link to="/new" className="fab" aria-label="新增歌曲">
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </Link>
      )}
    </>
  )
}
