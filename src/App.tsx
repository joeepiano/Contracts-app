import { useCallback, useEffect, useState } from 'react'
import type { Backend, User } from './data/backend'
import { resetDemo } from './data/demoBackend'
import type { Contract } from './lib/contracts'
import { today as getToday } from './lib/dates'
import { go, parseRoute, useHash } from './lib/router'
import { Account, NewPassword } from './views/Account'
import { ContractForm } from './views/ContractForm'
import { ContractPage } from './views/ContractPage'
import { ContractsPage } from './views/ContractsPage'
import { OverviewPage } from './views/OverviewPage'
import { SignIn } from './views/SignIn'
import { Icon, type IconName } from './views/ui'
import { UpcomingPage } from './views/UpcomingPage'

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')

export function App({ backend }: { backend: Backend }) {
  // undefined: still finding out whether someone is signed in.
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [needsPassword, setNeedsPassword] = useState(backend.needsNewPassword)

  useEffect(() => backend.watchUser((user: User | null) => setEmail(user?.email ?? null)), [backend])

  if (email === undefined) return <p className="loading">Loading…</p>
  if (email === null) return <SignIn backend={backend} />
  if (needsPassword) return <NewPassword backend={backend} onDone={() => setNeedsPassword(false)} />
  return <Workspace key={email} backend={backend} email={email} />
}

type Load = { state: 'loading' } | { state: 'outsider' } | { state: 'failed'; message: string } | { state: 'ready' }

function Workspace({ backend, email }: { backend: Backend; email: string }) {
  const route = parseRoute(useHash())
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [contracts, setContracts] = useState<Contract[]>([])
  const [today, setToday] = useState(getToday)

  const refresh = useCallback(async () => {
    setToday(getToday())
    try {
      if (!(await backend.isTeamMember())) return setLoad({ state: 'outsider' })
      setContracts(await backend.list())
      setLoad({ state: 'ready' })
    } catch (error) {
      // Keep showing what is already loaded if only a later refresh fails.
      setLoad((now) => (now.state === 'ready' ? now : { state: 'failed', message: messageOf(error) }))
    }
  }, [backend])

  // Load now, and again whenever the person comes back to the tab, to pick up teammates' changes.
  useEffect(() => {
    void refresh()
    const onReturn = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [refresh])

  const where = 'id' in route ? `${route.view}-${route.id}` : route.view
  // Braces matter: newer browsers return a promise from scrollTo, which React would take for a clean-up function.
  useEffect(() => {
    scrollTo(0, 0)
  }, [where])

  const signOut = () => {
    go('')
    void backend.signOut()
  }

  if (load.state === 'outsider')
    return (
      <main className="gate">
        <h1>You’re not on the team list yet</h1>
        <p>
          You’re signed in as {email}, but this login has not been given access to the contracts. Ask whoever runs this app
          to add you.
        </p>
        <button className="button" onClick={signOut}>Sign out</button>
      </main>
    )

  const save = async (contract: Contract) => {
    const saved = await backend.save(contract)
    setContracts((all) => (contract.id ? all.map((c) => (c.id === saved.id ? saved : c)) : [...all, saved]))
    go(`contract-${saved.id}`)
  }
  const remove = async (id: string) => {
    await backend.remove(id)
    setContracts((all) => all.filter((c) => c.id !== id))
    go('contracts')
  }

  const chosen = 'id' in route ? contracts.find((c) => c.id === route.id) : undefined

  const page = () => {
    if (load.state === 'loading') return <p className="loading">Loading contracts…</p>
    if (load.state === 'failed')
      return (
        <div className="empty" role="alert">
          <h1>The contracts could not be loaded</h1>
          <p>{load.message}</p>
          <button className="button" onClick={() => void refresh()}>Try again</button>
        </div>
      )
    switch (route.view) {
      case 'upcoming':
        return <UpcomingPage contracts={contracts} today={today} />
      case 'account':
        return <Account backend={backend} email={email} />
      case 'new':
        return <ContractForm key="new" contracts={contracts} onSave={save} />
      case 'contract':
      case 'edit':
        if (!chosen)
          return (
            <div className="empty">
              <h1>This contract isn’t here</h1>
              <p>It may have been deleted.</p>
              <a className="button" href="#contracts">See all contracts</a>
            </div>
          )
        return route.view === 'edit' ? (
          <ContractForm key={chosen.id} contracts={contracts} contract={chosen} onSave={save} />
        ) : (
          <ContractPage key={chosen.id} contract={chosen} today={today} onRemove={remove} />
        )
      case 'contracts':
        return <ContractsPage contracts={contracts} today={today} />
      default:
        return <OverviewPage contracts={contracts} today={today} />
    }
  }

  const tab = (name: string, label: string, icon: IconName, current: boolean) => (
    <a href={`#${name}`} aria-current={current ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  )

  return (
    <div className="shell">
      <header className="rail">
        <a className="brand" href="#overview">
          <Icon name="mark" />
          Contract tracker
        </a>
        <nav aria-label="Main">
          {tab('overview', 'Overview', 'overview', route.view === 'overview')}
          {tab('contracts', 'Contracts', 'contracts', ['contracts', 'contract', 'edit', 'new'].includes(route.view))}
          {tab('upcoming', 'Key dates', 'calendar', route.view === 'upcoming')}
          {tab('account', 'Account', 'person', route.view === 'account')}
        </nav>
        <button className="link signout" onClick={signOut}>Sign out</button>
      </header>
      <div className="page">
        {backend.isDemo && (
          <p className="demo">
            <span>Preview with made-up contracts. Changes stay in this browser.</span>
            <button
              className="link"
              onClick={() => {
                resetDemo()
                signOut()
              }}
            >
              Start over
            </button>
          </p>
        )}
        <main>{page()}</main>
      </div>
    </div>
  )
}
