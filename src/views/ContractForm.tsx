import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { messageOf } from '../App'
import { emptyContract, EXCLUSIVITY_LABELS, findProblems, type Contract, type Exclusivity, type Problems } from '../lib/contracts'
import { CountryPicker } from './CountryPicker'

const KINDS = ['Distribution', 'Reseller', 'Agency', 'Licence', 'Supply', 'Sales channel', 'Services', 'Confidentiality']

const trimmed = (c: Contract): Contract =>
  Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as unknown as Contract

export function ContractForm(props: {
  contracts: Contract[]
  contract?: Contract
  onSave: (contract: Contract) => Promise<void>
}) {
  const [c, setC] = useState<Contract>(() => props.contract ?? emptyContract())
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
      await props.onSave(clean)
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
  const number = (key: 'renewal_months' | 'notice_days' | 'value', label: string, hint?: string) =>
    field(
      key,
      label,
      <input
        type="number" min={0} step={key === 'value' ? 'any' : 1} value={c[key] ?? ''} aria-invalid={!!problems[key]}
        onChange={(e) => set(key, e.target.value === '' ? null : Number(e.target.value))}
      />,
      hint,
    )

  const owners = [...new Set(props.contracts.map((x) => x.owner).filter(Boolean))].sort()
  const back = props.contract ? `#contract-${props.contract.id}` : '#contracts'

  return (
    <form ref={form} className="editor" onSubmit={submit} noValidate>
      <h1>{props.contract ? `Edit ${props.contract.counterparty}` : 'Add a contract'}</h1>

      <fieldset>
        <legend>The contract<small>Who it is with, and who looks after it on our side.</small></legend>
        <div className="fields">
        <div className="grid">
          {text('counterparty', 'Who is it with?')}
          {text('title', 'Contract name')}
          {text('kind', 'Type', undefined, 'kinds')}
          {text('owner', 'Our owner', undefined, 'owners')}
        </div>
        <datalist id="kinds">{KINDS.map((k) => <option key={k} value={k} />)}</datalist>
        <datalist id="owners">{owners.map((k) => <option key={k} value={k} />)}</datalist>
        </div>
      </fieldset>

      <fieldset>
        <legend>Dates<small>These work out the status, renewals and notice deadline.</small></legend>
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
          {number('notice_days', 'Notice period (days before the end)', 'Leave empty if there is none.')}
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
        <legend>Money<small>How and when we pay or get paid.</small></legend>
        <div className="fields">
        {text('payment_terms', 'Payment terms', 'For example: Net 60 from invoice date')}
        <div className="grid">
          {number('value', 'Contract value')}
          {field(
            'currency',
            'Currency',
            <input value={c.currency} maxLength={3} aria-invalid={!!problems.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} />,
          )}
        </div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Other details<small>Anything else worth finding quickly.</small></legend>
        <div className="fields">
        {area('termination_terms', 'How it can be ended early')}
        {text('file_url', 'Link to the signed file')}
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
