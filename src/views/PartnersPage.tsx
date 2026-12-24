import { useState } from 'react'
import { sellingRights, timeline, type Contract } from '../lib/contracts'
import { COUNTRIES, describeTerritory } from '../lib/countries'
import { canDownload, downloadCsv, projectsToCsv } from '../lib/csv'
import { showDay, type Day } from '../lib/dates'
import { emptyProject, isCurrent, partnerKey, type Partner } from '../lib/projects'
import { partnerLink } from '../lib/router'
import { ProjectDialog, ProjectList, type ProjectActions } from './Projects'
import { ExclusivityMark, StatusMark } from './ui'
import { MapLegend, WorldMap } from './WorldMap'

const CODES = COUNTRIES.map((c) => c.code)
const activeOnly = (contracts: Contract[], today: Day) => contracts.filter((c) => timeline(c, today).status === 'active')
const count = (n: number, one: string, many: string) => <span><b>{n}</b> {n === 1 ? one : many}</span>

export function PartnersPage({ partners, today, actions }: { partners: Partner[]; today: Day; actions: ProjectActions }) {
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const wanted = partnerKey(text)
  const shown = partners.filter((p) => p.key.includes(wanted) || p.projects.some((x) => partnerKey(x.name).includes(wanted)))
  const projects = partners.flatMap((p) => p.projects)

  return (
    <>
      <div className="title-row">
        <h1>Partners</h1>
        <div className="actions">
          {canDownload() && projects.length > 0 && (
            <button className="button" onClick={() => downloadCsv(projectsToCsv(projects), `projects-${today}.csv`)}>Download projects for Excel</button>
          )}
          <button className="button primary" onClick={() => setAdding(true)}>Add a project</button>
        </div>
      </div>
      <div className="filters">
        <label className="field grow">
          <span>Search</span>
          <input type="search" placeholder="Partner or project name…" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="empty">{partners.length ? 'No partner or project matches.' : 'Partners show up here once you add a contract or a project.'}</p>
      ) : (
        <ul className="partners">
          {shown.map((p) => (
            <li key={p.key}>
              <a className="panel" href={partnerLink(p.key)}>
                <strong>{p.name}</strong>
                <span className="counts">
                  {count(activeOnly(p.contracts, today).length, 'active contract', 'active contracts')}
                  {count(p.projects.filter((x) => isCurrent(x, today)).length, 'current project', 'current projects')}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {adding && <ProjectDialog project={emptyProject()} actions={actions} onClose={() => setAdding(false)} />}
    </>
  )
}

export function PartnerPage({ partner, today, actions }: { partner: Partner; today: Day; actions: ProjectActions }) {
  const active = activeOnly(partner.contracts, today)
  return (
    <article>
      <p><a href="#partners">Back to partners</a></p>
      <div className="title-row"><h1>{partner.name}</h1></div>
      <div className="stack-panels">
        <ProjectList partner={partner.name} projects={partner.projects} today={today} actions={actions} />
        <section className="panel">
          <div className="panel-head"><h2>Contracts</h2></div>
          {partner.contracts.length === 0 ? (
            <p className="quiet">No contract with this partner, only project letters.</p>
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
