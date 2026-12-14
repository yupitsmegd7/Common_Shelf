import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Preferences } from './preferences'
let expectedReader = ''
export function bindReader(reader: string) {
  expectedReader = reader
}
export type Item = { [key: string]: any }
export type State = {
  software?: Preferences
  provider: 'chatgpt' | 'local' | 'supabase'
  testAccount: boolean
  me: Item
  readers: Item[]
  circles: Item[]
  authors: Item[]
  pitches: Item[]
  shelf: Item[]
  interests: Item[]
  chats: Item[]
  invites: Item[]
  demo: boolean
  personas: Item[]
  blocked: Item[]
  muted: Item[]
  reports: Item[]
  verification: Item[]
  submitted: boolean
  requests: number
}
let service: SupabaseClient | undefined
export function auth() {
  if (!service && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  return service
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export async function api(
  path: string,
  payload?: Item | Blob,
  extra: Record<string, string> = {},
  blob = false,
) {
  const token = (await auth()?.auth.getSession())?.data.session?.access_token
  const headers: Record<string, string> = { 'X-CommonShelf': '1', ...extra }
  if (expectedReader && !['state', 'demo', 'personal', 'local-code'].includes(path))
    headers['x-commonshelf-reader'] = expectedReader
  if (token) headers.Authorization = 'Bearer ' + token
  if (payload && !(payload instanceof Blob)) headers['Content-Type'] = 'application/json'
  const res = await fetch('/api/' + path, {
    method: payload ? 'POST' : 'GET',
    headers,
    body: payload instanceof Blob ? payload : payload ? JSON.stringify(payload) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  })
  if (blob && res.ok) return res.blob()
  const data = await res.json().catch(() => ({ error: 'Service unavailable. Please retry.' }))
  if (!res.ok) throw new ApiError(data.error || 'Please retry.', res.status)
  return data
}
export async function sendFile(chat: string, file: File, description: string, spoiler: boolean) {
  if (file.size > 10485760) throw Error('Choose a file up to 10 MB.')
  const size = 3 * 1024 * 1024,
    n = Math.max(1, Math.ceil(file.size / size)),
    nonce = crypto.randomUUID()
  for (let i = 0; i < n; i++) {
    const part = file.slice(i * size, (i + 1) * size, file.type)
    const run = () =>
      api('upload/' + chat, part, {
        'x-part': String(i),
        'x-parts': String(n),
        'x-request-id': nonce,
        'x-description': encodeURIComponent(description),
        'x-spoiler': spoiler ? 'yes' : 'no',
      })
    try {
      await run()
    } catch (e) {
      if (e instanceof ApiError) throw e
      await run()
    }
  }
}
export const includes = (query: string, ...vals: any[]) =>
  vals.flat(3).filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())
export const when = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
