import type { CSSProperties } from 'react'
import { EXCLUSIVITY_LABELS, STATUS_LABELS, type Exclusivity, type KeyDate, type Status } from '../lib/contracts'
import { addDays, daysBetween, type Day } from '../lib/dates'

const ICONS = {
  mark: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16l2 2 4-4',
  overview: 'M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z',
  contracts: 'M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 15h7',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.5-4.5 3-6 6.5-6s6 1.5 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.3 2.6 3.5 5.5',
  file: 'M6 3h9l4 4v14H6zM15 3v4h4',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 4-6 8-6s7 1 8 6',
  notice: 'M12 3 2.5 20h19zM12 10v5M12 17.5v.5',
  renews: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',
  expires: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 3',
  ends: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12h8',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
} as const
export type IconName = keyof typeof ICONS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

/** A company's or person's first letters in a round badge. The name is always written beside it. */
export function Initials({ name }: { name: string }) {
  const words = name.split(/[\s.@-]+/).filter((word) => /[\p{L}\p{N}]/u.test(word))
  const letters = words.length > 1 ? [...words[0]!][0]! + [...words[1]!][0]! : [...(words[0] ?? '')].slice(0, 2).join('')
  return <span className="initials" aria-hidden="true">{letters.toUpperCase()}</span>
}

type Kind = KeyDate['kind']
export const KIND_LABELS: Record<Kind, string> = { notice: 'Give notice', renews: 'Renews', expires: 'Expires', ends: 'Ends' }

/** Each kind of date has its own colour and icon, the same on every screen. */
export function KindTag({ kind }: { kind: Kind }) {
  return <span className={`tag ${kind}`}><Icon name={kind} />{KIND_LABELS[kind]}</span>
}

export function StatusMark({ status }: { status: Status }) {
  return <span className={`status ${status}`}>{STATUS_LABELS[status]}</span>
}

export function ExclusivityMark({ value }: { value: Exclusivity }) {
  return (
    <span className={`exclusivity ${value}`}>
      {value === 'exclusive' && <Icon name="lock" />}
      {EXCLUSIVITY_LABELS[value]}
    </span>
  )
}

/** Where a day falls between two others, as a percentage kept inside the track. */
export const position = (day: Day, from: Day, to: Day) =>
  Math.min(100, Math.max(0, (daysBetween(from, day) / Math.max(1, daysBetween(from, to))) * 100))

export const at = (percent: number): CSSProperties => ({ insetInlineStart: `${percent}%` })
export const wide = (percent: number): CSSProperties => ({ inlineSize: `${percent}%` })

/** How much of the current term has gone by. */
export function TermBar({ start, end, today }: { start: Day | null; end: Day | null; today: Day }) {
  if (!start || !end || start > today || end < today) return null
  const gone = Math.round(position(today, start, addDays(end, 1)))
  return (
    <span className="term-bar" role="img" aria-label={`${gone}% of this term has passed`} title={`${gone}% of this term has passed`}>
      <span style={wide(gone)} />
    </span>
  )
}
