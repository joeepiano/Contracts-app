import { addDays, addMonths, type Day } from './dates'

export type Exclusivity = 'exclusive' | 'partial' | 'non_exclusive' | 'not_stated'

/** One row of the "contracts" table. Field names match the database columns. */
export interface Contract {
  id: string
  title: string
  counterparty: string
  kind: string
  owner: string
  start_date: Day | null
  /** Last day of the term written in the contract. Null means it has no fixed end. */
  end_date: Day | null
  auto_renews: boolean
  /** Length of each automatic renewal. */
  renewal_months: number | null
  /** How many days before the end notice must be given. */
  notice_days: number | null
  /** Last day, when someone has ended the contract or given notice. */
  ended_on: Day | null
  exclusivity: Exclusivity
  exclusivity_note: string
  /** When true, "countries" lists the exceptions. Otherwise it lists where you may sell. */
  worldwide: boolean
  countries: string[]
  payment_terms: string
  value: number | null
  currency: string
  minimums: string
  termination_terms: string
  file_url: string
  notes: string
}

export const EXCLUSIVITY_LABELS: Record<Exclusivity, string> = {
  exclusive: 'Exclusive',
  partial: 'Partly exclusive',
  non_exclusive: 'Not exclusive',
  not_stated: 'Not stated',
}

export type Status = 'active' | 'not_started' | 'expired' | 'ended'

export const STATUS_LABELS: Record<Status, string> = {
  active: 'Active',
  not_started: 'Not started',
  expired: 'Expired',
  ended: 'Ended',
}

export type EndKind = 'renews' | 'expires' | 'ends'

export interface Timeline {
  status: Status
  /** First day of the term running now. */
  start: Day | null
  /** Last day of the term running now, after any automatic renewals. */
  end: Day | null
  endKind: EndKind
  /** Last day to give notice for the term running now. */
  noticeBy: Day | null
  /** For an automatic renewal whose notice day has passed: the next day it can be stopped by. */
  nextNoticeBy: Day | null
  /** How many times it has already renewed by itself. */
  renewals: number
}

export function timeline(c: Contract, today: Day): Timeline {
  const started = !c.start_date || c.start_date <= today
  const running: Status = started ? 'active' : 'not_started'

  if (c.ended_on) {
    return {
      status: c.ended_on < today ? 'ended' : running,
      start: c.start_date,
      end: c.ended_on,
      endKind: 'ends',
      noticeBy: null,
      nextNoticeBy: null,
      renewals: 0,
    }
  }

  if (!c.end_date) {
    return { status: running, start: c.start_date, end: null, endKind: 'expires', noticeBy: null, nextNoticeBy: null, renewals: 0 }
  }

  if (c.auto_renews && c.renewal_months && c.renewal_months > 0) {
    // Count every renewal from the original date, so month-end dates don't drift.
    let renewals = 0
    let end = c.end_date
    while (end < today) end = addMonths(c.end_date, ++renewals * c.renewal_months)
    const noticeFor = (day: Day) => (c.notice_days === null ? null : addDays(day, -c.notice_days))
    const noticeBy = noticeFor(end)
    const missed = noticeBy !== null && noticeBy < today
    return {
      status: running,
      start: renewals ? addDays(addMonths(c.end_date, (renewals - 1) * c.renewal_months), 1) : c.start_date,
      end,
      endKind: 'renews',
      noticeBy,
      nextNoticeBy: missed ? noticeFor(addMonths(c.end_date, (renewals + 1) * c.renewal_months)) : null,
      renewals,
    }
  }

  return {
    status: c.end_date < today ? 'expired' : running,
    start: c.start_date,
    end: c.end_date,
    endKind: 'expires',
    noticeBy: c.notice_days === null ? null : addDays(c.end_date, -c.notice_days),
    nextNoticeBy: null,
    renewals: 0,
  }
}

export interface KeyDate {
  contract: Contract
  day: Day
  kind: 'notice' | EndKind
}

