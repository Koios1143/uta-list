import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function SetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(error.message)
    else onDone()
  }

  return (
    <form className="login card" onSubmit={submit}>
      <h1>歌リスト</h1>
      <h2>設定新密碼</h2>
      <label>
        新密碼
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? '儲存中…' : '儲存'}</button>
    </form>
  )
}
