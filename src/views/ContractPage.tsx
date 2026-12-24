import { useRef, useState, type ReactNode } from 'react'
import { messageOf } from '../App'
import { sellingRights, timeline, type Contract, type Timeline } from '../lib/contracts'
import { COUNTRIES, describeTerritory } from '../lib/countries'
import { showDay, showDistance, type Day } from '../lib/dates'
import { partnerLink } from '../lib/router'
import type { Partner } from '../lib/projects'
import { FileLinks } from './FileField'
import { ProjectList, type ProjectActions } from './Projects'
import { at, ExclusivityMark, Icon, KIND_LABELS, position, StatusMark, wide } from './ui'
import { WorldMap } from './WorldMap'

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

/** The current term as a line: where it began, today, the notice deadline and the end. */
function TermTrack({ t, today }: { t: Timeline; today: Day }) {
  if (!t.start || !t.end || t.start >= t.end || t.end < today || t.start > today) return null
  const now = position(today, t.start, t.end)
  const notice = t.noticeBy && t.noticeBy > t.start ? t.noticeBy : null
  return (
    <div className="term" role="img" aria-label={`Term from ${showDay(t.start)} to ${showDay(t.end)}, ${Math.round(now)}% passed`}>
      <div className="line">
        <span className="gone" style={wide(now)} />
        <span className="today" style={at(now)} />
        {notice && <i className="marker notice" style={at(position(notice, t.start, t.end))} />}
        <i className={`marker ${t.endKind}`} style={at(100)} />
      </div>
      <ul>
        <li><small>Term began</small>{showDay(t.start)}</li>
        <li><small><i className="today-key" />Today</small>{showDay(today)}</li>
        {notice && <li><small><i className="marker notice" />{notice < today ? 'Notice deadline, passed' : 'Give notice by'}</small>{showDay(notice)}</li>}
        <li><small><i className={`marker ${t.endKind}`} />{KIND_LABELS[t.endKind]}</small>{showDay(t.end)}</li>
      </ul>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || <span className="quiet">Not entered</span>}</dd>
    </div>
  )
}

export function ContractPage(props: {
  contract: Contract
  partner: Partner
  today: Day
  actions: ProjectActions
  onRemove: (contract: Contract) => Promise<void>
}) {
  const { contract: c, today } = props
  const t = timeline(c, today)
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const kind = t.status === 'expired' ? 'expires' : t.noticeBy && t.noticeBy >= today && t.status !== 'ended' ? 'notice' : t.end ? t.endKind : 'open'
  const rights = sellingRights([c], COUNTRIES.map((x) => x.code))

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await props.onRemove(c)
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
          <p className="subtitle"><StatusMark status={t.status} /> <a href={partnerLink(props.partner.key)}>Partner portfolio</a></p>
        </div>
        <div className="actions">
          <button className="button" onClick={() => dialog.current?.showModal()}>Delete</button>
          <a className="button primary" href={`#edit-${c.id}`}>Edit</a>
        </div>
      </div>
      <section className={`panel next ${kind}`}>
        <p><Icon name={kind === 'open' ? 'contracts' : kind} />{nextStep(c, t, today)}</p>
        <TermTrack t={t} today={today} />
      </section>

      <div className="facts">
        <section className="panel">
          <h2>Dates and notice</h2>
          <dl>
            <Row label="Notice period">
              {c.notice_days !== null && (
                <>
                  <strong>{c.notice_days} days</strong> before the end
                  {t.noticeBy && t.status !== 'expired' && (
                    <small>{t.noticeBy < today ? `The deadline for this term was ${showDay(t.noticeBy)}` : `Give notice by ${showDay(t.noticeBy)}`}</small>
                  )}
                </>
              )}
            </Row>
            <Row label="Started">{c.start_date && showDay(c.start_date)}</Row>
            <Row label={t.renewals ? 'Current term ends' : 'Ends'}>{t.end ? showDay(t.end) : 'No fixed end'}</Row>
            {t.renewals > 0 && c.end_date && (
              <Row label="First term ended">{showDay(c.end_date)}, renewed {t.renewals === 1 ? 'once' : `${t.renewals} times`} since</Row>
            )}
            <Row label="Automatic renewal">{c.auto_renews ? `Yes, ${c.renewal_months} months at a time` : 'No'}</Row>
          </dl>
        </section>
        <section className="panel territory">
          <h2>What we may sell, and where</h2>
          <WorldMap rights={rights} />
          <dl>
            <Row label="Exclusivity">
              <ExclusivityMark value={c.exclusivity} />
              {c.exclusivity_note && <small>{c.exclusivity_note}</small>}
            </Row>
            <Row label="Countries">{describeTerritory(c)}</Row>
            <Row label="Minimum commitments">{c.minimums}</Row>
          </dl>
        </section>
        <section className="panel">
          <h2>Payment</h2>
          <dl>
            <Row label="Payment terms">{c.payment_terms}</Row>
          </dl>
        </section>
        <ProjectList partner={props.partner.name} projects={props.partner.projects} today={today} actions={props.actions} />
        <section className="panel full">
          <h2>Other details</h2>
          <dl>
            <Row label="Requested by">{c.requested_by}</Row>
            <Row label="Signatory name">{c.signatory_name}</Row>
            <Row label="Signatory email">
              {c.signatory_email && <a href={`mailto:${encodeURIComponent(c.signatory_email)}`}>{c.signatory_email}</a>}
            </Row>
            <Row label="Ending it early">{c.termination_terms}</Row>
            <Row label="Signed contract">{(c.file_path || c.file_url) && <FileLinks value={c} openFile={props.actions.openFile} />}</Row>
            <Row label="Notes">{c.notes}</Row>
          </dl>
        </section>
      </div>

      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this contract?</h2>
        <p>
          This removes the contract with {c.counterparty} for the whole team and can’t be undone. If the contract just finished, edit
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
