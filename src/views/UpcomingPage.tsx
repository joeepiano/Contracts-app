import { useState } from 'react'
import { keyDates, type Contract, type KeyDate } from '../lib/contracts'
import { addDays, addMonths, daysBetween, showDistance, showMonth, type Day } from '../lib/dates'
import { KIND_LABELS, KindTag } from './ui'

function explain({ contract: c, kind }: KeyDate): string {
  switch (kind) {
    case 'notice':
      return c.auto_renews
        ? `Last day to give notice. After this it renews for ${c.renewal_months} months.`
        : 'Last day to give notice about ending or renewing.'
    case 'renews':
      return `Last day of this term. It renews by itself for ${c.renewal_months} months.`
    case 'expires':
      return 'Expires. It stops unless you sign a renewal.'
    case 'ends':
      return 'Ends. Notice was given or it was closed early.'
  }
}
export function UpcomingPage({ contracts, today }: { contracts: Contract[]; today: Day }) {
  const [months, setMonths] = useState(6)
  const [kind, setKind] = useState<KeyDate['kind'] | 'all'>('all')
  const every = keyDates(contracts, today, addMonths(today, months))
  const dates = every.filter((k) => kind === 'all' || k.kind === kind)
  const monthsShown = [...new Set(dates.map((k) => k.day.slice(0, 7)))]
  const soon = every.filter((k) => k.day <= addDays(today, 30)).length

  return (
    <>
      <div className="title-row">
        <h1>{soon === 0 ? 'Nothing due in the next 30 days' : `${soon} key ${soon === 1 ? 'date' : 'dates'} in the next 30 days`}</h1>
        <label className="field">
          <span>Look ahead</span>
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option>
            <option value={6}>6 months</option>
            <option value={12}>12 months</option>
            <option value={36}>3 years</option>
          </select>
        </label>
      </div>
      <div className="tabs" role="group" aria-label="Kind of date">
        <button aria-pressed={kind === 'all'} onClick={() => setKind('all')}>All <span>{every.length}</span></button>
        {(['notice', 'renews', 'expires', 'ends'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            <i className={`marker ${k}`} />{KIND_LABELS[k]} <span>{every.filter((x) => x.kind === k).length}</span>
          </button>
        ))}
      </div>
      {dates.length === 0 && <p className="empty">No key dates in this period.</p>}
      {monthsShown.map((month) => (
        <section className="month" key={month}>
          <h2>{showMonth(`${month}-01`)}</h2>
          <ol>
            {dates.filter((k) => k.day.startsWith(month)).map((k) => (
              <li key={k.contract.id + k.kind} className={daysBetween(today, k.day) <= 30 ? 'near' : undefined}>
                <strong className="day">{Number(k.day.slice(8))}</strong>
                <div>
                  <a href={`#contract-${k.contract.id}`}>{k.contract.counterparty}</a>
                  <small>
                    {explain(k)}
                    {k.contract.signatory_name && ` Signatory: ${k.contract.signatory_name}.`}
                  </small>
                </div>
                <div className="due">
                  <KindTag kind={k.kind} />
                  <small>{showDistance(today, k.day)}</small>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  )
}
