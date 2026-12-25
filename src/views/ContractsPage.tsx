import { useMemo, useState } from 'react'
import {
  canSellIn, EXCLUSIVITY_LABELS, STATUS_LABELS, timeline,
  type Contract, type Exclusivity, type Status, type Timeline,
} from '../lib/contracts'
import { countryName, describeTerritory } from '../lib/countries'
import { canDownload, downloadCsv, toCsv } from '../lib/csv'
import { showDay, showDistance, type Day } from '../lib/dates'
import { partnerKey, type Partner } from '../lib/projects'
import { newContractLink, partnerLink } from '../lib/router'
import { CountryOptions } from './CountryOptions'
import { ExclusivityMark, Initials, StatusMark, TermBar } from './ui'

type SortKey = 'counterparty' | 'end'
interface Filters {
  text: string
  /** "none" lists the companies that have no contract yet. */
  status: Status | 'all' | 'none'
  exclusivity: Exclusivity | 'all'
  country: string
}
const START: Filters = { text: '', status: 'active', exclusivity: 'all', country: '' }

// Kept while the app is open, so going into a contract and back doesn't lose the search.
let remembered: { filters: Filters; sort: SortKey } = { filters: START, sort: 'end' }

function EndCell({ t, today }: { t: Timeline; today: Day }) {
  if (!t.end) return <>No end date</>
  return (
    <>
      <span className="nowrap">{showDay(t.end)}</span>
      <small>{showDistance(today, t.end)}</small>
      <TermBar start={t.start} end={t.end} today={today} />
    </>
  )
}

/** Companies with nothing signed yet, each one click away from its first contract. */
function WithoutContract({ partners }: { partners: Partner[] }) {
  if (partners.length === 0) return <p className="empty">No companies here.</p>
  return (
    <ul className="waiting">
      {partners.map((p) => (
        <li key={p.key}>
          <Initials name={p.name} />
          <a href={partnerLink(p.key)}>{p.name}</a>
          <a className="button" href={newContractLink(p.key)} aria-label={`Add a contract with ${p.name}`}>Add contract</a>
        </li>
      ))}
    </ul>
  )
}

