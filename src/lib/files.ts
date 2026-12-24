/** A signed file or letter: uploaded here, or a link to where it is kept. An item can have both, one or neither. */
export interface FileFields {
  /** Where the upload is stored. Empty when nothing was uploaded. */
  file_path: string
  /** The name the person's file had. */
  file_name: string
  file_url: string
}
export const NO_FILE: FileFields = { file_path: '', file_name: '', file_url: '' }

export const MAX_FILE_MB = 10
const MAX_BYTES = MAX_FILE_MB * 1024 * 1024

/** The same list and limit are enforced again by the database, in supabase/schema.sql. */
export const FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
}
export const FILE_ACCEPT = Object.keys(FILE_TYPES).map((x) => `.${x}`).join(',')

export const extensionOf = (name: string) => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? ''

export function findFileProblem(file: { name: string; size: number }): string | null {
  if (!Object.hasOwn(FILE_TYPES, extensionOf(file.name))) return 'Choose a PDF, a Word document or a picture (JPG or PNG).'
  if (file.size === 0) return 'This file is empty. Choose another one.'
  if (file.size > MAX_BYTES) {
    // Rounded up, so a file just over the limit never reads as "10 MB".
    const size = Math.ceil((file.size / 1024 / 1024) * 10) / 10
    return `This file is ${size} MB and the limit is ${MAX_FILE_MB} MB. Compress the PDF and upload it again, or paste a link instead.`
  }
  return null
}

/** Only web links are opened, so a pasted "javascript:" address can never run. */
export function safeLink(url: string): string | null {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:' ? url : null
  } catch {
    return null
  }
}
export const LINK_PROBLEM = 'Paste a full web link that starts with https://'
