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

/** A company on the list, whether or not anything is signed with it yet. One row of the "companies" table. */
export interface Company {
  id: string
  name: string
}

export interface Partner {
  key: string
  name: string
  /** Set when the name is on the company list, not only on a contract or letter. */
  company?: Company
  contracts: Contract[]
  projects: Project[]
}

/** Every company on the list, plus anyone we have a contract with or a project letter from, by name. */
export function listPartners(contracts: Contract[], projects: Project[], companies: Company[] = []): Partner[] {
  const partners = new Map<string, Partner>()
  const find = (name: string) => {
    const key = partnerKey(name)
    if (!partners.has(key)) partners.set(key, { key, name: name.trim(), contracts: [], projects: [] })
    return partners.get(key)!
  }
  for (const company of companies) find(company.name).company = company
  for (const c of contracts) find(c.counterparty).contracts.push(c)
  for (const p of projects) find(p.partner).projects.push(p)
  return [...partners.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** The names in a pasted list, one per line, that are not on record yet. Repeats are left out. */
export function newNames(text: string, partners: Partner[]): string[] {
  const seen = new Set(partners.filter((p) => p.company).map((p) => p.key))
  return text.split(/\r?\n/).map((line) => line.trim().replace(/\s+/g, ' ')).filter((name) => {
    const key = partnerKey(name)
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Uses the spelling already on record when the partner exists. */
export const knownName = (partners: Partner[], name: string) =>
  partners.find((p) => p.key === partnerKey(name))?.name ?? name.trim()
