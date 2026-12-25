import { createClient } from '@supabase/supabase-js'
import { emptyContract, type Contract } from '../lib/contracts'
import { extensionOf, FILE_TYPES } from '../lib/files'
import { emptyProject, type Company, type Project } from '../lib/projects'
import type { Backend } from './backend'

const FILES = 'contract-files'

export function supabaseBackend(url: string, key: string): Backend {
  // Read before createClient, which removes these details from the address bar.
  const linkType = new URLSearchParams(location.hash.slice(1)).get('type')
  const db = createClient(url, key)

  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message)
  }

  /** Reading and writing one table whose columns are the fields of "empty". */
  const table = <T extends { id: string }>(name: string, empty: T, orderBy: string) => {
    const columns = Object.keys(empty).join(',')
    return {
      async list(): Promise<T[]> {
        // The API returns at most 1,000 rows at a time, so ask page by page.
        const all: T[] = []
        for (;;) {
          const { data, error } = await db.from(name).select(columns).order(orderBy).order('id').range(all.length, all.length + 999)
          check(error)
          const rows = (data ?? []) as unknown as T[]
          all.push(...rows)
          if (rows.length < 1000) return all
        }
      },
      async save(item: T): Promise<T> {
        const { id, ...rest } = item
        const fields: Record<string, unknown> = rest
        const query = id ? db.from(name).update(fields).eq('id', id) : db.from(name).insert(fields)
        const { data, error } = await query.select(columns).single()
        check(error)
        return data as unknown as T
      },
      async remove(id: string) {
        check((await db.from(name).delete().eq('id', id).select('id').single()).error)
      },
    }
  }
  const contracts = table<Contract>('contracts', emptyContract(), 'counterparty')
  const companies = table<Company>('companies', { id: '', name: '' }, 'name')
  const projects = table<Project>('projects', emptyProject(), 'partner')

  return {
    isDemo: false,
    needsNewPassword: linkType === 'invite' || linkType === 'recovery',
    watchUser(callback) {
      const { data } = db.auth.onAuthStateChange((_event, session) =>
        callback(session ? { email: session.user.email ?? '' } : null),
      )
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      check((await db.auth.signInWithPassword({ email, password })).error)
    },
    async signOut() {
      check((await db.auth.signOut({ scope: 'local' })).error)
    },
    async sendPasswordReset(email) {
      const redirectTo = location.origin + location.pathname
      check((await db.auth.resetPasswordForEmail(email, { redirectTo })).error)
    },
    async setPassword(password) {
      check((await db.auth.updateUser({ password })).error)
    },
    async isTeamMember() {
      const { data, error } = await db.rpc('is_team_member')
      check(error)
      return data === true
    },
    listContracts: () => contracts.list(),
    saveContract: (contract) => contracts.save(contract),
    removeContract: (id) => contracts.remove(id),
    listProjects: () => projects.list(),
    saveProject: (project) => projects.save(project),
    removeProject: (id) => projects.remove(id),
    listCompanies: () => companies.list(),
    async addCompanies(names) {
      const { data, error } = await db.from('companies').insert(names.map((name) => ({ name }))).select('id,name')
      check(error)
      return data as Company[]
    },
    removeCompany: (id) => companies.remove(id),
    async uploadFile(file) {
      const extension = extensionOf(file.name)
      // A random name: storage accepts few characters, and the real name is kept with the contract.
      const path = `${crypto.randomUUID()}.${extension}`
      check((await db.storage.from(FILES).upload(path, file, { contentType: FILE_TYPES[extension] })).error)
      return path
    },
    async deleteFile(path) {
      check((await db.storage.from(FILES).remove([path])).error)
    },
    async fileAddress(path) {
      const { data, error } = await db.storage.from(FILES).createSignedUrl(path, 300)
      check(error)
      return data!.signedUrl
    },
  }
}
