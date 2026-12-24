import type { Contract } from './contracts'
import type { Day } from './dates'
import { LINK_PROBLEM, NO_FILE, safeLink, type FileFields } from './files'

export type ProjectRight = 'authorization' | 'exclusivity'
export const PROJECT_RIGHT_LABELS: Record<ProjectRight, string> = {
  authorization: 'Authorization',
  exclusivity: 'Exclusivity',
}

/** A partner's letter giving us rights for one named project. One row of the "projects" table. */
export interface Project extends FileFields {
  id: string
  /** The partner's name, written as it is on their contracts. */
  partner: string
  name: string
  kind: ProjectRight
  /** Country code, or empty. */
  country: string
  /** Last day the letter is valid, or null when it gives none. */
  valid_until: Day | null
  notes: string
}

export const emptyProject = (partner = ''): Project => ({
  id: '', partner, name: '', kind: 'authorization', country: '', valid_until: null, notes: '', ...NO_FILE,
})

export const isCurrent = (p: Project, today: Day) => !p.valid_until || p.valid_until >= today

export type ProjectProblems = Partial<Record<keyof Project, string>>
export function findProjectProblems(p: Project): ProjectProblems {
  const found: ProjectProblems = {}
  if (!p.partner.trim()) found.partner = 'Enter who gave the letter.'
  if (!p.name.trim()) found.name = 'Enter the name of the project.'
  if (p.file_url && !safeLink(p.file_url)) found.file_url = LINK_PROBLEM
  return found
}

/** Capital letters and extra spaces don't make a different partner. */
export const partnerKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export interface Partner {
  key: string
  name: string
  contracts: Contract[]
  projects: Project[]
}

/** Everyone we have a contract with or a project letter from, by name. */
export function listPartners(contracts: Contract[], projects: Project[]): Partner[] {
  const partners = new Map<string, Partner>()
  const find = (name: string) => {
    const key = partnerKey(name)
    if (!partners.has(key)) partners.set(key, { key, name: name.trim(), contracts: [], projects: [] })
    return partners.get(key)!
  }
  for (const c of contracts) find(c.counterparty).contracts.push(c)
  for (const p of projects) find(p.partner).projects.push(p)
  return [...partners.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Uses the spelling already on record when the partner exists. */
export const knownName = (partners: Partner[], name: string) =>
  partners.find((p) => p.key === partnerKey(name))?.name ?? name.trim()
