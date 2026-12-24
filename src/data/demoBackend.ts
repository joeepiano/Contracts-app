import { emptyContract, type Contract } from '../lib/contracts'
import { today } from '../lib/dates'
import { extensionOf } from '../lib/files'
import { emptyProject, type Project } from '../lib/projects'
import type { Backend, User } from './backend'
import { dropAllFiles, dropFile, getFile, putFile } from './demoFiles'
import { sampleContracts, sampleProjects } from './sample'

/** A list kept in this browser. Where storage is switched off it lasts until the page is closed. */
function savedList<T extends { id: string }>(key: string, empty: T, sample: () => T[]) {
  const read = (): T[] => {
    try {
      const saved = localStorage.getItem(key)
      // Keep only today's fields, so lists saved by an earlier version still open.
      if (saved)
        return (JSON.parse(saved) as T[]).map(
          (item) => Object.fromEntries(Object.entries(empty).map(([k, v]) => [k, item[k as keyof T] ?? v])) as T,
        )
    } catch {}
    return sample()
  }
  let items = read()
  const write = (next: T[]) => {
    items = next
    try {
      localStorage.setItem(key, JSON.stringify(items))
    } catch {}
  }
  return {
    all: () => items,
    reload: () => void (items = read()),
    forget() {
      try {
        localStorage.removeItem(key)
      } catch {}
      items = sample()
    },
    save(item: T): T {
      const saved = item.id ? item : { ...item, id: `demo${Date.now()}` }
      write(item.id ? items.map((x) => (x.id === saved.id ? saved : x)) : [...items, saved])
      return saved
    },
    remove: (id: string) => write(items.filter((x) => x.id !== id)),
  }
}

/** Made-up contracts kept in this browser only. There is no real login behind it. */
export function demoBackend(): Backend {
  const contracts = savedList<Contract>('contracts-demo', emptyContract(), () => sampleContracts(today()))
  const projects = savedList<Project>('contracts-demo-projects', emptyProject(), () => sampleProjects(today()))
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
      contracts.reload()
      projects.reload()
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
    async listContracts() {
      return contracts.all()
    },
    async saveContract(contract) {
      return contracts.save(contract)
    },
    async removeContract(id) {
      contracts.remove(id)
    },
    async listProjects() {
      return projects.all()
    },
    async saveProject(project) {
      return projects.save(project)
    },
    async removeProject(id) {
      projects.remove(id)
    },
    async uploadFile(file) {
      const path = `${Date.now()}.${extensionOf(file.name)}`
      await putFile(path, file)
      return path
    },
    async deleteFile(path) {
      await dropFile(path)
    },
    async fileAddress(path) {
      if (window.self !== window.top) throw new Error('Your file is attached. Opening it works in the real app, but not in this preview.')
      const file = await getFile(path)
      if (!file) throw new Error('This file is no longer in this browser.')
      return URL.createObjectURL(file)
    },
    async startOver() {
      contracts.forget()
      projects.forget()
      await dropAllFiles()
    },
  }
}
