import type { Contract } from '../lib/contracts'
import type { Company, Project } from '../lib/projects'

export interface User {
  email: string
}

/** Everything the screens need from the outside. One version talks to Supabase, one is the demo. */
export interface Backend {
  isDemo: boolean
  /** Demo only: said at the top of every page. */
  demoNote?: string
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
  listContracts(): Promise<Contract[]>
  /** Adds the contract when its id is empty, otherwise updates it. Returns the saved version. */
  saveContract(contract: Contract): Promise<Contract>
  removeContract(id: string): Promise<void>
  listProjects(): Promise<Project[]>
  saveProject(project: Project): Promise<Project>
  removeProject(id: string): Promise<void>
  listCompanies(): Promise<Company[]>
  addCompanies(names: string[]): Promise<Company[]>
  removeCompany(id: string): Promise<void>
  /** Stores a file and returns its path. */
  uploadFile(file: File): Promise<string>
  deleteFile(path: string): Promise<void>
  /** A web address that opens the file for a short time. */
  fileAddress(path: string): Promise<string>
  /** Demo only: puts the made-up contracts back. */
  startOver?(): Promise<void>
}
