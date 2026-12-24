import { useEffect, useRef, useState, type FormEvent } from 'react'
import { messageOf } from '../App'
import { countryName } from '../lib/countries'
import { showDay, type Day } from '../lib/dates'
import {
  emptyProject, findProjectProblems, isCurrent, PROJECT_RIGHT_LABELS,
  type Project, type ProjectProblems, type ProjectRight,
} from '../lib/projects'
import { CountryOptions } from './CountryOptions'
import { FileField, FileLinks } from './FileField'
import { Icon } from './ui'

export interface ProjectActions {
  /** Partners already on record, offered while typing. */
  names: string[]
  openFile: (path: string) => Promise<string>
  save: (project: Project, file: File | null) => Promise<void>
  remove: (project: Project) => Promise<void>
}

/** Adds or edits one project. Pass "partner" when it is already known; it can still be corrected when editing. */
export function ProjectDialog(props: { project: Project; partner?: string; actions: ProjectActions; onClose: () => void }) {
  const { actions, onClose } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [p, setP] = useState(props.project)
  const [file, setFile] = useState<File | null>(null)
  const [problems, setProblems] = useState<ProjectProblems>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  const set = (change: Partial<Project>) => {
    setP((now) => ({ ...now, ...change }))
    setProblems({})
  }
  const attempt = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
      onClose()
    } catch (problem) {
      setError(messageOf(problem))
      setBusy(false)
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const clean = { ...p, partner: p.partner.trim(), name: p.name.trim(), notes: p.notes.trim(), file_url: p.file_url.trim() }
    const found = findProjectProblems(clean)
    setProblems(found)
    if (Object.keys(found).length === 0) void attempt(() => actions.save(clean, file))
  }

  return (
    <dialog ref={dialog} className="project-form" aria-labelledby="project-title" onCancel={(e) => busy && e.preventDefault()} onClose={onClose}>
      <h2 id="project-title">{p.id ? 'Edit project' : 'Add a project'}{props.partner && ` with ${props.partner}`}</h2>
      <form onSubmit={submit} noValidate>
        {(!props.partner || p.id) && (
          <label className="field">
            <span>Partner</span>
            <input value={p.partner} list="partner-names" aria-invalid={!!problems.partner} onChange={(e) => set({ partner: e.target.value })} />
            <datalist id="partner-names">{actions.names.map((name) => <option key={name} value={name} />)}</datalist>
            {problems.partner && <em className="problem">{problems.partner}</em>}
          </label>
        )}
        <label className="field">
          <span>Project name</span>
          <input value={p.name} aria-invalid={!!problems.name} onChange={(e) => set({ name: e.target.value })} />
          {problems.name && <em className="problem">{problems.name}</em>}
        </label>
        <div className="grid">
          <label className="field">
            <span>What the letter gives us</span>
            <select value={p.kind} onChange={(e) => set({ kind: e.target.value as ProjectRight })}>
              {Object.entries(PROJECT_RIGHT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Country</span>
            <select value={p.country} onChange={(e) => set({ country: e.target.value })}>
              <option value="">Not stated</option>
              <CountryOptions />
            </select>
          </label>
          <label className="field">
            <span>Valid until (if the letter says)</span>
            <input type="date" value={p.valid_until ?? ''} onChange={(e) => set({ valid_until: e.target.value || null })} />
          </label>
        </div>
        <h3>Authorization or exclusivity letter</h3>
        <FileField
          value={p} file={file} problem={problems.file_url} onFile={setFile}
          onRemove={() => set({ file_path: '', file_name: '' })}
          onLink={(file_url) => set({ file_url })}
        />
        <label className="field">
          <span>Notes</span>
          <textarea rows={2} value={p.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        {error && <p className="problem" role="alert">Not saved: {error}</p>}
        {deleting ? (
          <div className="attached">
            <span>Delete this project and its letter for the whole team? This can’t be undone.</span>
            <span className="actions">
              <button type="button" className="button danger" disabled={busy} onClick={() => void attempt(() => actions.remove(props.project))}>Delete for everyone</button>
              <button type="button" className="button" onClick={() => setDeleting(false)}>Keep it</button>
            </span>
          </div>
        ) : (
          <div className="actions">
            <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save project'}</button>
            <button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button>
            {p.id && <button type="button" className="link" onClick={() => setDeleting(true)}>Delete</button>}
          </div>
        )}
      </form>
    </dialog>
  )
}

/** One partner's projects, with a button to add another. */
export function ProjectList(props: { partner: string; projects: Project[]; today: Day; actions: ProjectActions }) {
  const { partner, projects, today, actions } = props
  const [editing, setEditing] = useState<Project | null>(null)
  return (
    <section className="panel full">
      <div className="panel-head">
        <h2>Projects with {partner}</h2>
        <button className="button" onClick={() => setEditing(emptyProject(partner))}>Add a project</button>
      </div>
      {projects.length === 0 ? (
        <p className="quiet">No project authorization or exclusivity letters yet.</p>
      ) : (
        <ul className="projects">
          {projects.map((p) => (
            <li key={p.id}>
              <div><strong>{p.name}</strong>{p.notes && <small>{p.notes}</small>}</div>
              <span className="right">{p.kind === 'exclusivity' ? <Icon name="lock" /> : <Icon name="mark" />}{PROJECT_RIGHT_LABELS[p.kind]}</span>
              <div>
                {p.country ? countryName(p.country) : <span className="quiet">No country stated</span>}
                {p.valid_until && (
                  <small className={isCurrent(p, today) ? undefined : 'lapsed'}>
                    {isCurrent(p, today) ? 'Valid until' : 'Expired on'} {showDay(p.valid_until)}
                  </small>
                )}
              </div>
              <div>{p.file_path || p.file_url ? <FileLinks value={p} openFile={actions.openFile} /> : <span className="quiet">No letter attached</span>}</div>
              <button className="button" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>Edit</button>
            </li>
          ))}
        </ul>
      )}
      {editing && <ProjectDialog project={editing} partner={partner} actions={actions} onClose={() => setEditing(null)} />}
    </section>
  )
}
