import { useState, type FormEvent } from 'react'
import { msg } from '../lib/i18n'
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
      <h2>{msg.setNewPassword}</h2>
      <label>
        {msg.newPassword}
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
      <button className="primary" disabled={busy}>{busy ? msg.saving : msg.save}</button>
    </form>
  )
}
