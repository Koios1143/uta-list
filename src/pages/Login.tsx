import { useState, type FormEvent } from 'react'
import { appUrl, supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup' | 'forgot'

const TITLE: Record<Mode, string> = { signin: '登入', signup: '註冊', forgot: '重設密碼' }

const AUTH_ERRORS: Record<string, string> = {
  'Invalid login credentials': 'Email 或密碼錯誤',
  'Email not confirmed': '還沒完成 email 驗證，請先點驗證信裡的連結',
  'Email link is invalid or has expired': '連結已失效或過期，請重新申請',
  'Email rate limit exceeded': '寄信次數暫時達到上限，請過一陣子再試',
  'User already registered': '這個 email 已經註冊過，請直接登入',
  'Unsupported provider: provider is not enabled': 'Google 登入尚未啟用',
}
const translate = (message: string | null) => (message ? (AUTH_ERRORS[message] ?? message) : null)

// 用 email + 密碼：加到主畫面的 iOS PWA 收不到 magic link 的 redirect。
export default function Login({ initialError }: { initialError: string | null }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(translate(initialError))
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function signInWithGoogle() {
    setBusy(true)
    setError(null)
    // 成功時瀏覽器會整頁跳轉到 Google，之後導回 appUrl；只有失敗才會回到這裡。
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl } })
    if (error) {
      setError(translate(error.message))
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    const result =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : mode === 'signup'
          ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: appUrl } })
          : await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl })
    setBusy(false)
    if (result.error) {
      setError(translate(result.error.message))
      return
    }
    // signUp 在不需要 email 驗證時會直接回傳 session，App 會自動切換畫面。
    if (mode === 'signup' && !('session' in result.data && result.data.session)) {
      setNotice('驗證信已寄出，請到信箱點連結完成註冊，再回來登入。若這個 email 已經註冊過，請直接登入或重設密碼。')
    }
    if (mode === 'forgot') {
      setNotice('如果這個 email 有註冊，重設密碼的信已經寄出。點信中的連結即可設定新密碼。')
    }
  }

  return (
    <form className="login card" onSubmit={submit}>
      <h1>歌リスト</h1>
      {mode !== 'forgot' && (
        <>
          <button type="button" className="google" onClick={signInWithGoogle} disabled={busy}>
            <GoogleLogo /> 使用 Google 帳號{mode === 'signup' ? '註冊' : '登入'}
          </button>
          <p className="divider small muted">或使用 email</p>
        </>
      )}
      <h2>{TITLE[mode]}</h2>
      <label>
        Email
        <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      {mode !== 'forgot' && (
        <label>
          密碼
          <input
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            minLength={mode === 'signup' ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
      )}
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      <button className="primary" disabled={busy}>{busy ? '處理中…' : TITLE[mode]}</button>
      <div className="row between small">
        {mode === 'signin' ? (
          <>
            <button type="button" className="link" onClick={() => switchTo('signup')}>建立帳號</button>
            <button type="button" className="link" onClick={() => switchTo('forgot')}>忘記密碼</button>
          </>
        ) : (
          <button type="button" className="link" onClick={() => switchTo('signin')}>← 回到登入</button>
        )}
      </div>
    </form>
  )
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  )
}
