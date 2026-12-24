import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'contracts' }
  | { view: 'upcoming' }
  | { view: 'account' }
  | { view: 'new' }
  | { view: 'contract' | 'edit'; id: string }

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#/, '')
  if (name === 'upcoming' || name === 'account' || name === 'new') return { view: name }
  const match = /^(contract|edit)-(.+)$/.exec(name)
  if (match) return { view: match[1] as 'contract' | 'edit', id: match[2]! }
  return { view: 'contracts' }
}

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash)
export const go = (name: string) => {
  location.hash = name
}
