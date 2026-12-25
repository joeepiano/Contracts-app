import { useEffect, useRef, useState, type FormEvent } from 'react'
import { messageOf } from '../App'
import { sellingRights, timeline, type Contract } from '../lib/contracts'
import { COUNTRIES, describeTerritory } from '../lib/countries'
import { canDownload, downloadCsv, projectsToCsv } from '../lib/csv'
import { showDay, type Day } from '../lib/dates'
import { emptyProject, isCurrent, newNames, partnerKey, type Company, type Partner } from '../lib/projects'
import { newContractLink, partnerLink } from '../lib/router'
import { ProjectDialog, ProjectList, type ProjectActions } from './Projects'
import { ExclusivityMark, Initials, StatusMark } from './ui'
import { MapLegend, WorldMap } from './WorldMap'

const CODES = COUNTRIES.map((c) => c.code)
const activeOnly = (contracts: Contract[], today: Day) => contracts.filter((c) => timeline(c, today).status === 'active')
const count = (n: number, one: string, many: string) => <span><b>{n}</b> {n === 1 ? one : many}</span>

function AddCompanies(props: { partners: Partner[]; onAdd: (names: string[]) => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const names = newNames(text, props.partners)
    if (names.length === 0) return setError(text.trim() ? 'These are all on the list already.' : 'Enter at least one company.')
    setBusy(true)
    try {
      await props.onAdd(names)
      props.onClose()
    } catch (problem) {
      setError(`Not saved: ${messageOf(problem)}`)
      setBusy(false)
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="companies-title" onClose={props.onClose}>
      <h2 id="companies-title">Add companies</h2>
      <form onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>Company names</span>
          <small>One per line. You can paste a whole list; repeats are skipped.</small>
          <textarea
            rows={8} value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
            }}
          />
        </label>
        {error && <p className="problem" role="alert">{error}</p>}
        <div className="actions">
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Add to the list'}</button>
          <button type="button" className="button" disabled={busy} onClick={props.onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  )
}

export function PartnersPage(props: {
  partners: Partner[]
  today: Day
  actions: ProjectActions
  /** What is typed in the search box at the top of the page. */
  search: string
  onClearSearch: () => void
  onAdd: (names: string[]) => Promise<void>
}) {
  const { partners, today, actions } = props
  const [addingCompanies, setAddingCompanies] = useState(false)
  const [adding, setAdding] = useState(false)
  const wanted = partnerKey(props.search)
  const shown = partners.filter((p) => p.key.includes(wanted) || p.projects.some((x) => partnerKey(x.name).includes(wanted)))
  const projects = partners.flatMap((p) => p.projects)

  return (
    <>
      <div className="title-row">
        <h1>{partners.length} {partners.length === 1 ? 'partner' : 'partners'}</h1>
        <div className="actions">
          {canDownload() && projects.length > 0 && (
            <button className="button" onClick={() => downloadCsv(projectsToCsv(projects), `projects-${today}.csv`)}>Download projects for Excel</button>
          )}
          <button className="button" onClick={() => setAdding(true)}>Add a project</button>
          <button className="button primary" onClick={() => setAddingCompanies(true)}>Add companies</button>
        </div>
      </div>
      {props.search && (
        <p className="count" role="status">
          {shown.length} matching “{props.search}”
          <button className="link" onClick={props.onClearSearch}>Show all</button>
        </p>
      )}
      {shown.length === 0 ? (
        <p className="empty">{partners.length ? 'No partner or project matches.' : 'Add the companies you work with to start.'}</p>
      ) : (
        <ul className="partners">
          {shown.map((p) => (
            <li key={p.key}>
              <a className="panel" href={partnerLink(p.key)}>
                <Initials name={p.name} />
                <span>
                  <strong>{p.name}</strong>
                  <span className="counts">
                    {p.contracts.length + p.projects.length === 0 && 'No contract or project yet'}
                    {p.contracts.length > 0 && count(activeOnly(p.contracts, today).length, 'active contract', 'active contracts')}
                    {p.projects.length > 0 && count(p.projects.filter((x) => isCurrent(x, today)).length, 'current project', 'current projects')}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {addingCompanies && <AddCompanies partners={partners} onAdd={props.onAdd} onClose={() => setAddingCompanies(false)} />}
      {adding && <ProjectDialog project={emptyProject()} actions={actions} onClose={() => setAdding(false)} />}
    </>
  )
}

export function PartnerPage(props: {
  partner: Partner
  today: Day
  actions: ProjectActions
  onRemove: (company: Company) => Promise<void>
}) {
  const { partner, today, actions } = props
  const { company } = partner
  const [error, setError] = useState('')
  const active = activeOnly(partner.contracts, today)
  return (
    <article>
      <p><a href="#partners">Back to partners</a></p>
      <div className="title-row">
        <h1>{partner.name}</h1>
        {/* Only an empty company can go, so nothing signed is ever lost this way. */}
        {company && partner.contracts.length + partner.projects.length === 0 && (
          <button className="button" onClick={() => props.onRemove(company).catch((problem) => setError(messageOf(problem)))}>Remove from the list</button>
        )}
      </div>
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="stack-panels">
        <section className="panel">
          <div className="panel-head">
            <h2>Contracts</h2>
            <a className="button" href={newContractLink(partner.key)}>Add a contract</a>
          </div>
          {partner.contracts.length === 0 ? (
            <p className="quiet">No contract with this partner yet.</p>
          ) : (
            <ul className="partner-contracts">
              {partner.contracts.map((c) => {
                const t = timeline(c, today)
                return (
                  <li key={c.id}>
                    <div><a href={`#contract-${c.id}`}>{c.start_date ? `Contract from ${showDay(c.start_date)}` : 'Contract, start date not entered'}</a><small>{describeTerritory(c, 4)}</small></div>
                    <StatusMark status={t.status} />
                    <ExclusivityMark value={c.exclusivity} />
                    <span>{t.end ? `${t.endKind === 'renews' ? 'Renews' : t.end < today ? 'Ended' : 'Ends'} ${showDay(t.end)}` : 'No end date'}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <ProjectList partner={partner.name} projects={partner.projects} today={today} actions={actions} />
        {active.length > 0 && (
          <section className="panel">
            <div className="panel-head">
              <h2>Where these contracts let us sell</h2>
              <MapLegend shown={['exclusive', 'named', 'worldwide']} />
            </div>
            <WorldMap rights={sellingRights(active, CODES)} />
          </section>
        )}
      </div>
    </article>
  )
}
