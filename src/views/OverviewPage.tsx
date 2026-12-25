import { useMemo, useState } from 'react'
import { canSellIn, keyDates, sellingRights, timeline, type Contract, type KeyDate } from '../lib/contracts'
import { COUNTRIES, countryName } from '../lib/countries'
import { isCurrent, partnerKey, PROJECT_RIGHT_LABELS, type Partner, type Project } from '../lib/projects'
import { newContractLink, partnerLink } from '../lib/router'
import { addDays, addMonths, daysBetween, showDay, showDistance, type Day } from '../lib/dates'
import { CountryOptions } from './CountryOptions'
import { at, ExclusivityMark, Icon, Initials, KIND_LABELS, KindTag, position, wide, type IconName } from './ui'
import { MapLegend, WorldMap } from './WorldMap'

const CODES = COUNTRIES.map((c) => c.code)
const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

function NextUp({ next, today }: { next: KeyDate | undefined; today: Day }) {
  if (!next)
    return (
      <section className="next-up">
        <h1>Nothing is due in the next 12 months</h1>
        <p>Notice deadlines, renewals and expiry dates will show here as they come closer.</p>
      </section>
    )
  const { contract: c, kind, day } = next
  const days = daysBetween(today, day)
  const meaning = {
    notice: c.auto_renews ? `Without notice it renews for ${c.renewal_months} months.` : 'Last day to give notice about ending or renewing.',
    renews: `It renews by itself for ${c.renewal_months} months.`,
    expires: 'It stops unless you sign a renewal.',
    ends: 'Notice was given or it was closed early.',
  }[kind]
  return (
    <section className="next-up">
      <div>
        <p>Next key date</p>
        <h1>{c.counterparty}</h1>
        {c.signatory_name && <p>Signatory: {c.signatory_name}</p>}
        <p className="meaning"><KindTag kind={kind} /> {meaning}</p>
        <a className="button light" href={`#contract-${c.id}`}>Open the contract</a>
      </div>
      <p className="countdown">
        <strong>{days}</strong>
        <span>{days === 1 ? 'day' : 'days'} left</span>
        <span>{showDay(day)}</span>
      </p>
    </section>
  )
}

