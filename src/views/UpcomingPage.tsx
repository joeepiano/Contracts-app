import { useState } from 'react'
import { keyDates, type Contract, type KeyDate } from '../lib/contracts'
import { addDays, addMonths, daysBetween, showDay, showDistance, showMonth, type Day } from '../lib/dates'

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
const NAMES = { notice: 'Notice', renews: 'Renews', expires: 'Expires', ends: 'Ends' } as const

export function UpcomingPage({ contracts, today }: { contracts: Contract[]; today: Day }) {
  const [months, setMonths] = useState(6)
  const dates = keyDates(contracts, today, addMonths(today, months))
  const monthsShown = [...new Set(dates.map((k) => k.day.slice(0, 7)))]
  const soon = dates.filter((k) => k.day <= addDays(today, 30)).length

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
      <p className="lead">Notice deadlines, renewals and expiry dates, soonest first.</p>
      {dates.length === 0 && <p className="empty">No key dates in this period.</p>}
      {monthsShown.map((month) => (
        <section className="month" key={month}>
          <h2>{showMonth(`${month}-01`)}</h2>
          <ol>
            {dates.filter((k) => k.day.startsWith(month)).map((k) => (
              <li key={k.contract.id + k.kind} className={daysBetween(today, k.day) <= 30 ? 'near' : undefined}>
                <div className="when">
                  <strong>{showDay(k.day)}</strong>
                  <small>{showDistance(today, k.day)}</small>
                </div>
                <span className={`tag ${k.kind}`}>{NAMES[k.kind]}</span>
                <div>
                  <a href={`#contract-${k.contract.id}`}>{k.contract.counterparty}</a>, {k.contract.title}
                  <small>
                    {explain(k)}
                    {k.contract.owner && ` Owner: ${k.contract.owner}.`}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  )
}
