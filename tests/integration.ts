import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { intents, purposes } from '../lib/books'
import { measure } from '../lib/matching'
import { mutate } from '../server/actions'
import { local } from '../server/catalogue'
import { handle, transaction } from '../server/http'
import { localRepo } from '../server/local'
import { inspect, maxBytes } from '../server/materials'
import { day, empty, get, uid } from '../server/model'
import { seed } from '../server/seed'
import { diff } from '../server/supabase'

const defaultInvite = { action: 'invite', context: 'book:ackroyd', purpose: purposes[0], target: 'moon' }
const authHeaders = { 'x-commonshelf': '1', 'content-type': 'application/json' }
type Data = Record<string, any>
function harness(t: any) {
  const dir = mkdtempSync(join(tmpdir(), 'commonshelf-'))
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }))
  const repo = localRepo(dir)
  async function session(user: string) {
    const login = await handle(
      new Request('https://sample.test/api/demo', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ user }),
      }),
      repo,
    )
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie')!.split(';')[0]
    async function call(
      path: string,
      payload?: Data | string,
      status = 200,
      more: Record<string, string> = {},
    ) {
      const binary = typeof payload === 'string'
      const res = await handle(
        new Request('https://sample.test/api/' + path, {
          method: payload != null ? 'POST' : 'GET',
          headers: {
            ...authHeaders,
            cookie,
            ...(binary ? { 'content-type': 'text/plain', 'x-request-id': uid() } : {}),
            ...more,
          },
          body: binary ? payload : payload ? JSON.stringify({ requestId: uid(), ...payload }) : undefined,
        }),
        repo,
      )
      if (res.status !== status)
        assert.fail(path + ' expected ' + status + ' got ' + res.status + ' ' + (await res.text()))
      if (path.startsWith('file/') && res.ok) return res.text()
      return res.json()
    }
    return {
      call,
      cookie,
      state: () => call('state'),
      act: (b: Data, status?: number) => call('action', b, status),
    }
  }
  async function readers() {
    return Promise.all([session('fox'), session('moon'), session('owl')])
  }
  async function friends() {
    const [a, b, c] = await readers()
    const inv = await a.act(defaultInvite)
    const chat = (await b.act({ action: 'respond', id: inv.id, decision: 'accepted' })).id
    return { a, b, c, chat }
  }
  return { session, readers, friends, repo }
}
test('Fixed matching example, omitted dimensions and literary qualification', () => {
  const none = { author: [], intent: [], theme: [] }
  const a = { ...none, genre: ['Mystery', 'Fantasy'], book: ['one'] },
    b = { ...none, genre: ['Mystery'], book: ['one'] }
  assert.equal(measure(a, b).score, 47.5 / 65)
  const hidden = measure({ ...a, book: [] }, b)
  assert.equal(hidden.score, 0.5)
  assert.deepEqual(hidden.shared.book, [])
  assert.equal(
    measure({ ...a, genre: [], book: [], intent: ['chat'] }, { ...b, intent: ['chat'] }).qualified,
    false,
  )
})
test('Three different sessions, truthful genre-only overlap, hidden interest removed', async (t) => {
  const { readers, session } = harness(t),
    [a, b, c] = await readers()
  assert.equal(new Set([a.cookie, b.cookie, c.cookie]).size, 3)
  const j = await session('birch')
  const moon = (await j.state()).readers.find((x: Data) => x.id === 'moon')
  assert.match(moon.reason, /classic mysteries/i)
  assert(!JSON.stringify(moon).includes('Ackroyd'))
  const before = (await a.state()).readers
  assert.equal(before[0].alias, 'PaperMoon')
  assert(!JSON.stringify(before).includes('score'))
  assert(before.some((x: Data) => x.id === 'birch'))
  await j.act({ action: 'tag', kind: 'genre', label: 'Classic mysteries', visible: false })
  assert(!(await a.state()).readers.some((x: Data) => x.id === 'birch'))
  const mine = await b.state()
  assert(!JSON.stringify(mine).includes('A private margin note.'))
  const entry = mine.shelf[0]
  await b.act({ ...entry, action: 'shelve', visible: false })
  const m = (await a.state()).readers.find((x: Data) => x.id === 'moon')
  assert(!JSON.stringify(m).includes('Ackroyd'))
  await a.act(defaultInvite, 403)
})
test('Opposing invites and parallel acceptance yield exactly one chat. Pending requests reject texting, upload and subscription', async (t) => {
  const { readers, repo } = harness(t)
  const [a, b, c] = await readers()
  await a.act({ ...defaultInvite, body: 'extra' }, 400)
  const [i, j] = await Promise.all([a.act(defaultInvite), b.act({ ...defaultInvite, target: 'fox' })])
  assert.equal(i.id, j.id)
  const inv = (await repo.read()).db.invites.find((r) => r.id === i.id)!
  const sender = inv.from === 'fox' ? a : b,
    receiver = sender === a ? b : a
  const accept = { action: 'respond', id: i.id, decision: 'accepted' }
  await sender.act(accept, 403)
  await c.act(accept, 403)
  await sender.act({ action: 'send', chat: i.id, body: 'x' }, 403)
  await sender.call('upload/' + i.id, 'test', 403)
  await sender.call('subscribe/' + i.id, undefined, 403)
  const [one, two] = await Promise.all([receiver.act(accept), receiver.act(accept)])
  assert.equal(one.id, two.id)
  assert.equal((await repo.read()).db.conversations.length, 1)
  assert(!(await a.state()).readers.some((x: Data) => x.id === 'moon'))
})
for (const decision of ['declined', 'withdrawn', 'ignored', 'expired']) {
  test('Stale request cannot be accepted · ' + decision, async (t) => {
    const { readers, repo } = harness(t),
      [a, b] = await readers(),
      { id } = await a.act(defaultInvite)
    if (decision === 'expired')
      await transaction(repo, (d) => {
        get(d, 'invites', id)!.expires = Date.now() - day
      })
    else await (decision === 'withdrawn' ? a : b).act({ action: 'respond', id, decision })
    await b.act({ action: 'respond', decision: 'accepted', id }, 409)
    if (decision === 'declined' || decision === 'ignored') {
      await a.act(defaultInvite, 403)
      await b.act({ ...defaultInvite, target: 'fox' })
    }
  })
}
test('Third reader and moderator cannot read messages, use copied downloads or see fields. Revocation, replies and spoilers work', async (t) => {
  const { friends, session } = harness(t),
    { a, b, c, chat } = await friends(),
    mod = await session('quill')
  const body = 'an imaginary conclusion'
  const message = { action: 'send', requestId: uid(), body, spoiler: true, chat }
  const x = await a.act(message)
  assert.equal(x.id, (await a.act(message)).id)
  assert.equal((await b.state()).chats[0].preview, 'Spoiler hidden')
  await b.act({ action: 'send', body: 'A response', reply: x.id, chat })
  await b.act({ action: 'react', chat, id: x.id, emoji: '★' })
  const f = await a.call('upload/' + chat, 'reading list')
  const share = { action: 'share', field: 'First name', value: 'June', chat }
  await a.act(share)
  assert.equal((await b.call('chat/' + chat)).grants[0].value, 'June')
  assert.equal(await b.call('file/' + f.id), 'reading list')
  for (const outsider of [c, mod]) {
    await outsider.call('chat/' + chat, undefined, 403)
    await outsider.call('file/' + f.id, undefined, 403)
    await outsider.call('subscribe/' + chat, undefined, 403)
    await outsider.act({ ...message, requestId: uid() }, 403)
    await outsider.act(share, 403)
    assert(!JSON.stringify(await outsider.state()).includes('June'))
  }
  await a.act({ ...share, value: null })
  const current = await b.call('chat/' + chat)
  assert.equal(current.grants.length, 0)
  assert.equal(current.messages.length, 3)
  assert.equal(current.person.alias, 'InkFox')
  assert.equal(current.messages[0].reactions.length, 1)
  assert(!current.messages[2].file.key)
  await a.act({ action: 'removeResource', chat, id: current.messages[2].id })
  await b.call('file/' + f.id, undefined, 403)
})
test('Both open sessions lose updates, grants, writes and downloads after a block. Unblock does not restore them', async (t) => {
  const { friends } = harness(t),
    { a, b, chat } = await friends()
  const f = await b.call('upload/' + chat, 'private')
  await b.act({ action: 'share', chat, field: 'Introduction', value: 'Only InkFox sees this' })
  await Promise.all([a.call('subscribe/' + chat), b.call('subscribe/' + chat)])
  await a.act({ action: 'block', target: 'moon' })
  for (const reader of [a, b]) {
    await reader.call('chat/' + chat, undefined, 403)
    await reader.call('subscribe/' + chat, undefined, 403)
    await reader.call('upload/' + chat, 'x', 403)
    await reader.call('file/' + f.id, undefined, 403)
    await reader.act({ action: 'send', chat, body: 'text' }, 403)
  }
  await a.act({ action: 'unblock', target: 'moon' })
  const old = await a.call('chat/' + chat)
  assert(old.ended)
  assert(!old.grants.length)
  await b.call('file/' + f.id, undefined, 403)
  await b.act({ action: 'send', chat, body: 'text' }, 403)
})
test('Closing a chat leaves history readable and requires fresh consent for a new conversation', async (t) => {
  const { friends } = harness(t),
    { a, b, chat } = await friends()
  await a.act({ action: 'send', chat, body: 'sample' })
  await b.act({ action: 'end', chat })
  assert.equal((await b.call('chat/' + chat)).messages.length, 1)
  await b.act({ action: 'send', chat, body: 'again' }, 403)
  const inv = await a.act(defaultInvite),
    next = await b.act({ action: 'respond', id: inv.id, decision: 'accepted' })
  assert.notEqual(next.id, chat)
})
test('Guest and non-member cannot read private pitch. Comments, interest, follows and questions never create chat access', async (t) => {
  const { session } = harness(t)
  const visitor = await session('guest'),
    a = await session('fox'),
    writer = await session('moss'),
    owner = await session('quill'),
    member = await session('cat')
  for (const who of [a, visitor]) {
    const state = JSON.stringify(await who.state())
    assert(!/Translation Room|Hooghly|bilingual readers|Private manuscript|atelier/i.test(state))
  }
  await visitor.act(defaultInvite, 401)
  await visitor.act({ action: 'post', pitch: 'bengal', body: 'x' }, 401)
  assert(JSON.stringify(await member.state()).includes('Hooghly'))
  await a.act({ action: 'post', pitch: 'hidden', body: 'x' }, 403)
  await a.act({ action: 'interest', id: 'hidden', on: true }, 403)
  await a.act({ action: 'post', pitch: 'bengal', body: 'What length?' })
  await a.act({ action: 'interest', id: 'bengal', on: true })
  assert.equal((await member.state()).pitches.find((p: Data) => p.id === 'bengal').interested.length, 0)
  assert.equal((await owner.state()).pitches.find((p: Data) => p.id === 'bengal').interested.length, 1)
  await owner.act({ action: 'invite', target: 'fox', context: 'pitch:bengal', purpose: purposes[5] })
  await a.act({ action: 'follow', id: 'moss', on: true })
  await a.act({ action: 'invite', target: 'moss', purpose: purposes[0], context: 'author:moss' }, 403)
  await a.act({ action: 'join', id: 'magic' })
  const q = await a.act({ action: 'post', qa: 'map', body: 'Is there a map?' })
  await member.act({ action: 'answer', id: q.id, body: 'yes' }, 403)
  await writer.act({ action: 'answer', id: q.id, body: 'yes' })
  await writer.act({ action: 'qa', id: 'map', open: false })
  await a.act({ action: 'post', qa: 'map', body: 'test' }, 403)
  assert.equal((await a.state()).chats.length, 0)
})
test('Private approval, voting, report evidence, moderation and private author verification', async (t) => {
  const { session, repo } = harness(t),
    a = await session('fox'),
    mod = await session('quill'),
    b = await session('moon')
  await a.act({ action: 'join', id: 'atelier' })
  assert(!JSON.stringify(await a.state()).includes('Hooghly'))
  await mod.act({ action: 'membership', id: 'atelier', target: 'fox', role: 'member' })
  assert(JSON.stringify(await a.state()).includes('Hooghly'))
  const post = await a.act({ action: 'post', circle: 'mystery', body: 'Test post', options: 'One|Two' })
  await b.act({ action: 'vote', id: post.id, choice: 1 })
  await b.act({ action: 'report', type: 'post', id: post.id, reason: 'Review this post' })
  const report = (await mod.state()).reports[0]
  assert.equal(report.evidence, 'Test post')
  await b.act({ action: 'review', id: report.id, decision: 'remove post' }, 403)
  await mod.act({ action: 'review', id: report.id, decision: 'remove post' })
  await a.act({
    action: 'author',
    pen: 'Novel Pen',
    books: 'Two maps',
    bio: 'Test author',
    evidence: 'private proof',
  })
  assert(!JSON.stringify(await b.state()).includes('private proof'))
  const v = (await mod.state()).verification[0]
  await a.act({ action: 'verify', id: v.id, approve: true }, 403)
  await mod.act({ action: 'verify', id: v.id, approve: true })
  assert((await b.state()).authors.find((a: Data) => a.id === 'fox').verified)
  assert((await repo.read()).db.decisions.length >= 3)
})
test('Material sniffing, metadata removal, limits, chunk reassembly, disallowed links', async (t) => {
  const { friends } = harness(t),
    { a, b, chat } = await friends()
  await a.call('upload/' + chat, 'bad', 415, { 'content-type': 'application/pdf' })
  assert.throws(() => inspect(new Uint8Array(maxBytes + 1), 'text/plain'))
  const buf = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  )
  const exif = Buffer.from('000000036558496647505300000000', 'hex')
  const clean = inspect(Buffer.concat([buf.subarray(0, 33), exif, buf.subarray(33)]), 'image/png')
  assert.deepEqual(Buffer.from(clean.bytes), buf)
  const nonce = uid()
  await a.call('upload/' + chat, 'chapter ', 200, { 'x-part': '0', 'x-parts': '2', 'x-request-id': nonce })
  const f = await a.call('upload/' + chat, 'eight', 200, {
    'x-part': '1',
    'x-parts': '2',
    'x-request-id': nonce,
  })
  assert.equal(await b.call('file/' + f.id), 'chapter eight')
  await b.act({ action: 'send', kind: 'Link', chat, link: 'javascript:alert(1)' }, 400)
})
test('Private shelf setup, manual work grouping, fixture ISBN and language-only exclusion', async (t) => {
  const { session } = harness(t),
    a = await session('new'),
    b = await session('fox')
  const me = (await a.state()).me
  const entry = {
    action: 'shelve',
    status: 'Finished',
    work: { title: 'Dune', author: 'Frank Herbert' },
    visible: false,
  }
  await a.act(entry)
  const ready = { action: 'profile', ...me, discover: true, languages: ['English'], intent: [intents[0]] }
  await a.act(ready, 400)
  await a.act({ ...entry, visible: true })
  await a.act(ready)
  assert.equal((await a.state()).shelf.length, 1)
  assert((await b.state()).readers.some((x: Data) => x.id === me.id))
  assert.equal((await local.search('9780441172719'))[0].id, 'dune')
  await a.act(entry)
  assert(!(await b.state()).readers.some((x: Data) => x.id === me.id))
})
test('PostgreSQL migration, snapshot CAS, FK and unique checks, row-level Realtime authorization', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(
      "create role authenticated; create role service_role; create role anon; create schema auth; create function auth.uid() returns text language sql as $$ select current_setting('test.reader',true) $$;",
    )
    await pg.exec(readFileSync('supabase/migrations/001_core.sql', 'utf8'))
    const d = seed()
    const commit = async (n: number, changes: Data) =>
      (await pg.query<any>('select public.cs_commit($1,$2) as ok', [n, JSON.stringify(changes)])).rows[0].ok
    assert.equal(await commit(0, diff(empty(), d)), true)
    assert.equal(await commit(0, {}), false)
    let old = structuredClone(d)
    const inv = mutate(d, 'fox', defaultInvite)!
    const c = mutate(d, 'moon', { action: 'respond', id: inv.id, decision: 'accepted' })!
    mutate(d, 'fox', { action: 'send', chat: c.id, body: 'test' })
    assert(await commit(1, diff(old, d)))
    const snap = (await pg.query<any>('select public.cs_snapshot() as state')).rows[0].state
    assert.equal(snap.db.conversations[0].id, c.id)
    await assert.rejects(pg.exec('set role authenticated; select public.cs_snapshot()'))
    await pg.exec("reset role;set role authenticated; set test.reader='fox'")
    assert.equal((await pg.query('select * from public.cs_signals')).rows.length, 1)
    await pg.exec("set test.reader='owl'")
    assert.equal((await pg.query('select * from public.cs_signals')).rows.length, 0)
    await pg.exec('reset role')
    const dup = { ...d.conversations[0], id: uid() }
    await assert.rejects(commit(2, { conversations: { deleted: [], upserts: [dup] } }))
    await assert.rejects(
      commit(2, { messages: { deleted: [], upserts: [{ id: uid(), owner: 'owl', chat: c.id }] } }),
    )
    old = structuredClone(d)
    mutate(d, 'fox', { action: 'block', target: 'moon' })
    assert(await commit(2, diff(old, d)))
    await pg.exec("set role authenticated; set test.reader='fox'")
    assert.equal((await pg.query('select * from public.cs_signals')).rows.length, 0)
  } finally {
    await pg.close()
  }
})

