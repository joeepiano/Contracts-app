import { useSyncExternalStore } from 'react'

export type Route =
  | { view: 'overview' }
  | { view: 'contracts' }
  | { view: 'partners' }
  | { view: 'upcoming' }
  | { view: 'account' }
  /** "partner" is the company to start the contract with. */
  | { view: 'new'; partner?: string }
  | { view: 'contract' | 'edit' | 'partner'; id: string }

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#/, '')
  if (name === 'contracts' || name === 'partners' || name === 'upcoming' || name === 'account' || name === 'new') return { view: name }
  const about = /^(partner|new)-(.+)$/.exec(name)
  if (about) {
    try {
      const key = decodeURIComponent(about[2]!)
      return about[1] === 'new' ? { view: 'new', partner: key } : { view: 'partner', id: key }
    } catch {
      return { view: 'partners' }
    }
  }
  const match = /^(contract|edit)-(.+)$/.exec(name)
  if (match) return { view: match[1] as 'contract' | 'edit', id: match[2]! }
  return { view: 'overview' }
}

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}

export const partnerLink = (key: string) => `#partner-${encodeURIComponent(key)}`

export const newContractLink = (key: string) => `#new-${encodeURIComponent(key)}`

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash)
export const go = (name: string) => {
  location.hash = name
}
