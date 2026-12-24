import { EXCLUSIVITY_LABELS, STATUS_LABELS, timeline, type Contract } from './contracts'
import { countryName } from './countries'
import type { Day } from './dates'

function cell(value: string | number | null): string {
  if (typeof value === 'number') return String(value)
  let text = value ?? ''
  // A leading = + - or @ would make Excel run the cell as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function toCsv(contracts: Contract[], today: Day): string {
  const header = [
    'Counterparty', 'Contract', 'Type', 'Our owner', 'Status', 'Start date', 'End date in contract', 'Current term ends',
    'Renews automatically', 'Renewal months', 'Notice days', 'Give notice by', 'Ended on', 'Exclusivity',
    'Exclusivity details', 'Worldwide', 'Countries (exceptions if worldwide)', 'Payment terms', 'Value', 'Currency',
    'Minimum commitments', 'Termination terms', 'File link', 'Notes',
  ]
  const rows = contracts.map((c) => {
    const t = timeline(c, today)
    return [
      c.counterparty, c.title, c.kind, c.owner, STATUS_LABELS[t.status], c.start_date, c.end_date, t.end,
      c.auto_renews ? 'Yes' : 'No', c.renewal_months, c.notice_days, t.noticeBy, c.ended_on,
      EXCLUSIVITY_LABELS[c.exclusivity], c.exclusivity_note, c.worldwide ? 'Yes' : 'No',
      c.countries.map(countryName).join('; '), c.payment_terms, c.value, c.value === null ? '' : c.currency,
      c.minimums, c.termination_terms, c.file_url, c.notes,
    ]
  })
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(contracts: Contract[], today: Day) {
  // The leading mark tells Excel the file is UTF-8, so accented names survive.
  const blob = new Blob(['\uFEFF', toCsv(contracts, today)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `contracts-${today}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
