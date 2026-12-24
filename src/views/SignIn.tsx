import { useState, type FormEvent } from 'react'
import { messageOf } from '../App'
import type { Backend } from '../data/backend'

export function SignIn({ backend }: { backend: Backend }) {
  const [forgot, setForgot] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (forgot) {
        await backend.sendPasswordReset(email.trim())
        setSent(true)
      } else {
        await backend.signIn(email.trim(), password)
      }
    } catch (problem) {
      const text = messageOf(problem)
      setError(text === 'Invalid login credentials' ? 'That email and password don’t match. Try again.' : text)
    } finally {
      setBusy(false)
    }
  }

  if (backend.isDemo)
    return (
      <main className="gate">
        <h1>Contract tracker</h1>
        <p>
          In the real app, each teammate signs in here with their email and password. This preview has made-up contracts and
          no accounts, so just step in.
        </p>
        <button className="button primary" onClick={() => void backend.signIn('', '')}>Open the preview</button>
      </main>
    )

  return (
    <main className="gate">
      <h1>Contract tracker</h1>
      <p>{forgot ? 'Enter your email and we’ll send a link to set a new password.' : 'Sign in with your team login.'}</p>
      {sent ? (
        <p role="status">If {email.trim()} has a login, the link is on its way.</p>
      ) : (
        <form onSubmit={submit}>
          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {!forgot && (
            <label className="field">
              <span>Password</span>
              <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {error && <p className="problem" role="alert">{error}</p>}
          <button className="button primary" disabled={busy}>
            {busy ? 'One moment…' : forgot ? 'Send the link' : 'Sign in'}
          </button>
        </form>
      )}
      <button
        className="link"
        onClick={() => {
          setForgot(!forgot)
          setSent(false)
          setError('')
        }}
      >
        {forgot ? 'Back to sign in' : 'Forgot your password?'}
      </button>
    </main>
  )
}
