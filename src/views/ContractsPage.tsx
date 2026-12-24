import { useMemo, useState } from 'react'
import {
  canSellIn, EXCLUSIVITY_LABELS, STATUS_LABELS, timeline,
  type Contract, type Exclusivity, type Status, type Timeline,
} from '../lib/contracts'
import { COUNTRIES, countryName, describeTerritory } from '../lib/countries'
import { downloadCsv } from '../lib/csv'
import { daysBetween, showDay, showDistance, type Day } from '../lib/dates'
import { ExclusivityMark, Icon, StatusMark, TermBar } from './ui'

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

function EndCell({ t, today }: { t: Timeline; today: Day }) {
  if (!t.end) return <>No end date</>
  const past = t.end < today
  const word = past ? (t.status === 'ended' ? 'Ended' : 'Expired') : END_WORDS[t.endKind]
  return (
    <>
      <span className="nowrap">{showDay(t.end)}</span>
      <small>{word} {showDistance(today, t.end)}</small>
      <TermBar start={t.start} end={t.end} today={today} />
    </>
  )
}

function NoticeCell({ t, today }: { t: Timeline; today: Day }) {
  if (!t.noticeBy || t.status === 'expired') return <span className="quiet">None</span>
  if (t.noticeBy < today) return <span className="quiet">{t.nextNoticeBy ? 'Passed, will renew' : 'Passed'}</span>
  const soon = daysBetween(today, t.noticeBy) <= 30
  return (
    <span className={soon ? 'soon' : undefined}>
      <span className="nowrap">{soon && <Icon name="notice" />}{showDay(t.noticeBy)}</span>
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

  const statusCount = (status: Status) => contracts.filter((c) => timeline(c, today).status === status).length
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
        <h1>Contracts</h1>
        <div className="actions">
          {canDownload && (
            <button className="button" onClick={() => downloadCsv(rows.map((r) => r.c), today)}>Download for Excel</button>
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
      </div>

      <div className="filters">
        <label className="field grow">
          <span>Search</span>
          <input type="search" placeholder="Name, owner, payment terms…" value={filters.text} onChange={(e) => setFilters({ text: e.target.value })} />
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
