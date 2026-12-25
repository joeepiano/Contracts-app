import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { messageOf } from '../App'
import { emptyContract, EXCLUSIVITY_LABELS, findProblems, type Contract, type Exclusivity, type Problems } from '../lib/contracts'
import type { Partner } from '../lib/projects'
import { CountryPicker } from './CountryPicker'
import { FileField } from './FileField'

const trimmed = (c: Contract): Contract =>
  Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as unknown as Contract

export function ContractForm(props: {
  contracts: Contract[]
  partners: Partner[]
  /** The company to begin a new contract with. */
  startWith?: string
  contract?: Contract
  onSave: (contract: Contract, file: File | null) => Promise<void>
}) {
  const [c, setC] = useState<Contract>(() => props.contract ?? { ...emptyContract(), counterparty: props.startWith ?? '' })
  const [file, setFile] = useState<File | null>(null)
  const [problems, setProblems] = useState<Problems>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const touched = useRef(false)

  const set = <K extends keyof Contract>(key: K, value: Contract[K]) => {
    touched.current = true
    setC((now) => ({ ...now, [key]: value }))
    setProblems((now) => ({ ...now, [key]: undefined }))
  }

  // Ask before closing the tab with unsaved typing.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (touched.current) event.preventDefault()
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const clean = trimmed(c)
    if (!clean.auto_renews) clean.renewal_months = null
    const found = findProblems(clean)
    setProblems(found)
    setError('')
    if (Object.keys(found).length) {
      // Move to the first field that needs attention, once it has been marked.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setBusy(true)
    try {
      await props.onSave(clean, file)
    } catch (problem) {
      setError(`Not saved: ${messageOf(problem)}`)
      setBusy(false)
    }
  }

  const field = (key: keyof Contract, label: string, input: ReactNode, hint?: string) => (
    <label className="field">
      <span>{label}</span>
      {hint && <small>{hint}</small>}
      {input}
      {problems[key] && <em className="problem">{problems[key]}</em>}
    </label>
  )
  type TextKey = { [K in keyof Contract]: Contract[K] extends string ? K : never }[keyof Contract]
  const text = (key: TextKey, label: string, hint?: string, list?: string) =>
    field(key, label, <input value={c[key]} list={list} aria-invalid={!!problems[key]} onChange={(e) => set(key, e.target.value as never)} />, hint)
  const area = (key: TextKey, label: string, hint?: string) =>
    field(key, label, <textarea rows={3} value={c[key]} onChange={(e) => set(key, e.target.value as never)} />, hint)
  const date = (key: 'start_date' | 'end_date' | 'ended_on', label: string, hint?: string) =>
    field(key, label, <input type="date" value={c[key] ?? ''} aria-invalid={!!problems[key]} onChange={(e) => set(key, e.target.value || null)} />, hint)
  const number = (key: 'renewal_months' | 'notice_days', label: string, hint?: string) =>
    field(
      key,
      label,
      <input
        type="number" min={0} step={1} value={c[key] ?? ''} aria-invalid={!!problems[key]}
        onChange={(e) => set(key, e.target.value === '' ? null : Number(e.target.value))}
      />,
      hint,
    )

  // Names used before are offered while typing, so one person isn't spelled two ways.
  const requesters = [...new Set(props.contracts.map((x) => x.requested_by).filter(Boolean))].sort()
  const back = props.contract ? `#contract-${props.contract.id}` : '#contracts'

  return (
    <form ref={form} className="editor" onSubmit={submit} noValidate>
      <h1>{props.contract ? `Edit ${props.contract.counterparty}` : 'Add a contract'}</h1>

      <fieldset>
        <legend>The contract<small>Who it is with, who signed it for them, and who in our company asked for it.</small></legend>
        <div className="fields">
        <div className="grid">
          {text('counterparty', 'Contract with', undefined, 'companies')}
          {text('signatory_name', 'Signatory Name')}
          {text('signatory_email', 'Signatory Email Address')}
          {text('requested_by', 'Requested by', undefined, 'requesters')}
        </div>
        <datalist id="companies">{props.partners.map((p) => <option key={p.key} value={p.name} />)}</datalist>
        <datalist id="requesters">{requesters.map((name) => <option key={name} value={name} />)}</datalist>
        </div>
      </fieldset>

      <fieldset>
        <legend>Dates and notice<small>These work out the status, renewals and notice deadline.</small></legend>
        <div className="fields">
        <div className="grid">
          {date('start_date', 'Start date')}
          {date('end_date', 'End date in the contract', 'Leave empty if it has no fixed end.')}
        </div>
        <label className="check">
          <input type="checkbox" checked={c.auto_renews} onChange={(e) => set('auto_renews', e.target.checked)} />
          <span>It renews by itself unless someone gives notice</span>
        </label>
        <div className="grid">
          {c.auto_renews && number('renewal_months', 'Each renewal lasts (months)')}
          {number('notice_days', 'Notice period (days)', 'How long before the end notice must be given. Leave empty if there is none.')}
          {date('ended_on', 'Ended early or notice given: last day', 'Only fill this in once it is ending.')}
        </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>What we may sell, and where<small>Used for the map and the country search.</small></legend>
        <div className="fields">
        <div className="grid">
          {field(
            'exclusivity',
            'Exclusivity',
            <select value={c.exclusivity} onChange={(e) => set('exclusivity', e.target.value as Exclusivity)}>
              {Object.entries(EXCLUSIVITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>,
          )}
          {text('exclusivity_note', 'Exclusivity details')}
        </div>
        <CountryPicker
          worldwide={c.worldwide}
          countries={c.countries}
          problem={problems.countries}
          onWorldwide={(value) => {
            set('worldwide', value)
            // The list changes meaning (allowed or excepted), so start it again.
            set('countries', [])
          }}
          onCountries={(value) => set('countries', value)}
        />
        {area('minimums', 'Minimum commitments')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Payment<small>How and when we pay or get paid.</small></legend>
        <div className="fields">
        {text('payment_terms', 'Payment terms', 'For example: Net 60 from invoice date')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Signed contract<small>Upload it here, or link to where it is kept.</small></legend>
        <div className="fields">
          <FileField
            value={c} file={file} problem={problems.file_url}
            onFile={(next) => {
              touched.current = true
              setFile(next)
            }}
            onRemove={() => {
              set('file_path', '')
              set('file_name', '')
            }}
            onLink={(url) => set('file_url', url)}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend>Other details<small>Anything else worth finding quickly.</small></legend>
        <div className="fields">
        {area('termination_terms', 'How it can be ended early')}
        {area('notes', 'Notes')}
        </div>
      </fieldset>

      {error && <p className="problem" role="alert">{error}</p>}
      <div className="actions save-bar">
        <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save contract'}</button>
        <a className="button" href={back}>Cancel</a>
      </div>
    </form>
  )
}
