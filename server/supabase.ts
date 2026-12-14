import { createClient } from '@supabase/supabase-js'
import { empty, tables, type DB, type Repository } from './model'
export function diff(before: DB, after: DB) {
  const change: Record<string, any> = {}
  for (const t of tables) {
    const old = new Map(before[t].map((r) => [r.id, JSON.stringify(r)]))
    const upserts = after[t].filter((r) => {
      const previous = old.get(r.id)
      old.delete(r.id)
      return previous !== JSON.stringify(r)
    })
    if (upserts.length || old.size) change[t] = { upserts, deleted: [...old.keys()] }
  }
  return change
}
export function supabaseRepo(): Repository {
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const bucket = client.storage.from('reading-materials')
  return {
    demo: false,
    async read() {
      const { data, error } = await client.rpc('cs_snapshot')
      if (error) throw error
      return { revision: data.revision, db: { ...empty(), ...data.db } }
    },
    async commit(old, db) {
      const { data, error } = await client.rpc('cs_commit', {
        expected: old.revision,
        changes: diff(old.db, db),
      })
      if (error) throw error
      return data === true
    },
    async put(key, bytes, mime) {
      const { error } = await bucket.upload(key, bytes, {
        contentType: mime,
        cacheControl: '0',
        upsert: false,
      })
      if (error) throw error
    },
    async get(key) {
      const { data, error } = await bucket.download(key)
      if (error) throw error
      return data.arrayBuffer()
    },
    async remove(key) {
      const { error } = await bucket.remove([key])
      if (error) throw error
    },
    async authenticate(token) {
      const { data, error } = await client.auth.getUser(token)
      return !error && data.user?.email_confirmed_at ? data.user.id : null
    },
    async deleteAuth(id) {
      const { error } = await client.auth.admin.deleteUser(id)
      if (error) throw error
    },
  }
}
