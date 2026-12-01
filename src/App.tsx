import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { fetchCatalog } from './api'
import { authRedirect, supabase } from './lib/supabase'
import { useLoad } from './lib/useLoad'
import Icon from './components/Icon'
import Login from './pages/Login'
import SetPassword from './pages/SetPassword'
import Browse from './pages/Browse'
import Search from './pages/Search'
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

  if (session === undefined) return null
  if (session === null) return <Login initialError={authRedirect.error} />
  if (recovering) return <SetPassword onDone={() => setRecovering(false)} />
  return <SignedIn userId={session.user.id} />
}

function SignedIn({ userId }: { userId: string }) {
  const [catalog] = useLoad(fetchCatalog, [userId])
  const { pathname } = useLocation()
  const onList = pathname === '/'

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/favicon.svg" alt="" width="28" height="28" /> 歌リスト
        </Link>
        <button className="icon-button labelled" onClick={() => confirm('確定要登出嗎？') && supabase.auth.signOut()}>
          <Icon name="logout" size={18} /> 登出
        </button>
      </header>
      <main>
        {catalog.state === 'loading' && <div className="card skeleton" aria-busy="true" aria-label="載入中" />}
        {catalog.state === 'error' && <p className="error">{catalog.message}</p>}
        {catalog.state === 'ready' && (
          <Routes>
            <Route path="/" element={<SongList catalog={catalog.data} />} />
            <Route path="/new" element={<SongForm />} />
            <Route path="/song/:id" element={<SongDetailPage catalog={catalog.data} />} />
            <Route path="/song/:id/edit" element={<SongForm />} />
            <Route path="/browse/:kind" element={<Browse />} />
            <Route path="/search" element={<Search />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      {onList && (
        <nav className="fab-stack" aria-label="新增歌曲">
          <Link to="/search" className="fab secondary" aria-label="搜尋歌手或歌曲">
            <Icon name="search" size={24} />
          </Link>
          <Link to="/new" className="fab" aria-label="新增一首歌">
            <Icon name="plus" size={28} />
          </Link>
        </nav>
      )}
    </>
  )
}
