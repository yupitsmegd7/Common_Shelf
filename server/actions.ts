import { fold, intents, purposeIntent, purposes, shelves } from '../lib/books'
import { validPrefs } from '../lib/preferences'
import { community } from './community'
import {
  type DB,
  type Row,
  add,
  blocked,
  canSeePitch,
  cut,
  day,
  get,
  inPair,
  live,
  member,
  other,
  pair,
  pending,
  pref,
  tag,
  uid,
} from './model'
import { canRequest, chatFor, check, topics } from './view'
export type Input = Record<string, any>
export const str = (v: unknown, max = 160, optional = false) => {
  check(
    typeof v === 'string' &&
      v.trim().length <= max &&
      (optional || v.trim().length > 0) &&
      !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007f]/.test(v),
    'Check the length and content of your entry.',
    400,
  )
  return v.trim()
}
export const opt = (v: unknown, max = 160) => str(v ?? '', max, true)
export const flag = (v: unknown) => {
  check(typeof v === 'boolean', 'Choose on or off.', 400)
  return v
}
export const one = (v: unknown, values: string[]) => {
  const s = str(v)
  check(values.includes(s), 'Choose one of the listed options.', 400)
  return s
}
export function many(v: any, allowed?: string[]) {
  check(Array.isArray(v) && v.length <= 25, 'Too many selections.', 400)
  return [...new Set(v.map((x: any) => (allowed ? one(x, allowed) : str(x, 60))))]
}
export function url(v: unknown) {
  const s = str(v, 500)
  let valid = false
  try {
    const a = new URL(s)
    valid = a.protocol === 'https:' && !a.username && !a.password
  } catch {}
  check(valid, 'Use a complete HTTPS link.', 400)
  return s
}
export const aliasName = (v: any) => {
  const s = str(v, 24)
  check(/^[\p{L}\d_ -]{2,24}$/u.test(s), 'Choose a 2–24 character alias.', 400)
  return s
}
export function bookEntry(d: DB, b: Input) {
  const title = str(b?.title, 160),
    author = str(b?.author, 100)
  const isbn = opt(b?.isbn, 17).replace(/[- ]/g, '')
  check(!isbn || /^(\d{9}[\dX]|\d{13})$/.test(isbn), 'Enter a 10 or 13 digit ISBN.', 400)
  const canonical = (v: string) => fold(v).replace(/[^\p{L}\d]/gu, '')
  const existing = isbn && d.editions.find((x) => x.isbn === isbn)
  let work = existing
    ? get(d, 'books', existing.book)
    : d.books.find(
        (x) => canonical(x.title) === canonical(title) && canonical(x.author) === canonical(author),
      )
  if (!work) work = add(d, 'books', { title, author })
  if (isbn && !d.editions.some((x) => x.isbn === isbn)) add(d, 'editions', { book: work.id, isbn })
  return work
}
export function finish(d: DB, c: Row) {
  c.ended = Date.now()
  cut(d, 'grants', (g) => g.chat === c.id)
}
export function stopPair(d: DB, u: string, v: string) {
  const key = pair(u, v)
  for (const x of d.invites) if (x.pair === key && pending(x)) x.status = 'cancelled'
  for (const c of d.conversations) if (c.pair === key && !c.ended) finish(d, c)
  cut(d, 'follows', (f) => pair(f.owner, f.author) === key)
}
function context(d: DB, u: string, v: string, ctx: string) {
  const [type, id] = ctx.split(':')
  if (['author', 'pitch', 'circle'].includes(type)) check(ctx === type + ':' + id)
  if (type === 'pitch') {
    const p = get(d, 'pitches', id)
    check(
      p &&
        p.status === 'published' &&
        p.owner === u &&
        canSeePitch(d, p, v) &&
        d.interested.some((x) => x.user === v && x.pitch === id),
    )
    return p.title
  }
  if (type === 'circle') {
    const c = get(d, 'circles', id)
    check(c && member(d, id, u) && member(d, id, v))
    return c.name
  }
  if (type === 'author') {
    const a = get(d, 'authors', v)
    check(id === v && a)
    return a.pen + ' · author conversation'
  }
  const t = topics(d, u, v).options.find((x) => x.key === ctx)
  check(
    t && get(d, 'profiles', u)?.discover && get(d, 'profiles', v)?.discover,
    'This shared interest is no longer available.',
  )
  return t.label
}
export function retireStaleInvites(d: DB) {
  for (const r of d.invites) {
    if (!pending(r)) continue
    const [kind, id] = r.context.split(':')
    const pitch = kind === 'pitch' ? get(d, 'pitches', id) : undefined
    const valid =
      kind === 'pitch'
        ? pitch &&
          pitch.status === 'published' &&
          canSeePitch(d, pitch, r.to) &&
          d.interested.some((x) => x.pitch === id && x.user === r.to)
        : kind === 'circle'
          ? member(d, id, r.from) && member(d, id, r.to)
          : kind === 'author'
            ? get(d, 'authors', id)
            : topics(d, r.from, r.to).options.some((x) => x.key === r.context)
    if (!valid) r.status = 'cancelled'
  }
}
export function rate(d: DB, u: string, action: string, n: number, period = 3600000) {
  check(
    d.receipts.filter((r) => r.owner === u && r.action === action && r.at > Date.now() - period).length < n,
    'Please wait before trying again.',
    429,
  )
}
export function mutate(d: DB, u: string, b: Input): Row | undefined {
  const now = Date.now(),
    cmd = b.action
  const p = get(d, 'profiles', u)
  check(p && live(d, u), 'Sign in to continue.', 401)
  const who = () => {
    const v = str(b.target)
    check(u !== v && live(d, v) && !blocked(d, u, v))
    return v
  }
  const room = () => chatFor(d, u, str(b.chat), true)
  switch (cmd) {
    case 'software': {
      check(validPrefs(b.patch), 'Choose a valid software setting.', 400)
      const account = get(d, 'accounts', u)!
      account.software = { ...account.software, ...b.patch }
      break
    }
    case 'profile': {
      const alias = aliasName(b.alias)
      check(
        !d.profiles.some((x) => x.id !== u && fold(x.alias) === fold(alias)),
        'That alias is in use.',
        409,
      )
      check(Number.isInteger(b.avatar) && b.avatar >= 0 && b.avatar <= 8)
      const fields = {
        alias,
        avatar: b.avatar,
        bio: opt(b.bio, 220),
        showBio: flag(b.showBio ?? p.showBio ?? true),
        showLanguages: flag(b.showLanguages ?? p.showLanguages ?? true),
        intent: many(b.intent, intents),
        accepts: many(b.accepts, intents),
        languages: many(b.languages),
        spoilers: one(b.spoilers, ['Spoiler-free', 'Ask first', 'Spoilers welcome']),
        discover: flag(b.discover),
      }
      if (fields.discover)
        check(
          d.shelf.some((x) => x.owner === u && x.visible) ||
            d.interests.some((x) => x.owner === u && x.kind === 'genre' && x.visible),
          'Select a book or genre for matching first.',
          400,
        )
      Object.assign(p, fields, { ready: true })
      for (const i of d.invites)
        if (
          i.to === u &&
          pending(i) &&
          !fields.accepts.includes(intents[purposeIntent[purposes.indexOf(i.purpose)]])
        )
          i.status = 'cancelled'
      break
    }
    case 'tag': {
      const kind = one(b.kind, ['genre', 'author', 'theme']),
        label = str(b.label, 64)
      check(!/https?:|@|www\.|\d{7}/i.test(label), 'Use a literary interest without contact details.', 400)
      const t = d.interests.find((x) => x.owner === u && x.kind === kind && x.key === fold(label))
      if (t) t.visible = flag(b.visible)
      else tag(d, u, kind, label, flag(b.visible))
      break
    }
    case 'shelve': {
      const w = bookEntry(d, b.work)
      const item = d.shelf.find((x) => x.owner === u && x.book === w.id)
      const fields = {
        owner: u,
        book: w.id,
        status: one(b.status, shelves),
        visible: flag(b.visible),
        note: opt(b.note, 1500),
      }
      if (item) Object.assign(item, fields)
      else add(d, 'shelf', fields)
      break
    }
    case 'removeItem': {
      cut(
        d,
        one(b.kind, ['shelf', 'interests']) as 'shelf' | 'interests',
        (x) => x.owner === u && x.id === b.id,
      )
      break
    }
    case 'preference': {
      const kind = one(b.kind, ['save', 'pass', 'mute', 'pitch'])
      const target = str(b.target)
      if (kind === 'pitch') {
        const x = get(d, 'pitches', target)
        check(x && canSeePitch(d, x, u))
      } else if (b.on) who()
      cut(d, 'preferences', (x) => x.owner === u && x.kind === kind && x.target === target)
      if (flag(b.on)) add(d, 'preferences', { owner: u, kind, target })
      break
    }
    case 'clearPass':
      cut(d, 'preferences', (x) => x.owner === u && x.kind === 'pass')
      break
    case 'block': {
      const v = who()
      add(d, 'blocks', { owner: u, target: v, pair: pair(u, v) })
      stopPair(d, u, v)
      break
    }
    case 'unblock':
      cut(d, 'blocks', (x) => x.owner === u && x.target === b.target)
      break
    case 'invite': {
      check(
        Object.keys(b).every((k) => ['action', 'target', 'context', 'purpose', 'requestId'].includes(k)),
        'Requests only accept a topic and a preset purpose.',
        400,
      )
      const v = who(),
        key = pair(u, v)
      const existing = d.invites.find((i) => i.pair === key && pending(i))
      if (existing) return { id: existing.id, review: existing.to === u }
      check(canRequest(d, u, v), 'Requests are unavailable for this pair.')
      check(!pref(d, u, 'pass', v) || /^(circle|author|pitch):/.test(b.context))
      const purpose = one(b.purpose, purposes),
        ctx = str(b.context, 240)
      check(get(d, 'profiles', v)?.accepts.includes(intents[purposeIntent[purposes.indexOf(purpose)]]))
      const topic = context(d, u, v, ctx)
      check(!/https?:|www\.|@|\d{7}/i.test(topic), 'Choose a topic without contact details.', 400)
      rate(d, u, 'invite', 12)
      return {
        id: add(d, 'invites', {
          pair: key,
          from: u,
          to: v,
          context: ctx,
          topic,
          purpose,
          status: 'pending',
          at: now,
          expires: now + day * 7,
        }).id,
      }
    }
    case 'respond': {
      const i = get(d, 'invites', str(b.id))
      check(i && inPair(i, u) && !blocked(d, i.from, i.to) && live(d, other(i, u)))
      const decision = one(b.decision, ['accepted', 'declined', 'ignored', 'withdrawn'])
      check(decision === 'withdrawn' ? u === i.from : u === i.to)
      if (i.status === 'accepted' && decision === 'accepted') {
        const c = d.conversations.find((c) => c.invite === i.id)
        check(c && !c.ended)
        return { id: c.id }
      }
      check(pending(i), 'This request is no longer active.', 409)
      i.status = decision
      if (decision === 'accepted') {
        check(!d.conversations.some((c) => c.pair === i.pair && !c.ended))
        const c = add(d, 'conversations', {
          from: i.from,
          to: i.to,
          pair: i.pair,
          invite: i.id,
          topic: i.topic,
          purpose: i.purpose,
          at: now,
          ended: null,
          signal: uid(),
        })
        for (const user of [i.from, i.to])
          add(d, 'participants', { user, chat: c.id, chapter: null, scheme: 'Chapter' })
        return { id: c.id }
      }
      break
    }
    case 'end':
      finish(d, room())
      break
    case 'topic': {
      const c = room()
      c.topic = str(b.topic, 140)
      c.signal = uid()
      break
    }
    case 'chapter': {
      const c = room(),
        r = d.participants.find((x) => x.chat === c.id && x.user === u)!
      check(
        b.value === null || (Number.isInteger(b.value) && b.value > 0 && b.value <= 100000),
        'Choose a valid chapter or page.',
        400,
      )
      r.scheme = one(b.scheme, ['Chapter', 'Page', 'Part'])
      r.chapter = b.value
      c.signal = uid()
      break
    }
    case 'share': {
      const c = room(),
        field = one(b.field, ['First name', 'Introduction', 'Contact link'])
      cut(d, 'grants', (r) => r.chat === c.id && r.owner === u && r.field === field)
      if (b.value !== null)
        add(d, 'grants', {
          chat: c.id,
          owner: u,
          recipient: other(c, u),
          field,
          value: field === 'Contact link' ? url(b.value) : str(b.value, field === 'First name' ? 64 : 400),
        })
      c.signal = uid()
      break
    }
    case 'send': {
      const c = room()
      rate(d, u, 'send', 40, 60000)
      const reply = opt(b.reply)
      if (reply) check(d.messages.some((m) => m.chat === c.id && m.id === reply))
      const kind = one(b.kind || 'Text', ['Text', 'Book', 'Reading list', 'Recommendation', 'Note', 'Link'])
      const link = kind === 'Link' ? url(b.link) : ''
      const work = kind === 'Book' ? { title: str(b.work?.title), author: str(b.work?.author, 100) } : null
      const body = kind === 'Book' || link ? opt(b.body, 400) : str(b.body, 4000)
      const m = add(d, 'messages', {
        chat: c.id,
        owner: u,
        body,
        kind,
        work,
        link,
        reply,
        at: now,
        spoiler: flag(b.spoiler ?? false),
      })
      c.signal = uid()
      return { id: m.id }
    }
    case 'react': {
      const c = room(),
        emoji = one(b.emoji, ['♡', '★', '👏', '💡'])
      check(d.messages.some((x) => x.chat === c.id && x.id === b.id))
      const prev = d.reactions.find((x) => x.message === b.id && x.owner === u)
      cut(d, 'reactions', (x) => x === prev)
      if (prev?.emoji !== emoji) add(d, 'reactions', { message: b.id, owner: u, emoji })
      c.signal = uid()
      break
    }
    case 'removeResource': {
      const c = room(),
        m = get(d, 'messages', str(b.id))
      check(m && m.chat === c.id && m.owner === u && m.kind !== 'Text')
      cut(d, 'attachments', (x) => x.message === m.id)
      Object.assign(m, {
        kind: 'Text',
        body: 'Resource removed',
        file: false,
        work: null,
        link: '',
        spoiler: false,
      })
      c.signal = uid()
      break
    }
    default:
      return community(d, u, b)
  }
}
