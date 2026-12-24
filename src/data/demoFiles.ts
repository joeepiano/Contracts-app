// The preview keeps uploads in this browser's own storage. If that is switched off, they last until the page closes.
const memory = new Map<string, File>()

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('contracts-demo', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('files')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const transaction = open.result.transaction('files', mode)
      const request = action(transaction.objectStore('files'))
      transaction.oncomplete = () => {
        open.result.close()
        resolve(request.result)
      }
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    }
  })
}

export async function putFile(path: string, file: File) {
  memory.set(path, file)
  await run('readwrite', (store) => store.put(file, path)).catch(() => {})
}
export async function getFile(path: string): Promise<File | undefined> {
  return memory.get(path) ?? (await run<File | undefined>('readonly', (store) => store.get(path)).catch(() => undefined))
}
export async function dropFile(path: string) {
  memory.delete(path)
  await run('readwrite', (store) => store.delete(path)).catch(() => {})
}
export async function dropAllFiles() {
  memory.clear()
  await run('readwrite', (store) => store.clear()).catch(() => {})
}