/** Every notice deadline, renewal and expiry from today up to and including "until", soonest first. */
export function keyDates(contracts: Contract[], today: Day, until: Day): KeyDate[] {
  const found: KeyDate[] = []
  for (const contract of contracts) {
    const t = timeline(contract, today)
    if (t.status !== 'active' && t.status !== 'not_started') continue
    const add = (day: Day | null, kind: KeyDate['kind']) => {
      if (day && day >= today && day <= until) found.push({ contract, day, kind })
    }
    add(t.noticeBy, 'notice')
    add(t.end, t.endKind)
  }
  return found.sort(
    (a, b) => a.day.localeCompare(b.day) || a.contract.counterparty.localeCompare(b.contract.counterparty),
  )
}

export function canSellIn(c: Contract, country: string): boolean {
  return c.worldwide ? !c.countries.includes(country) : c.countries.includes(country)
}

/** How strong our right to sell in a country is, weakest first. */
export type Right = 'worldwide' | 'named' | 'exclusive'
export const RIGHT_LABELS: Record<Right, string> = {
  exclusive: 'Exclusive to us',
  named: 'Allowed by name',
  worldwide: 'Only through a worldwide contract',
}
const RIGHT_ORDER: Right[] = ['worldwide', 'named', 'exclusive']

/** The strongest right these contracts give in each country. Countries with none are left out. */
export function sellingRights(contracts: Contract[], allCodes: string[]): Map<string, Right> {
  const best = new Map<string, Right>()
  for (const c of contracts) {
    const right: Right = c.exclusivity === 'exclusive' ? 'exclusive' : c.worldwide ? 'worldwide' : 'named'
    for (const code of c.worldwide ? allCodes.filter((x) => canSellIn(c, x)) : c.countries) {
      const now = best.get(code)
      if (!now || RIGHT_ORDER.indexOf(right) > RIGHT_ORDER.indexOf(now)) best.set(code, right)
    }
  }
  return best
}

/** Only web links are opened, so a pasted "javascript:" address can never run. */
export function safeLink(url: string): string | null {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

export type Problems = Partial<Record<keyof Contract, string>>

export function findProblems(c: Contract): Problems {
  const p: Problems = {}
  if (!c.counterparty.trim()) p.counterparty = 'Enter who the contract is with.'
  if (!c.title.trim()) p.title = 'Enter a name for the contract.'
  if (c.start_date && c.end_date && c.end_date < c.start_date) p.end_date = 'The end is before the start.'
  if (c.auto_renews && !c.end_date) p.end_date = 'Enter the date the current term ends, so renewals can be worked out.'
  if (c.auto_renews && !(c.renewal_months && Number.isInteger(c.renewal_months) && c.renewal_months > 0 && c.renewal_months <= 600))
    p.renewal_months = 'Enter how many months each renewal lasts.'
  if (c.notice_days !== null && !(Number.isInteger(c.notice_days) && c.notice_days >= 0 && c.notice_days <= 3650))
    p.notice_days = 'Enter a whole number of days.'
  if (c.ended_on && c.start_date && c.ended_on < c.start_date) p.ended_on = 'This is before the start.'
  else if (c.ended_on && c.end_date && !c.auto_renews && c.ended_on > c.end_date)
    p.ended_on = 'This is after the contract expires. Change the end date if it was extended.'
  if (!c.worldwide && c.countries.length === 0) p.countries = 'Add at least one country, or choose worldwide.'
  if (c.value !== null && !(Number.isFinite(c.value) && c.value >= 0)) p.value = 'Enter an amount, or leave it empty.'
  if (c.value !== null && !/^[A-Z]{3}$/.test(c.currency)) p.currency = 'Use a three-letter code such as USD.'
  if (c.file_url && !safeLink(c.file_url)) p.file_url = 'Paste a full web link that starts with https://'
  return p
}

export const emptyContract = (): Contract => ({
  id: '',
  title: '',
  counterparty: '',
  kind: '',
  owner: '',
  start_date: null,
  end_date: null,
  auto_renews: false,
  renewal_months: null,
  notice_days: null,
  ended_on: null,
  exclusivity: 'not_stated',
  exclusivity_note: '',
  worldwide: false,
  countries: [],
  payment_terms: '',
  value: null,
  currency: 'USD',
  minimums: '',
  termination_terms: '',
  file_url: '',
  notes: '',
})