test('Dune and The Left Hand of Darkness match on shared themes without implying a shared work', async (t) => {
  const { session } = harness(t)
  const result = (await (await session('owl')).state()).readers.find((r: Data) => r.id === 'cat')
  assert(result)
  assert(!result.options.some((o: Data) => o.book))
  assert(result.options.some((o: Data) => o.label === 'World-building'))
  assert.doesNotMatch(JSON.stringify(result), /The Left Hand of Darkness|Dune/)
})
test('Server limits repeated requests and blocks disabled purpose types', async (t) => {
  const { readers } = harness(t),
    [a, b] = await readers()
  const me = (await b.state()).me
  await b.act({ ...me, action: 'profile', accepts: [intents[1]] })
  await a.act(defaultInvite, 403)
  const invite = { ...defaultInvite, purpose: purposes[2] }
  for (let i = 0; i < 12; i++) {
    const { id } = await a.act(invite)
    await a.act({ action: 'respond', id, decision: 'withdrawn' })
  }
  await a.act(invite, 429)
})
test('Supabase-specific migration applies to service-shaped tables and prevents direct private bucket reads', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(`
 create role authenticated; create role service_role; create role anon;
 create schema auth; create schema storage; create schema realtime;
 create function auth.uid() returns text language sql as $$ select current_setting('test.reader',true) $$;
 create function realtime.topic() returns text language sql as $$ select current_setting('test.topic',true) $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
 create table storage.objects(id text primary key,bucket_id text);
 create table realtime.messages(id text primary key);
 alter table storage.objects enable row level security; alter table realtime.messages enable row level security;
 grant usage on schema storage, realtime to authenticated;
 grant select on storage.objects,realtime.messages to authenticated;
 create policy accidental_read on storage.objects for select to authenticated using (true);
 create publication supabase_realtime;
 `)
    await pg.exec(readFileSync('supabase/migrations/001_core.sql', 'utf8'))
    await pg.exec(readFileSync('supabase/migrations/002_storage.sql', 'utf8'))
    assert.equal(
      (await pg.query<any>("select public from storage.buckets where id='reading-materials'")).rows[0].public,
      false,
    )
    await pg.exec(
      "insert into storage.objects values ('x','reading-materials'), ('y','example'); set role authenticated",
    )
    assert.deepEqual((await pg.query('select id from storage.objects')).rows, [{ id: 'y' }])
  } finally {
    await pg.close()
  }
})
test('Hiding the invitation topic withdraws that pending context and stale links stop working', async (t) => {
  const { readers } = harness(t)
  const [a, b] = await readers()
  const { id } = await a.act(defaultInvite)
  const entry = (await b.state()).shelf[0]
  await b.act({ ...entry, action: 'shelve', visible: false })
  assert(!(await a.state()).invites.some((x: Data) => x.id === id))
  await b.act({ action: 'respond', id, decision: 'accepted' }, 409)
})

