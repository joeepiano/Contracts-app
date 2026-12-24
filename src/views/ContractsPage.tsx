import { useMemo, useState } from 'react'
import {
  canSellIn, EXCLUSIVITY_LABELS, keyDates, STATUS_LABELS, timeline,
  type Contract, type Exclusivity, type Status, type Timeline,
} from '../lib/contracts'
import { COUNTRIES, countryName, describeTerritory } from '../lib/countries'
import { downloadCsv } from '../lib/csv'
import { addDays, daysBetween, showDay, showDistance, type Day } from '../lib/dates'

type SortKey = 'counterparty' | 'end' | 'notice'
interface Filters {
  text: string
  status: Status | 'all'
  exclusivity: Exclusivity | 'all'
  country: string
}
const START: Filters = { text: '', status: 'active', exclusivity: 'all', country: '' }

// Kept while the app is open, so going into a contract and back doesn't lose the search.
let remembered: { filters: Filters; sort: SortKey } = { filters: START, sort: 'end' }

const END_WORDS = { renews: 'Renews', expires: 'Expires', ends: 'Ends' } as const

export function StatusMark({ status }: { status: Status }) {
  return <span className={`status ${status}`}>{STATUS_LABELS[status]}</span>
}

function EndCell({ t, today }: { t: Timeline; today: Day }) {
  if (!t.end) return <>No end date</>
  const past = t.end < today
  const word = past ? (t.status === 'ended' ? 'Ended' : 'Expired') : END_WORDS[t.endKind]
  return (
    <>
      <span className="nowrap">{showDay(t.end)}</span>
      <small>{word} {showDistance(today, t.end)}</small>
    </>
  )
}

function NoticeCell({ t, today }: { t: Timeline; today: Day }) {
  if (!t.noticeBy || t.status === 'expired') return <span className="quiet">None</span>
  if (t.noticeBy < today) return <span className="quiet">{t.nextNoticeBy ? 'Passed, will renew' : 'Passed'}</span>
  const soon = daysBetween(today, t.noticeBy) <= 30
  return (
    <span className={soon ? 'soon' : undefined}>
      <span className="nowrap">{showDay(t.noticeBy)}</span>
      <small>{showDistance(today, t.noticeBy)}</small>
    </span>
  )
}

export function ContractsPage({ contracts, today }: { contracts: Contract[]; today: Day }) {
  const [filters, setFiltersState] = useState(remembered.filters)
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
    const noticeOrder = (t: Timeline) => (t.noticeBy && t.noticeBy >= today && t.status !== 'expired' ? t.noticeBy : '9999')
    return contracts
      .map((c) => ({ c, t: timeline(c, today) }))
      .filter(({ c, t }) => {
        if (filters.status !== 'all' && t.status !== filters.status) return false
        if (filters.exclusivity !== 'all' && c.exclusivity !== filters.exclusivity) return false
        if (filters.country && !canSellIn(c, filters.country)) return false
        const haystack = [c.counterparty, c.title, c.kind, c.owner, c.payment_terms, c.notes].join(' ').toLowerCase()
        return words.every((word) => haystack.includes(word))
      })
      .sort((a, b) => {
        const byName = a.c.counterparty.localeCompare(b.c.counterparty) || a.c.title.localeCompare(b.c.title)
        if (sort === 'counterparty') return byName
        if (sort === 'notice') return noticeOrder(a.t).localeCompare(noticeOrder(b.t)) || byName
        return (a.t.end ?? '9999').localeCompare(b.t.end ?? '9999') || byName
      })
  }, [contracts, filters, sort, today])

  if (contracts.length === 0)
    return (
      <div className="empty">
        <h1>No contracts yet</h1>
        <p>Add your first one and its key dates will show up here.</p>
        <a className="button primary" href="#new">Add a contract</a>
      </div>
    )

  const activeCount = contracts.filter((c) => timeline(c, today).status === 'active').length
  const next = keyDates(contracts, today, addDays(today, 90))
  const notices = next.filter((k) => k.kind === 'notice').length
  const endings = next.filter((k) => k.kind === 'expires' || k.kind === 'ends').length
  const changed = JSON.stringify(filters) !== JSON.stringify(START)
  // Embedded previews block downloads, so the button only shows when the app has its own page.
  const canDownload = window.self === window.top

  const heading = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort === key ? 'ascending' : undefined}>
      <button className="sort" onClick={() => setSort(key)}>{label}</button>
    </th>
  )

  return (
    <>
      <div className="title-row">
        <h1>{activeCount} active {activeCount === 1 ? 'contract' : 'contracts'}</h1>
        <div className="actions">
          {canDownload && (
            <button className="button" onClick={() => downloadCsv(rows.map((r) => r.c), today)}>Download for Excel</button>
          )}
          <a className="button primary" href="#new">Add a contract</a>
        </div>
      </div>
      <p className="lead">
        In the next 90 days: <strong>{notices}</strong> notice {notices === 1 ? 'deadline' : 'deadlines'} and{' '}
        <strong>{endings}</strong> {endings === 1 ? 'contract' : 'contracts'} ending. <a href="#upcoming">See key dates</a>
      </p>

      <div className="filters">
        <label className="field grow">
          <span>Search</span>
          <input type="search" placeholder="Name, owner, payment terms…" value={filters.text} onChange={(e) => setFilters({ text: e.target.value })} />
        </label>
        <label className="field">
          <span>Status</span>
          <select value={filters.status} onChange={(e) => setFilters({ status: e.target.value as Filters['status'] })}>
            <option value="all">All</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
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
            {COUNTRIES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
      </div>

      <p className="count" role="status">
        Showing {rows.length} of {contracts.length}
        {filters.country && `, allowed in ${countryName(filters.country)}`}
        {changed && <button className="link" onClick={() => setFilters(START)}>Clear filters</button>}
      </p>

      {rows.length === 0 ? (
        <p className="empty">No contracts match these filters.</p>
      ) : (
        <table className="contracts">
          <thead>
            <tr>
              {heading('counterparty', 'Contract')}
              <th scope="col">Status</th>
              {heading('end', 'Expiry or renewal')}
              {heading('notice', 'Give notice by')}
              <th scope="col">Exclusivity</th>
              <th scope="col">Countries</th>
              <th scope="col">Payment terms</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, t }) => (
              <tr key={c.id}>
                <th scope="row">
                  <a href={`#contract-${c.id}`}>{c.counterparty}</a>
                  <small>{c.title}</small>
                </th>
                <td data-label="Status"><div><StatusMark status={t.status} /></div></td>
                <td data-label="Expiry or renewal"><div><EndCell t={t} today={today} /></div></td>
                <td data-label="Give notice by"><div><NoticeCell t={t} today={today} /></div></td>
                <td data-label="Exclusivity"><div>{EXCLUSIVITY_LABELS[c.exclusivity]}</div></td>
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
