import { useState } from 'react'
import { messageOf } from '../App'
import { FILE_ACCEPT, findFileProblem, MAX_FILE_MB, safeLink, type FileFields } from '../lib/files'
import { Icon } from './ui'

/** Upload a file, paste a link, or both. The upload itself happens when the form is saved. */
export function FileField(props: {
  value: FileFields
  file: File | null
  problem?: string
  onFile: (file: File | null) => void
  onRemove: () => void
  onLink: (url: string) => void
}) {
  const { value, file } = props
  const [refused, setRefused] = useState('')
  const attached = file?.name ?? value.file_name

  return (
    <div className="file-field">
      {attached && (
        <div className="attached">
          <Icon name="file" />
          <span>{attached}{file && ' (uploads when you save)'}</span>
          <button type="button" className="link" onClick={() => (file ? props.onFile(null) : props.onRemove())}>Remove</button>
        </div>
      )}
      <label className="field">
        <span>{attached ? 'Upload a different file' : 'Upload a file'}</span>
        <small>PDF, Word or picture, up to {MAX_FILE_MB} MB.</small>
        <input
          type="file" accept={FILE_ACCEPT} aria-invalid={!!refused}
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            // Cleared so that choosing the same file again, once compressed, still counts as a change.
            e.target.value = ''
            if (!chosen) return
            const problem = findFileProblem(chosen)
            setRefused(problem ?? '')
            if (!problem) props.onFile(chosen)
          }}
        />
      </label>
      {refused && <p className="problem" role="alert">{refused}</p>}
      <label className="field">
        <span>Or paste a link to it</span>
        <input value={value.file_url} aria-invalid={!!props.problem} onChange={(e) => props.onLink(e.target.value)} />
        {props.problem && <em className="problem">{props.problem}</em>}
      </label>
    </div>
  )
}

export function FileLinks({ value, openFile }: { value: FileFields; openFile: (path: string) => Promise<string> }) {
  const [problem, setProblem] = useState('')
  const link = safeLink(value.file_url)

  const open = async () => {
    setProblem('')
    // Opened before waiting for the address, or the browser would block it as a pop-up.
    const tab = window.open('', '_blank')
    try {
      const address = await openFile(value.file_path)
      if (tab) {
        tab.opener = null
        tab.location.href = address
      } else {
        location.href = address
      }
    } catch (error) {
      tab?.close()
      setProblem(messageOf(error))
    }
  }

  return (
    <span className="file-links">
      {value.file_path && <button className="link" onClick={() => void open()}>{value.file_name}</button>}
      {link && <a href={link} target="_blank" rel="noreferrer">Open the link</a>}
      {problem && <span className="problem" role="alert">{problem}</span>}
    </span>
  )
}
