import { useCallback, useEffect, useState } from 'react'
import type { Backend, User } from './data/backend'
import { saveWithFile } from './data/saveWithFile'
import type { Contract } from './lib/contracts'
import { today as getToday } from './lib/dates'
import { knownName, listPartners, type Company, type Project } from './lib/projects'
import { go, parseRoute, useHash } from './lib/router'
import { Account, NewPassword } from './views/Account'
import { ContractForm } from './views/ContractForm'
import { ContractPage } from './views/ContractPage'
import { ContractsPage } from './views/ContractsPage'
import { OverviewPage } from './views/OverviewPage'
import type { ProjectActions } from './views/Projects'
import { PartnerPage, PartnersPage } from './views/PartnersPage'
import { SignIn } from './views/SignIn'
import { Icon, Initials, type IconName } from './views/ui'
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
  const [projects, setProjects] = useState<Project[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [search, setSearch] = useState('')
  const [today, setToday] = useState(getToday)

  const refresh = useCallback(async () => {
    setToday(getToday())
    try {
      if (!(await backend.isTeamMember())) return setLoad({ state: 'outsider' })
      const [nextContracts, nextProjects, nextCompanies] = await Promise.all([
        backend.listContracts(), backend.listProjects(), backend.listCompanies(),
      ])
      setContracts(nextContracts)
      setProjects(nextProjects)
      setCompanies(nextCompanies)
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

  const partners = listPartners(contracts, projects, companies)

  const save = async (contract: Contract, file: File | null) => {
    const before = contracts.find((c) => c.id === contract.id)
    const others = before ? partners.filter((p) => p.company || p.contracts.length + p.projects.length > 1 || p.contracts[0] !== before) : partners
    const named = { ...contract, counterparty: knownName(others, contract.counterparty) }
    const saved = await saveWithFile(backend, named, before?.file_path ?? '', file, backend.saveContract)
    setContracts((all) => (before ? all.map((c) => (c.id === saved.id ? saved : c)) : [...all, saved]))
    go(`contract-${saved.id}`)
  }
  const remove = async (contract: Contract) => {
    await backend.removeContract(contract.id)
    if (contract.file_path) await backend.deleteFile(contract.file_path).catch(() => {})
    setContracts((all) => all.filter((c) => c.id !== contract.id))
    go('contracts')
  }
  const projectActions: ProjectActions = {
    names: partners.map((p) => p.name),
    openFile: backend.fileAddress,
    async save(project, file) {
      const before = projects.find((p) => p.id === project.id)
      const named = { ...project, partner: knownName(partners, project.partner) }
      const saved = await saveWithFile(backend, named, before?.file_path ?? '', file, backend.saveProject)
      setProjects((all) => (before ? all.map((p) => (p.id === saved.id ? saved : p)) : [...all, saved]))
    },
    async remove(project) {
      await backend.removeProject(project.id)
      if (project.file_path) await backend.deleteFile(project.file_path).catch(() => {})
      setProjects((all) => all.filter((p) => p.id !== project.id))
    },
  }

  const addCompanies = async (names: string[]) => {
    const added = await backend.addCompanies(names)
    setCompanies((all) => [...all, ...added])
  }
  const removeCompany = async (company: Company) => {
    await backend.removeCompany(company.id)
    setCompanies((all) => all.filter((x) => x.id !== company.id))
    go('partners')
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
      case 'partners':
        return <PartnersPage partners={partners} today={today} actions={projectActions} search={search.trim()} onClearSearch={() => setSearch('')} onAdd={addCompanies} />
      case 'partner': {
        const partner = partners.find((p) => p.key === route.id)
        return partner ? (
          <PartnerPage key={partner.key} partner={partner} today={today} actions={projectActions} onRemove={removeCompany} />
        ) : (
          <div className="empty">
            <h1>This partner isn’t here</h1>
            <p>It may have been removed from the list.</p>
            <a className="button" href="#partners">See all partners</a>
          </div>
        )
      }
      case 'new':
        return (
          <ContractForm
            key={`new-${route.partner}`}
            contracts={contracts}
            partners={partners}
            startWith={partners.find((p) => p.key === route.partner)?.name}
            onSave={save}
          />
        )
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
          <ContractForm key={chosen.id} contracts={contracts} partners={partners} contract={chosen} onSave={save} />
        ) : (
          <ContractPage
            key={chosen.id}
            contract={chosen}
            partner={partners.find((p) => p.contracts.includes(chosen))!}
            today={today}
            actions={projectActions}
            onRemove={remove}
          />
        )
      case 'contracts':
        return <ContractsPage contracts={contracts} partners={partners} today={today} />
      default:
        return <OverviewPage contracts={contracts} projects={projects} partners={partners} today={today} />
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
          {tab('partners', 'Partners', 'people', route.view === 'partners' || route.view === 'partner')}
          {tab('upcoming', 'Key dates', 'calendar', route.view === 'upcoming')}
          {tab('account', 'Account', 'person', route.view === 'account')}
        </nav>
        <button className="link signout" onClick={signOut}>Sign out</button>
      </header>
      <div className="page">
        <div className="top">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              go('partners')
            }}
          >
            <input type="search" aria-label="Search companies and projects" placeholder="Search companies…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button aria-label="Search"><Icon name="search" /></button>
          </form>
          <a className="who" href="#account" aria-label={`Account: ${email}`}><Initials name={email} /><span>{email}</span></a>
        </div>
        {backend.isDemo && (
          <p className="demo">
            <span>{backend.demoNote}</span>
            <button
              className="link"
              onClick={() => {
                go('')
                void backend.startOver?.().then(refresh)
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
