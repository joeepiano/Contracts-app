import type { Contract } from '../lib/contracts'

export interface User {
  email: string
}

/** Everything the screens need from the outside. One version talks to Supabase, one is the demo. */
export interface Backend {
  isDemo: boolean
  /** Calls back now and on every sign-in or sign-out. Returns a function that stops it. */
  watchUser(callback: (user: User | null) => void): () => void
  /** True when the page was opened from an invitation or password-reset email. */
  needsNewPassword: boolean
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  sendPasswordReset(email: string): Promise<void>
  setPassword(password: string): Promise<void>
  /** Having a login is not enough: the person must also be on the team list. */
  isTeamMember(): Promise<boolean>
  list(): Promise<Contract[]>
  /** Adds the contract when its id is empty, otherwise updates it. Returns the saved version. */
  save(contract: Contract): Promise<Contract>
  remove(id: string): Promise<void>
}
