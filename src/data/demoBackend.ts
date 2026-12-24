import type { Contract } from '../lib/contracts'
import { today } from '../lib/dates'
import type { Backend, User } from './backend'
import { sampleContracts } from './sample'

const KEY = 'contracts-demo'

// Storage can be switched off in some browsers. The demo then lasts until the page is closed.
function read(): Contract[] {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved) as Contract[]
  } catch {}
  return sampleContracts(today())
}
function write(contracts: Contract[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(contracts))
  } catch {}
}

export function resetDemo() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}

/** Made-up contracts kept in this browser only. There is no real login behind it. */
export function demoBackend(): Backend {
  let contracts = read()
  let user: User | null = null
  const watchers = new Set<(user: User | null) => void>()
  const setUser = (next: User | null) => {
    user = next
    watchers.forEach((tell) => tell(user))
  }

  return {
    isDemo: true,
    needsNewPassword: false,
    watchUser(callback) {
      watchers.add(callback)
      callback(user)
      return () => watchers.delete(callback)
    },
    async signIn() {
      contracts = read()
      setUser({ email: 'demo@example.com' })
    },
    async signOut() {
      setUser(null)
    },
    async sendPasswordReset() {},
    async setPassword() {},
    async isTeamMember() {
      return true
    },
    async list() {
      return contracts
    },
    async save(contract) {
      const saved = contract.id ? contract : { ...contract, id: `demo${Date.now()}` }
      contracts = contract.id ? contracts.map((c) => (c.id === saved.id ? saved : c)) : [...contracts, saved]
      write(contracts)
      return saved
    },
    async remove(id) {
      contracts = contracts.filter((c) => c.id !== id)
      write(contracts)
    },
  }
}