function YearAhead({ contracts, today }: { contracts: Contract[]; today: Day }) {
  const [all, setAll] = useState(false)
  const until = addMonths(today, 12)
  const months = Array.from({ length: 12 }, (_, i) => `${addMonths(`${today.slice(0, 7)}-01`, i + 1).slice(0, 7)}-01`).filter((m) => m <= until)
  const dates = keyDates(contracts, today, until)
  const ids = [...new Set(dates.map((k) => k.contract.id))]
  const shown = all ? ids : ids.slice(0, 10)

  return (
    <section className="panel year">
      <div className="panel-head">
        <h2>The year ahead</h2>
        <ul className="legend">
          {(['notice', 'renews', 'expires', 'ends'] as const).filter((kind) => dates.some((k) => k.kind === kind)).map((kind) => (
            <li key={kind}><i className={`marker ${kind}`} />{KIND_LABELS[kind]}</li>
          ))}
        </ul>
      </div>
      {ids.length === 0 ? (
        <p>No key dates in the next 12 months.</p>
      ) : (
        <div className="gantt">
          <div className="scale" aria-hidden="true">
            {months.map((m) => <span key={m} style={at(position(m, today, until))}>{shortMonth.format(new Date(`${m}T00:00Z`))}</span>)}
          </div>
          <ul>
            {shown.map((id) => {
              const mine = dates.filter((k) => k.contract.id === id)
              const c = mine[0]!.contract
              const t = timeline(c, today)
              const from = t.status === 'not_started' ? position(c.start_date!, today, until) : 0
              const to = t.end ? position(t.end, today, until) : 100
              return (
                <li key={id}>
                  <a href={`#contract-${id}`}>{c.counterparty}</a>
                  <div className="track">
                    {months.map((m) => <span key={m} className="grid-line" style={at(position(m, today, until))} />)}
                    <span className="run" style={{ ...at(from), ...wide(to - from) }} />
                    {t.endKind === 'renews' && to < 100 && <span className="run after" style={{ ...at(to), ...wide(100 - to) }} />}
                    {mine.map((k) => (
                      <span
                        key={k.kind} className="point" tabIndex={0} role="img" style={at(position(k.day, today, until))}
                        aria-label={`${KIND_LABELS[k.kind]}, ${showDay(k.day)}`}
                      >
                        <i className={`marker ${k.kind}`} />
                        <span className={`tip${position(k.day, today, until) > 60 ? ' left' : ''}`}>
                          <strong>{showDay(k.day)}</strong>
                          <span>{KIND_LABELS[k.kind]}, {showDistance(today, k.day)}</span>
                        </span>
                      </span>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {ids.length > 10 && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ids.length}`}</button>}
    </section>
  )
}

function WhereWeSell({ contracts, projects }: { contracts: Contract[]; projects: Project[] }) {
  // "projects" holds only letters that are still valid.
  const [country, setCountry] = useState('')
  const rights = useMemo(() => sellingRights(contracts, CODES), [contracts])
  const count = (right: string) => [...rights.values()].filter((r) => r === right).length
  const allowed = country ? contracts.filter((c) => canSellIn(c, country)) : []
  const letters = country ? projects.filter((p) => p.country === country) : []

  return (
    <section className="panel where">
      <div className="panel-head">
        <h2>Where we can sell</h2>
        <MapLegend shown={['exclusive', 'named', 'worldwide']} />
      </div>
      <div className="where-body">
        <WorldMap rights={rights} selected={country} onSelect={setCountry} />
        <div>
          <label className="field">
            <span>Check a country</span>
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Choose, or click the map</option>
              <CountryOptions />
            </select>
          </label>
          {country ? (
            <div role="status">
              <p>{allowed.length === 0 ? `No active contract lets us sell in ${countryName(country)}.` : `${allowed.length} active ${allowed.length === 1 ? 'contract covers' : 'contracts cover'} ${countryName(country)}:`}</p>
              <ul className="covering">
                {allowed.map((c) => (
                  <li key={c.id}>
                    <a href={`#contract-${c.id}`}>{c.counterparty}</a>
                    <ExclusivityMark value={c.exclusivity} />
                  </li>
                ))}
              </ul>
              {letters.length > 0 && (
                <>
                  <p className="covering-head">For single projects only:</p>
                  <ul className="covering">
                    {letters.map((p) => (
                      <li key={p.id}>
                        <span><a href={partnerLink(partnerKey(p.partner))}>{p.partner}</a>, {p.name}</span>
                        <span>{PROJECT_RIGHT_LABELS[p.kind]}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          ) : (
            <p>
              Exclusive in <strong>{count('exclusive')}</strong> countries, and allowed by name in <strong>{count('named')}</strong> more.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

/** How many companies have a contract on record, and the next few that don't. */
function FilledIn({ partners }: { partners: Partner[] }) {
  const waiting = partners.filter((p) => p.contracts.length === 0)
  const done = partners.length - waiting.length
  return (
    <section className="panel filled">
      <h2>{partners.length === 0 ? 'No companies yet' : `${done} of ${partners.length} companies have a contract`}</h2>
      {partners.length === 0 ? (
        <a className="button" href="#partners">Add your companies</a>
      ) : (
        <div className="bar" aria-hidden="true"><span style={wide((done / partners.length) * 100)} /></div>
      )}
      {waiting.length > 0 && (
        <>
          <ul>
            {waiting.slice(0, 4).map((p) => (
              <li key={p.key}>
                <Initials name={p.name} />
                <a href={partnerLink(p.key)}>{p.name}</a>
                <a className="link" href={newContractLink(p.key)} aria-label={`Add a contract with ${p.name}`}>Add contract</a>
              </li>
            ))}
          </ul>
          {waiting.length > 4 && <a href="#partners">See all companies</a>}
        </>
      )}
    </section>
  )
}

export function OverviewPage(props: { contracts: Contract[]; projects: Project[]; partners: Partner[]; today: Day }) {
  const { contracts, projects, partners, today } = props
  const active = contracts.filter((c) => timeline(c, today).status === 'active')
  const soon = keyDates(contracts, today, addDays(today, 90))
  const count = (...kinds: KeyDate['kind'][]) => soon.filter((k) => kinds.includes(k.kind)).length

  const figure = (href: string, icon: IconName, label: string, value: number, note: string, marker: string) => (
    <a href={href}>
      <Icon name={icon} />
      <span>{label}</span>
      <strong>{value}</strong>
      <small><i className={`marker ${marker}`} />{note}</small>
    </a>
  )

  return (
    <div className="overview">
      <section className="figures" aria-label="Key figures">
        {figure('#contracts', 'contracts', 'Active contracts', active.length, `${contracts.length} in total`, 'active')}
        {figure('#upcoming', 'notice', 'Give notice', count('notice'), 'Next 90 days', 'notice')}
        {figure('#upcoming', 'renews', 'Renewing', count('renews'), 'Next 90 days', 'renews')}
        {figure('#upcoming', 'expires', 'Expiring', count('expires', 'ends'), 'Next 90 days', 'expires')}
      </section>
      {contracts.length === 0 ? (
        <section className="next-up">
          <div>
            <h1>Add your first contract</h1>
            <p>Its key dates, the year ahead and the map of where you can sell will show here.</p>
            <div className="actions">
              <a className="button light" href="#new">Add a contract</a>
              {partners.length > 0 && <a className="button ghost" href="#contracts">See all companies</a>}
            </div>
          </div>
        </section>
      ) : (
        <NextUp next={keyDates(contracts, today, addMonths(today, 12))[0]} today={today} />
      )}
      <FilledIn partners={partners} />
      {contracts.length > 0 && <YearAhead contracts={contracts} today={today} />}
      {contracts.length + projects.length > 0 && (
        <WhereWeSell contracts={active} projects={projects.filter((p) => isCurrent(p, today))} />
      )}
    </div>
  )
}
