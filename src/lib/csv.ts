import { EXCLUSIVITY_LABELS, STATUS_LABELS, timeline, type Contract } from './contracts'
import { countryName } from './countries'
import type { Day } from './dates'
import { PROJECT_RIGHT_LABELS, type Project } from './projects'

function cell(value: string | number | null): string {
  if (typeof value === 'number') return String(value)
  let text = value ?? ''
  // A leading = + - or @ would make Excel run the cell as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const toText = (rows: (string | number | null)[][]) => rows.map((row) => row.map(cell).join(',')).join('\r\n')

export function toCsv(contracts: Contract[], today: Day): string {
  const header = [
    'Contract with', 'Signatory name', 'Signatory email', 'Requested by', 'Status', 'Start date', 'End date in contract', 'Current term ends',
    'Renews automatically', 'Renewal months', 'Notice days', 'Give notice by', 'Ended on', 'Exclusivity',
    'Exclusivity details', 'Worldwide', 'Countries (exceptions if worldwide)', 'Payment terms',
    'Minimum commitments', 'Termination terms', 'Uploaded file', 'File link', 'Notes',
  ]
  const rows = contracts.map((c) => {
    const t = timeline(c, today)
    return [
      c.counterparty, c.signatory_name, c.signatory_email, c.requested_by, STATUS_LABELS[t.status], c.start_date, c.end_date, t.end,
      c.auto_renews ? 'Yes' : 'No', c.renewal_months, c.notice_days, t.noticeBy, c.ended_on,
      EXCLUSIVITY_LABELS[c.exclusivity], c.exclusivity_note, c.worldwide ? 'Yes' : 'No',
      c.countries.map(countryName).join('; '), c.payment_terms,
      c.minimums, c.termination_terms, c.file_name, c.file_url, c.notes,
    ]
  })
  return toText([header, ...rows])
}

export function projectsToCsv(projects: Project[]): string {
  const header = ['Partner', 'Project', 'Letter', 'Country', 'Valid until', 'Uploaded file', 'File link', 'Notes']
  return toText([
    header,
    ...projects.map((p) => [
      p.partner, p.name, PROJECT_RIGHT_LABELS[p.kind], p.country && countryName(p.country), p.valid_until, p.file_name, p.file_url, p.notes,
    ]),
  ])
}

/** Embedded previews block downloads, so the buttons only show when the app has its own page. */
export const canDownload = () => window.self === window.top

export function downloadCsv(text: string, fileName: string) {
  // The leading mark tells Excel the file is UTF-8, so accented names survive.
  const blob = new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