export function ContractsPage({ contracts, partners, today }: { contracts: Contract[]; partners: Partner[]; today: Day }) {
  const [chosenFilters, setFiltersState] = useState(remembered.filters)
  // With no contracts at all, the companies are the only useful thing to show.
  const filters: Filters = contracts.length ? chosenFilters : { ...chosenFilters, status: 'none' }
  const [sort, setSortState] = useState(remembered.sort)
  const setFilters = (change: Partial<Filters>) => {
    const next = { ...filters, ...change }
    remembered = { ...remembered, filters: next }
    setFiltersState(next)
  }
  const setSort = (next: SortKey) => {
    remembered = { ...remembered, sort: next }
    setSortState(next)
  }

  const rows = useMemo(() => {
    const words = filters.text.toLowerCase().split(/\s+/).filter(Boolean)
    return contracts
      .map((c) => ({ c, t: timeline(c, today) }))
      .filter(({ c, t }) => {
        if (filters.status !== 'all' && t.status !== filters.status) return false
        if (filters.exclusivity !== 'all' && c.exclusivity !== filters.exclusivity) return false
        if (filters.country && !canSellIn(c, filters.country)) return false
        const haystack = [c.counterparty, c.signatory_name, c.signatory_email, c.requested_by, c.payment_terms, c.notes].join(' ').toLowerCase()
        return words.every((word) => haystack.includes(word))
      })
      .sort((a, b) => {
        const byName = a.c.counterparty.localeCompare(b.c.counterparty) || (a.c.start_date ?? '').localeCompare(b.c.start_date ?? '')
        if (sort === 'counterparty') return byName
        return (a.t.end ?? '9999').localeCompare(b.t.end ?? '9999') || byName
      })
  }, [contracts, filters, sort, today])

  if (partners.length === 0)
    return (
      <div className="empty">
        <h1>No contracts yet</h1>
        <p>Add your first one and its key dates will show up here.</p>
        <a className="button primary" href="#new">Add a contract</a>
      </div>
    )

  const statusCount = (status: Status) => contracts.filter((c) => timeline(c, today).status === status).length
  const waiting = partners.filter((p) => p.contracts.length === 0)
  const waitingShown = waiting.filter((p) => p.key.includes(partnerKey(filters.text)))
  const noContract = filters.status === 'none'
  const changed = JSON.stringify(filters) !== JSON.stringify(START)

  const heading = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort === key ? 'ascending' : undefined}>
      <button className="sort" onClick={() => setSort(key)}>{label}</button>
    </th>
  )

  return (
    <>
      <div className="title-row">
        <h1>Contracts</h1>
        <div className="actions">
          {canDownload() && !noContract && (
            <button className="button" onClick={() => downloadCsv(toCsv(rows.map((r) => r.c), today), `contracts-${today}.csv`)}>Download for Excel</button>
          )}
          <a className="button primary" href="#new">Add a contract</a>
        </div>
      </div>
      <div className="tabs" role="group" aria-label="Status">
        {(['active', 'not_started', 'expired', 'ended'] as const).map((status) => (
          <button key={status} aria-pressed={filters.status === status} onClick={() => setFilters({ status })}>
            {STATUS_LABELS[status]} <span>{statusCount(status)}</span>
          </button>
        ))}
        <button aria-pressed={filters.status === 'all'} onClick={() => setFilters({ status: 'all' })}>
          All <span>{contracts.length}</span>
        </button>
        <button aria-pressed={noContract} onClick={() => setFilters({ status: 'none' })}>
          No contract yet <span>{waiting.length}</span>
        </button>
      </div>

      <div className="filters">
        <label className="field grow">
          <span>Search</span>
          <input type="search" placeholder={noContract ? 'Company name…' : 'Company, person, payment terms…'} value={filters.text} onChange={(e) => setFilters({ text: e.target.value })} />
        </label>
        {!noContract && (
          <>
            <label className="field">
              <span>Exclusivity</span>
              <select value={filters.exclusivity} onChange={(e) => setFilters({ exclusivity: e.target.value as Filters['exclusivity'] })}>
                <option value="all">Any</option>
                {Object.entries(EXCLUSIVITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>We can sell in</span>
              <select value={filters.country} onChange={(e) => setFilters({ country: e.target.value })}>
                <option value="">Any country</option>
                <CountryOptions />
              </select>
            </label>
          </>
        )}
      </div>

      <p className="count" role="status">
        {noContract ? `Showing ${waitingShown.length} of ${waiting.length} companies` : `Showing ${rows.length} of ${contracts.length}`}
        {!noContract && filters.country && `, allowed in ${countryName(filters.country)}`}
        {changed && contracts.length > 0 && <button className="link" onClick={() => setFilters(START)}>Clear filters</button>}
      </p>

      {noContract ? (
        <WithoutContract partners={waitingShown} />
      ) : rows.length === 0 ? (
        <p className="empty">No contracts match these filters.</p>
      ) : (
        <table className="contracts">
          <thead>
            <tr>
              {heading('counterparty', 'Contract')}
              <th scope="col">Status</th>
              {heading('end', 'Expiry')}
              <th scope="col">Exclusivity</th>
              <th scope="col">Countries</th>
              <th scope="col">Payment terms</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, t }) => (
              <tr key={c.id}>
                <th scope="row">
                  <div className="named">
                    <Initials name={c.counterparty} />
                    <div>
                      <a href={`#contract-${c.id}`}>{c.counterparty}</a>
                      {c.signatory_name && <small>{c.signatory_name}</small>}
                    </div>
                  </div>
                </th>
                <td data-label="Status"><div><StatusMark status={t.status} /></div></td>
                <td data-label="Expiry"><div><EndCell t={t} today={today} /></div></td>
                <td data-label="Exclusivity"><div><ExclusivityMark value={c.exclusivity} /></div></td>
                <td data-label="Countries"><div>{describeTerritory(c, 3)}</div></td>
                <td data-label="Payment terms"><div>{c.payment_terms || <span className="quiet">Not entered</span>}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