test('Software settings are validated, per reader and persistent. Old tabs cannot edit a different reader.', async (t) => {
  const { readers, session } = harness(t)
  const [a, b] = await readers()
  const before = (await b.state()).software
  const patch = {
    theme: 'Night',
    size: 'Large',
    motion: false,
    badges: false,
    previews: false,
    sendOnEnter: false,
  }
  await a.act({ action: 'software', patch })
  await a.act({ action: 'software', patch: { size: 'Extra large' } })
  assert.deepEqual((await (await session('fox')).state()).software, { ...patch, size: 'Extra large' })
  assert.deepEqual((await b.state()).software, before)
  assert.equal((await (await session('guest')).state()).software, undefined)
  await b.call('action', { action: 'software', patch }, 409, { 'x-commonshelf-reader': 'fox' })
  for (const bad of [{ theme: 'Dark' }, { size: 0 }, { role: 'moderator' }, { previews: 'true' }, null, []])
    await a.act({ action: 'software', patch: bad }, 400)
  assert.deepEqual((await b.state()).software, before)
})
test('Hiding reader information filters suggestions and requests while retaining the editable original', async (t) => {
  const { readers } = harness(t)
  const [a, b] = await readers()
  const bio = 'Loves the sound of turning pages.'
  const owner = (await a.state()).me
  await a.act({
    ...owner,
    action: 'profile',
    bio,
    languages: ['Bengali'],
    showBio: false,
    showLanguages: false,
  })
  const mine = await a.state()
  assert.equal(mine.me.bio, bio)
  assert.deepEqual(mine.me.languages, ['Bengali'])
  const card = (await b.state()).readers.find((r: Data) => r.id === owner.id)
  assert.equal(card.bio, '')
  assert.deepEqual(card.languages, [])
  assert.equal(card.showBio, undefined)
  await a.act(defaultInvite)
  const invite = (await b.state()).invites.find((i: Data) => i.from === owner.id)
  assert.equal(invite.person.bio, '')
  assert(!JSON.stringify(await b.state()).includes(bio))
  await a.act({ ...mine.me, action: 'profile', showBio: true })
  assert.equal((await b.state()).invites.find((i: Data) => i.from === owner.id).person.bio, bio)
})
test('Disabling previews removes message text from inbox responses without hiding the actual thread', async (t) => {
  const { a, b, chat } = await harness(t).friends()
  const body = 'Read a short chapter before bed'
  await a.act({ action: 'send', body, chat })
  await b.act({ action: 'software', patch: { previews: false } })
  const state = await b.state()
  assert.equal(state.chats.find((x: Data) => x.id === chat).preview, 'Preview hidden')
  assert(!JSON.stringify(state).includes(body))
  assert.equal((await b.call('chat/' + chat)).messages.at(-1).body, body)
  assert.equal((await a.state()).chats.find((x: Data) => x.id === chat).preview, body)
})
test('SQLite sign-in is fictional, single-use and disabled outside local development', async (t) => {
  const { repo, session } = harness(t)
  const guest = await session('guest')
  const email = 'maple@example.test'
  await guest.call('local-code', { email: 'reader@example.com' }, 400)
  const code = await guest.call('local-code', { email })
  assert.match(code.testCode, /^\d{6}$/)
  await guest.call('local-code', { email, challenge: code.challenge, code: '000000' }, 400)
  const request = (obj: Data) =>
    new Request('https://sample.test/api/local-code', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(obj),
    })
  const login = async (c: Data) => {
    const r = await handle(request({ email, challenge: c.challenge, code: c.testCode }), repo)
    assert.equal(r.status, 200)
    const cookie = r.headers.get('set-cookie')!.split(';')[0]
    return { cookie, state: await guest.call('state', undefined, 200, { cookie }) }
  }
  const first = await login(code)
  assert(first.state.testAccount)
  assert(!JSON.stringify(first.state).includes('testAddress'))
  assert(!first.state.personas.some((p: Data) => p.id === first.state.me.id))
  await guest.call('local-code', { email, challenge: code.challenge, code: code.testCode }, 400)
  await guest.call('demo', { user: 'guest' }, 200, { cookie: first.cookie })
  assert.equal((await guest.call('state', undefined, 200, { cookie: first.cookie })).me, null)
  const again = await login(await guest.call('local-code', { email: email.toUpperCase() }))
  assert.equal(again.state.me.id, first.state.me.id)
  for (const demo of [true, false]) {
    const result = await handle(request({ email }), { ...repo, demo, localTests: false })
    assert.equal(result.status, 401)
    assert(!('testCode' in (await result.json())))
  }
})
test('Supabase adapter path uses the verified subject, isolates settings and never offers demo switching', async (t) => {
  const { repo } = harness(t)
  const signed = {
    ...repo,
    demo: false,
    localTests: false,
    authenticate: async (t: string) => (t === 'good' ? 'test-verified-id' : null),
  }
  function call(path: string, token: string, body?: Data) {
    return handle(
      new Request('https://sample.test/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers: { ...authHeaders, authorization: 'Bearer ' + token },
        body: body ? JSON.stringify({ requestId: uid(), ...body }) : undefined,
      }),
      signed,
    )
  }
  assert.equal((await call('state', 'bad')).status, 401)
  const first = await (await call('state', 'good')).json()
  assert.equal(first.provider, 'supabase')
  assert.equal(first.me.id, 'test-verified-id')
  assert.deepEqual(first.personas, [])
  assert.equal((await call('demo', 'good', { user: 'fox' })).status, 404)
  assert.equal((await call('action', 'good', { action: 'software', patch: { theme: 'System' } })).status, 200)
  assert.equal((await (await call('state', 'good')).json()).software.theme, 'System')
})
