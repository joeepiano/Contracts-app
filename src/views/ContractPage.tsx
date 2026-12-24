import { useRef, useState, type ReactNode } from 'react'
import { messageOf } from '../App'
import { EXCLUSIVITY_LABELS, safeLink, timeline, type Contract, type Timeline } from '../lib/contracts'
import { describeTerritory } from '../lib/countries'
import { showDay, showDistance, type Day } from '../lib/dates'
import { StatusMark } from './ContractsPage'

function nextStep(c: Contract, t: Timeline, today: Day): string {
  if (t.status === 'ended') return `This contract ended on ${showDay(t.end!)}.`
  if (t.status === 'expired') return `This contract expired on ${showDay(t.end!)}. There is no renewal on record.`
  if (t.endKind === 'ends') return `This contract ends on ${showDay(t.end!)} and will not renew.`
  if (!t.end) return 'This contract has no fixed end date. It runs until someone ends it.'
  if (t.endKind === 'renews') {
    const renewal = `renews by itself for ${c.renewal_months} months after ${showDay(t.end)}`
    if (!t.noticeBy) return `It ${renewal}. No notice period is entered, so check the contract for one.`
    if (t.noticeBy >= today)
      return `To stop it, give notice by ${showDay(t.noticeBy)} (${showDistance(today, t.noticeBy)}). Otherwise it ${renewal}.`
    return `The notice deadline for this term was ${showDay(t.noticeBy)}, so it ${renewal}. The next chance to stop it is ${showDay(t.nextNoticeBy!)}.`
  }
  const expiry = `It expires on ${showDay(t.end)} (${showDistance(today, t.end)}) unless you sign a renewal.`
  return t.noticeBy && t.noticeBy >= today ? `Give notice about renewing by ${showDay(t.noticeBy)}. ${expiry}` : expiry
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || <span className="quiet">Not entered</span>}</dd>
    </div>
  )
}

export function ContractPage(props: { contract: Contract; today: Day; onRemove: (id: string) => Promise<void> }) {
  const { contract: c, today } = props
  const t = timeline(c, today)
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = safeLink(c.file_url)

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await props.onRemove(c.id)
    } catch (problem) {
      setError(messageOf(problem))
      setBusy(false)
    }
  }

  return (
    <article>
      <p><a href="#contracts">Back to contracts</a></p>
      <div className="title-row">
        <div>
          <h1>{c.counterparty}</h1>
          <p className="subtitle">{c.title} <StatusMark status={t.status} /></p>
        </div>
        <div className="actions">
          <button className="button" onClick={() => dialog.current?.showModal()}>Delete</button>
          <a className="button primary" href={`#edit-${c.id}`}>Edit</a>
        </div>
      </div>
      <p className="next">{nextStep(c, t, today)}</p>

      <div className="facts">
        <section>
          <h2>Dates</h2>
          <dl>
            <Row label="Started">{c.start_date && showDay(c.start_date)}</Row>
            <Row label={t.renewals ? 'Current term ends' : 'Ends'}>{t.end ? showDay(t.end) : 'No fixed end'}</Row>
            {t.renewals > 0 && c.end_date && (
              <Row label="First term ended">{showDay(c.end_date)}, renewed {t.renewals === 1 ? 'once' : `${t.renewals} times`} since</Row>
            )}
            <Row label="Automatic renewal">{c.auto_renews ? `Yes, ${c.renewal_months} months at a time` : 'No'}</Row>
            <Row label="Notice period">{c.notice_days !== null && `${c.notice_days} days`}</Row>
          </dl>
        </section>
        <section>
          <h2>What we may sell, and where</h2>
          <dl>
            <Row label="Exclusivity">
              {EXCLUSIVITY_LABELS[c.exclusivity]}
              {c.exclusivity_note && <small>{c.exclusivity_note}</small>}
            </Row>
            <Row label="Countries">{describeTerritory(c)}</Row>
            <Row label="Minimum commitments">{c.minimums}</Row>
          </dl>
        </section>
        <section>
          <h2>Money</h2>
          <dl>
            <Row label="Payment terms">{c.payment_terms}</Row>
            <Row label="Contract value">{c.value !== null && `${c.currency} ${c.value.toLocaleString('en-GB')}`}</Row>
          </dl>
        </section>
        <section>
          <h2>Other details</h2>
          <dl>
            <Row label="Type">{c.kind}</Row>
            <Row label="Our owner">{c.owner}</Row>
            <Row label="Ending it early">{c.termination_terms}</Row>
            <Row label="Signed file">{file && <a href={file} target="_blank" rel="noreferrer">Open the file</a>}</Row>
            <Row label="Notes">{c.notes}</Row>
          </dl>
        </section>
      </div>

      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this contract?</h2>
        <p>
          This removes {c.counterparty}, {c.title} for the whole team and can’t be undone. If the contract just finished, edit
          it and enter the date it ended instead.
        </p>
        {error && <p className="problem" role="alert">{error}</p>}
        <div className="actions">
          <button className="button" onClick={() => dialog.current?.close()}>Keep it</button>
          <button className="button danger" disabled={busy} onClick={() => void remove()}>Delete for everyone</button>
        </div>
      </dialog>
    </article>
  )
}
