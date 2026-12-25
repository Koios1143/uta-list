import { useState, type FormEvent } from 'react'
import LanguageToggle from '../components/LanguageToggle'
import { msg } from '../lib/i18n'
import { appUrl, supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup' | 'forgot'

const title = (mode: Mode) => ({ signin: msg.signIn, signup: msg.signUp, forgot: msg.resetPassword })[mode]

const translate = (message: string) => (msg.authErrors as Record<string, string>)[message] ?? message

// 用 email + 密碼：加到主畫面的 iOS PWA 收不到 magic link 的 redirect。
export default function Login({ initialError }: { initialError: string | null }) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // 存原始訊息，顯示時才翻譯，切換語言時已顯示的訊息也會跟著換。
  const [error, setError] = useState<string | null>(initialError)
  const [notice, setNotice] = useState<'signUpSent' | 'resetSent' | null>(null)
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
      setError(error.message)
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
      setError(result.error.message)
      return
    }
    // signUp 在不需要 email 驗證時會直接回傳 session，App 會自動切換畫面。
    if (mode === 'signup' && !('session' in result.data && result.data.session)) {
      setNotice('signUpSent')
    }
    if (mode === 'forgot') {
      setNotice('resetSent')
    }
  }

  return (
    <form className="login card" onSubmit={submit}>
      <h1>歌リスト</h1>
      {mode !== 'forgot' && (
        <>
          <button type="button" className="google" onClick={signInWithGoogle} disabled={busy}>
            <GoogleLogo /> {mode === 'signup' ? msg.googleSignUp : msg.googleSignIn}
          </button>
          <p className="divider small muted">{msg.orUseEmail}</p>
        </>
      )}
      <h2>{title(mode)}</h2>
      <label>
        {msg.email}
        <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      {mode !== 'forgot' && (
        <label>
          {msg.password}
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
      {error && <p className="error">{translate(error)}</p>}
      {notice && <p className="notice">{msg[notice]}</p>}
      <button className="primary" disabled={busy}>{busy ? msg.processing : title(mode)}</button>
      <div className="row between small">
        {mode === 'signin' ? (
          <>
            <button type="button" className="link" onClick={() => switchTo('signup')}>{msg.createAccount}</button>
            <button type="button" className="link" onClick={() => switchTo('forgot')}>{msg.forgotPassword}</button>
          </>
        ) : (
          <button type="button" className="link" onClick={() => switchTo('signin')}>{msg.backToSignIn}</button>
        )}
      </div>
      <LanguageToggle className="link small" />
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
