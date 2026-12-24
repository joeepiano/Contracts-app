import type { FileFields } from '../lib/files'
import type { Backend } from './backend'

/**
 * Saves an item and its upload together. The new file goes up first and the old one is only deleted
 * once the item is saved, so a failure part-way never loses a file that is still in use.
 */
export async function saveWithFile<T extends FileFields>(
  backend: Pick<Backend, 'uploadFile' | 'deleteFile'>,
  item: T,
  previousPath: string,
  file: File | null,
  save: (item: T) => Promise<T>,
): Promise<T> {
  const path = file ? await backend.uploadFile(file) : item.file_path
  let saved: T
  try {
    saved = await save(file ? { ...item, file_path: path, file_name: file.name } : item)
  } catch (error) {
    if (file) await backend.deleteFile(path).catch(() => {})
    throw error
  }
  // A leftover file only takes up space, so failing to delete it is not worth an error.
  if (previousPath && previousPath !== path) await backend.deleteFile(previousPath).catch(() => {})
  return saved
}
