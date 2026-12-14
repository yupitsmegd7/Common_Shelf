import { mutate, opt, rate, retireStaleInvites, str } from './actions'
import { local, openLibrary } from './catalogue'
import { issueCode, localAddress, redeemCode } from './local-signin'
import { inspect, maxBytes } from './materials'
import { add, addBooks, cut, day, get, live, pending, profile, uid, type DB, type Repository } from './model'
import { chatFor, check, Fault, thread, view } from './view'

const common = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, noarchive',
  'Referrer-Policy': 'no-referrer',
}
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { ...common, ...headers } })
const fictions = ['fox', 'moon', 'owl', 'cat', 'birch', 'bear', 'quill', 'moss', 'fern']
async function body(req: Request) {
  check(req.headers.get('content-type')?.startsWith('application/json'), 'Expected JSON.', 415)
  const raw = await req.text()
  check(raw.length < 30000, 'That entry is too long.', 413)
  let b
  try {
    b = JSON.parse(raw)
  } catch {}
  check(b && typeof b === 'object' && !Array.isArray(b), 'Invalid entry.', 400)
  return b
}
const sha = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
export async function transaction<T>(repo: Repository, fn: (db: DB) => T): Promise<T> {
  for (let i = 0; i < 8; i++) {
    const before = await repo.read()
    const db = structuredClone(before.db)
    const result = fn(db)
    if (await repo.commit(before, db)) {
      const stale = before.db.attachments
        .filter((a) => !db.attachments.some((x) => x.id === a.id))
        .map((a) => a.key)
      stale.push(
        ...before.db.staging.filter((a) => !db.staging.some((x) => x.id === a.id)).flatMap((a) => a.keys),
      )
      await Promise.all(
        stale.map((key) => repo.remove(key).catch(() => console.warn('Object cleanup deferred'))),
      )
      return result
    }
  }
  throw new Fault('Another change arrived. Please retry.', 409)
}
function prune(d: DB) {
  const now = Date.now()
  cut(d, 'receipts', (x) => x.at < now - day)
  cut(d, 'sessions', (x) => x.expires <= now)
  cut(d, 'staging', (x) => x.at < now - 3600000)
  for (const i of d.invites) if (i.status === 'pending' && !pending(i, now)) i.status = 'expired'
}
async function upload(repo: Repository, req: Request, u: string, chat: string) {
  const h = (s: string) => req.headers.get('x-' + s) || ''
  const nonce = str(h('request-id'), 80)
  const part = Number(h('part') || 0),
    total = Number(h('parts') || 1)
  const size = Number(req.headers.get('content-length') || 0)
  check(
    Number.isInteger(part) &&
      Number.isInteger(total) &&
      total >= 1 &&
      total <= 4 &&
      part >= 0 &&
      part < total &&
      size <= maxBytes,
    'Use a file up to 10 MB.',
    413,
  )
  const initial = (await repo.read()).db
  chatFor(initial, u, chat, true)
  const previous = (d: DB) =>
    d.receipts.find((r) => r.nonce === nonce && r.owner === u && r.action === 'upload')
  if (previous(initial)) return json(previous(initial)!.result)
  const lookup = (d: DB) =>
    d.staging.find(
      (r) => r.owner === u && r.chat === chat && r.nonce === nonce && r.at > Date.now() - 3600000,
    )
  const stage = lookup(initial)
  if (part && (!stage || stage.keys.length < part)) throw new Fault('Please restart the upload.', 409)
  if ((stage?.keys.length || 0) > part) return json({ next: part + 1 })
  if (!stage) rate(initial, u, 'startUpload', 15)
  const chunk = new Uint8Array(await req.arrayBuffer())
  const length = (stage?.size || 0) + chunk.length
  check(length <= maxBytes && chunk.length, 'Use a file up to 10 MB.', 413)
  const key = uid(),
    at = Date.now()
  let data = chunk as Uint8Array,
    mime = 'application/octet-stream',
    name = ''
  if (part === total - 1) {
    const all = new Uint8Array(length)
    let offset = 0
    for (const k of stage?.keys || []) {
      const bytes = await repo.get(k)
      check(bytes, 'Please retry the upload.', 409)
      all.set(new Uint8Array(bytes), offset)
      offset += bytes.byteLength
    }
    all.set(chunk, offset)
    const checked = inspect(all, req.headers.get('content-type') || '')
    data = checked.bytes
    mime = checked.mime
    name = 'reading-material.' + checked.ext
  }
  let note = ''
  try {
    note = decodeURIComponent(h('description'))
  } catch {}
  note = opt(note, 240)
  await repo.put(key, data, mime)
  let result
  try {
    result = await transaction(repo, (d) => {
      prune(d)
      const c = chatFor(d, u, chat, true)
      if (previous(d)) return previous(d)!.result
      let r = lookup(d)
      check((r?.keys.length || 0) === part, 'Please retry the upload.', 409)
      if (!part) {
        rate(d, u, 'startUpload', 15)
        add(d, 'receipts', { owner: u, action: 'startUpload', nonce: 'start-' + nonce, at })
        r = add(d, 'staging', { owner: u, chat, keys: [], nonce, at, size: 0 })
      }
      if (part < total - 1) {
        r!.keys.push(key)
        r!.size = length
        return { next: part + 1 }
      }
      const m = add(d, 'messages', {
        chat,
        owner: u,
        kind: 'File',
        file: true,
        body: note,
        spoiler: h('spoiler') === 'yes',
        at,
      })
      const f = add(d, 'attachments', { chat, message: m.id, owner: u, key, mime, name, size: data.length })
      c.signal = uid()
      const res = { id: f.id }
      add(d, 'receipts', { owner: u, action: 'upload', at, nonce, result: res })
      cut(d, 'staging', (x) => x === r)
      return res
    })
  } catch (e) {
    if (e instanceof Fault) await repo.remove(key)
    throw e
  }
  return json(result)
}
export async function handle(req: Request, repo: Repository) {
  try {
    const loc = new URL(req.url),
      [op, id] = loc.pathname.replace(/^\/api\//, '').split('/')
    const write = req.method === 'POST'
    check(write || req.method === 'GET', 'Method not allowed.', 405)
    if (write) {
      check(
        req.headers.get('x-commonshelf') === '1' && req.headers.get('sec-fetch-site') !== 'cross-site',
        'Open this page directly to continue.',
      )
      const origin = req.headers.get('origin'),
        host = req.headers.get('x-forwarded-host') || req.headers.get('host') || loc.host
      if (origin) check(new URL(origin).host === host || new URL(origin).host === loc.host, 'Invalid origin.')
    }
    const token = req.headers.get('cookie')?.match(/(?:^|;\s*)cs_demo=([\w-]+)/)?.[1] || ''
    const hash = token ? await sha(token) : ''
    const sessionResponse = (secret: string) =>
      json({ ok: true }, 200, {
        'Set-Cookie':
          'cs_demo=' +
          secret +
          '; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800' +
          (loc.protocol === 'https:' ? '; Secure' : ''),
      })
    if (op === 'local-code' && write && repo.demo && repo.localTests) {
      const b = await body(req),
        address = await sha(localAddress(b.email))
      if (b.code === undefined) {
        const challenge = uid()
        const testCode = await transaction(repo, (d) => {
          prune(d)
          return issueCode(d, address, challenge)
        })
        return json({ challenge, testCode })
      }
      const secret = uid() + uid(),
        next = await sha(secret)
      await transaction(repo, (d) => {
        prune(d)
        const user = redeemCode(d, address, str(b.challenge), str(b.code, 6))
        cut(d, 'sessions', (s) => s.id === hash)
        add(d, 'sessions', { id: next, user, expires: Date.now() + day * 7 })
      })
      return sessionResponse(secret)
    }
    if (op === 'demo' && write && repo.demo) {
      const b = await body(req)
      const secret = uid() + uid(),
        next = await sha(secret)
      const session = await transaction(repo, (d) => {
        prune(d)
        cut(d, 'sessions', (x) => x.id === hash)
        let user = b.user
        if (user === 'guest') return 'guest'
        if (user === 'new') {
          user = uid()
          profile(d, user, 'Maple' + user.slice(0, 5), Math.floor(Math.random() * 9))
        } else check(fictions.includes(user) && live(d, user), 'This demo reader is unavailable.', 400)
        add(d, 'sessions', { id: next, user, expires: Date.now() + day * 7 })
        return secret
      })
      return sessionResponse(session)
    }
    let u = ''
    if (!repo.demo && repo.siteSubject) {
      const key = await sha('commonshelf/site/' + repo.siteSubject)
      u = (await repo.read()).db.accounts.find((a) => a.siteKey === key && !a.deleted)?.id || ''
      if (!u)
        u = await transaction(repo, (x) => {
          const prev = x.accounts.find((a) => a.siteKey === key && !a.deleted)
          if (prev) return prev.id
          if (!x.books.length) addBooks(x)
          const id = uid()
          profile(x, id, 'Cedar' + id.slice(0, 6), Math.floor(Math.random() * 9))
          get(x, 'accounts', id)!.siteKey = key
          return id
        })
    } else if (!repo.demo && repo.authenticate && req.headers.has('authorization')) {
      u = (await repo.authenticate!(req.headers.get('authorization')!.replace(/^Bearer /, ''))) || ''
      check(u, 'Sign in again to continue.', 401)
    }
    let d = (await repo.read()).db
    if (repo.demo) u = d.sessions.find((x) => x.id === hash && x.expires > Date.now())?.user || ''
    if (u && !repo.demo && !get(d, 'accounts', u)) {
      await transaction(repo, (x) => {
        if (!x.books.length) addBooks(x)
        if (!get(x, 'accounts', u)) profile(x, u, 'Cedar' + uid().slice(0, 6), Math.floor(Math.random() * 9))
      })
      d = (await repo.read()).db
    }
    const expected = req.headers.get('x-commonshelf-reader')
    if (expected && expected !== (u || 'guest'))
      throw new Fault('The active account has changed. Reopen this view.', 409)
    if (u) check(live(d, u), 'Account unavailable.', 403)
    if (!write && op === 'state')
      return json({
        ...view(d, u),
        demo: repo.demo,
        provider: repo.localTests ? 'local' : repo.siteSubject || repo.demo ? 'chatgpt' : 'supabase',
        testAccount: !!(repo.localTests && u && get(d, 'accounts', u)?.testAddress),
        personas: repo.demo
          ? fictions
              .filter((id) => live(d, id))
              .map((id) => {
                const p = get(d, 'profiles', id)!
                return {
                  id,
                  alias: p.alias,
                  avatar: p.avatar,
                  role: get(d, 'accounts', id)?.role,
                  author: get(d, 'authors', id)?.pen,
                }
              })
          : [],
      })
    check(u, 'Please sign in.', 401)
    if (!write && op === 'catalogue')
      return json(await (repo.demo ? local : openLibrary).search(opt(loc.searchParams.get('q'), 120)))
    if (!write && op === 'chat') return json(thread(d, u, id))
    if (!write && op === 'subscribe') {
      const c = chatFor(d, u, id, true)
      return json({ topic: 'conversation:' + c.id, signal: c.signal })
    }
    if (!write && op === 'file') {
      const f = get(d, 'attachments', id)
      check(f)
      chatFor(d, u, f.chat, true)
      const bytes = await repo.get(f.key)
      check(bytes, 'File unavailable.', 404)
      const fresh = (await repo.read()).db
      check(get(fresh, 'attachments', id))
      chatFor(fresh, u, f.chat, true)
      const stream = new ReadableStream<Uint8Array>({
        start(out) {
          for (let offset = 0; offset < bytes.byteLength; offset += 65536)
            out.enqueue(new Uint8Array(bytes, offset, Math.min(65536, bytes.byteLength - offset)))
          out.close()
        },
      })
      return new Response(stream, {
        headers: {
          ...common,
          'Content-Type': f.mime,
          'Content-Disposition': 'attachment; filename="' + f.name + '"',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        },
      })
    }
    if (write && op === 'upload') return await upload(repo, req, u, id)
    if (write && op === 'action') {
      const b = await body(req),
        nonce = str(b.requestId, 80),
        action = str(b.action, 40)
      const res = await transaction(repo, (x) => {
        check(live(x, u))
        if (repo.demo) check(x.sessions.some((s) => s.id === hash && s.user === u && s.expires > Date.now()))
        prune(x)
        const prior = x.receipts.find((r) => r.owner === u && r.nonce === nonce)
        if (prior) {
          check(prior.action === action, 'Use a fresh request.', 409)
          return prior.result
        }
        check(
          !(action === 'deleteAccount' && repo.demo && fictions.includes(u)),
          'Switch to a new reader to test deletion.',
        )
        const result = mutate(x, u, b) || { ok: true }
        if (
          ['tag', 'removeItem', 'shelve', 'membership', 'pitch', 'interest', 'deleteAccount'].includes(action)
        )
          retireStaleInvites(x)
        if (action !== 'deleteAccount')
          add(x, 'receipts', { owner: u, action, nonce, result, at: Date.now() })
        return result
      })
      if (action === 'deleteAccount' && repo.deleteAuth) await repo.deleteAuth(u)
      return json(res)
    }
    return json({ error: 'Unknown operation.' }, 404)
  } catch (e) {
    if (e instanceof Fault) return json({ error: e.message }, e.status)
    console.error('CommonShelf request failed', e instanceof Error ? e.name : 'unknown')
    return json({ error: 'Could not complete this action. Please retry.' }, 500)
  }
}
