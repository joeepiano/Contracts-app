// Contract dates are plain calendar days, kept as "YYYY-MM-DD" text so time zones can't shift them.
export type Day = string

const pad = (n: number) => String(n).padStart(2, '0')
const parts = (day: Day) => day.split('-').map(Number) as [number, number, number]
const toUtc = (day: Day) => {
  const [y, m, d] = parts(day)
  return Date.UTC(y, m - 1, d)
}
const fromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10)

const DAY_MS = 86_400_000

export function today(now = new Date()): Day {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(day: Day, days: number): Day {
  return fromUtc(toUtc(day) + days * DAY_MS)
}

/** Adds calendar months. 31 January plus one month is the last day of February. */
export function addMonths(day: Day, months: number): Day {
  const [y, m, d] = parts(day)
  const lastOfTarget = new Date(Date.UTC(y, m + months, 0)).getUTCDate()
  return fromUtc(Date.UTC(y, m - 1 + months, Math.min(d, lastOfTarget)))
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS)
}

const format = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export const showDay = (day: Day) => format.format(toUtc(day))
export const showMonth = (day: Day) => monthFormat.format(toUtc(day))

export function showDistance(from: Day, to: Day): string {
  const days = daysBetween(from, to)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  const size = Math.abs(days)
  const text = size < 60 ? `${size} days` : `${Math.round(size / 30.44)} months`
  return days > 0 ? `in ${text}` : `${text} ago`
}
