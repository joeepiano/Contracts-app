import { createClient } from '@supabase/supabase-js'
import type { Contract } from '../lib/contracts'
import type { Backend } from './backend'

const COLUMNS =
  'id,title,counterparty,kind,owner,start_date,end_date,auto_renews,renewal_months,notice_days,ended_on,exclusivity,exclusivity_note,worldwide,countries,payment_terms,value,currency,minimums,termination_terms,file_url,notes'

export function supabaseBackend(url: string, key: string): Backend {
  // Read before createClient, which removes these details from the address bar.
  const linkType = new URLSearchParams(location.hash.slice(1)).get('type')
  const db = createClient(url, key)

  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message)
  }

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
    async list() {
      // The API returns at most 1,000 rows at a time, so ask page by page.
      const all: Contract[] = []
      for (;;) {
        const { data, error } = await db
          .from('contracts')
          .select(COLUMNS)
          .order('counterparty')
          .order('id')
          .range(all.length, all.length + 999)
        check(error)
        all.push(...((data ?? []) as Contract[]))
        if ((data ?? []).length < 1000) return all
      }
    },
    async save(contract) {
      const { id, ...fields } = contract
      const query = id ? db.from('contracts').update(fields).eq('id', id) : db.from('contracts').insert(fields)
      const { data, error } = await query.select(COLUMNS).single()
      check(error)
      return data as Contract
    },
    async remove(id) {
      check((await db.from('contracts').delete().eq('id', id).select('id').single()).error)
    },
  }
}
