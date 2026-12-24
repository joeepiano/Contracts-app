import { useState, type FormEvent } from 'react'
import { messageOf } from '../App'
import type { Backend } from '../data/backend'

function PasswordForm({ backend, onDone }: { backend: Backend; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (password !== again) return setError('The two passwords are different.')
    setBusy(true)
    setError('')
    try {
      await backend.setPassword(password)
      setPassword('')
      setAgain('')
      onDone()
    } catch (problem) {
      setError(messageOf(problem))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span>New password (at least 10 characters)</span>
        <input type="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <label className="field">
        <span>Type it again</span>
        <input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
      </label>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
    </form>
  )
}

/** Shown after opening an invitation or password-reset email. */
export function NewPassword({ backend, onDone }: { backend: Backend; onDone: () => void }) {
  return (
    <main className="gate">
      <h1>Choose your password</h1>
      <p>You’ll use it with your email each time you sign in.</p>
      <PasswordForm backend={backend} onDone={onDone} />
    </main>
  )
}

export function Account({ backend, email }: { backend: Backend; email: string }) {
  const [saved, setSaved] = useState(false)
  return (
    <div className="narrow">
      <h1>Your account</h1>
      <p>Signed in as {email}.</p>
      {backend.isDemo ? (
        <p>In the real app you can change your password here.</p>
      ) : (
        <>
          <h2>Change your password</h2>
          <PasswordForm backend={backend} onDone={() => setSaved(true)} />
          {saved && <p role="status">Your new password is saved.</p>}
        </>
      )}
    </div>
  )
}
