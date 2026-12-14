import { intents, names, purposeIntent, purposes } from '../lib/books'
import { measure } from '../lib/matching'
import { defaults } from '../lib/preferences'
import {
  type DB,
  type Row,
  active,
  blocked,
  canSeeCircle,
  canSeePitch,
  get,
  inPair,
  live,
  manager,
  member,
  other,
  pair,
  pending,
  pref,
  staff,
  taste,
} from './model'
export class Fault extends Error {
  constructor(
    message: string,
    public status = 403,
  ) {
    super(message)
  }
}
export function check(v: any, msg = 'You don’t have access to this item.', status = 403): asserts v {
  if (!v) throw new Fault(msg, status)
}
export const safe = (d: DB, id: string) => {
  const p = get(d, 'profiles', id)
  return { id, alias: p?.alias || 'Former reader', avatar: p?.avatar ?? 0 }
}
export function topics(d: DB, u: string, v: string) {
  const { shared, score, qualified } = measure(taste(d, u), taste(d, v))
  const options: { key: string; label: string; book?: Row }[] = []
  for (const id of shared.book) {
    const book = get(d, 'books', id)!
    options.push({ key: 'book:' + id, label: book.title, book })
  }
  for (const kind of ['genre', 'theme', 'author'] as const)
    for (const key of shared[kind]) {
      options.push({
        key: kind + ':' + key,
        label: d.interests.find((x) => x.owner === u && x.visible && x.kind === kind && x.key === key)!.label,
      })
    }
  return { options, shared, score, qualified }
}
export const choices = (p: Row) => purposes.filter((_, i) => p.accepts.includes(intents[purposeIntent[i]]))
export function canRequest(d: DB, u: string, v: string) {
  const key = pair(u, v)
  return (
    u !== v &&
    live(d, u) &&
    live(d, v) &&
    !blocked(d, u, v) &&
    !!get(d, 'profiles', v)?.accepts.length &&
    !d.conversations.some((c) => c.pair === key && !c.ended) &&
    !d.invites.some(
      (i) => i.pair === key && (pending(i) || (i.from === u && ['declined', 'ignored'].includes(i.status))),
    )
  )
}
export function discover(d: DB, u: string) {
  const out: Row[] = []
  if (!get(d, 'profiles', u)?.discover) return out
  for (const p of d.profiles) {
    if (!p.discover || !canRequest(d, u, p.id) || pref(d, u, 'pass', p.id) || pref(d, u, 'mute', p.id))
      continue
    const { options, shared, score, qualified } = topics(d, u, p.id)
    if (!qualified) continue
    const tags = options
      .filter((x) => !x.book)
      .slice(0, 2)
      .map((x) => (x.key.startsWith('author:') ? x.label : x.label.toLowerCase()))
    const reason = tags.length
      ? 'You both picked ' + names(tags) + '.'
      : 'You both picked ' + options[0].label + '.'
    const intent = [...new Set([...shared.intent, ...p.intent])].filter((i) => p.accepts.includes(i))
    out.push({
      ...safe(d, p.id),
      reason,
      options,
      intent,
      languages: p.showLanguages === false ? [] : p.languages,
      spoilers: p.spoilers,
      bio: p.showBio === false ? '' : p.bio,
      goals: choices(p),
      saved: pref(d, u, 'save', p.id),
      score,
    })
  }
  const salt = Math.floor(Date.now() / 86400000)
  const tie = (id: string) => [...id].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, salt)
  return out.sort((a, b) => b.score - a.score || tie(a.id) - tie(b.id)).map(({ score, ...p }) => p)
}
export function chatFor(d: DB, u: string, id: string, write = false) {
  const c = get(d, 'conversations', id)
  check(
    c &&
      inPair(c, u) &&
      !blocked(d, c.from, c.to) &&
      d.participants.some((r) => r.chat === id && r.user === u) &&
      live(d, u) &&
      live(d, other(c, u)),
  )
  check(!write || active(d, c, u), 'This conversation is closed.')
  return c
}
export function thread(d: DB, u: string, id: string) {
  const c = chatFor(d, u, id),
    v = other(c, u)
  const messages = d.messages
    .filter((m) => m.chat === id)
    .sort((a, b) => a.at - b.at)
    .map((m) => {
      const f = d.attachments.find((f) => f.message === m.id)
      return {
        ...m,
        file: f && !c.ended ? { id: f.id, mime: f.mime, size: f.size, name: f.name } : null,
        reactions: d.reactions.filter((r) => r.message === m.id),
      }
    })
  const grants = active(d, c, u)
    ? d.grants.filter(
        (r) =>
          r.chat === id && ((r.owner === u && r.recipient === v) || (r.owner === v && r.recipient === u)),
      )
    : []
  return {
    ...c,
    person: safe(d, v),
    messages,
    grants,
    progress: d.participants.filter((x) => x.chat === id),
    muted: pref(d, u, 'mute', v),
  }
}
export function publicPost(d: DB, p: Row, u: string): Row {
  const { owner, id, options } = p
  const votes = d.votes.filter((x) => x.post === id)
  return {
    ...p,
    person: safe(d, owner),
    counts: (options || []).map((_: string, i: number) => votes.filter((v) => v.choice === i).length),
    votes: votes.length,
    myVote: votes.find((v) => v.owner === u)?.choice,
  }
}
export const visiblePost = (d: DB, p: Row, u: string) =>
  !blocked(d, p.owner, u) &&
  !pref(d, u, 'mute', p.owner) &&
  (p.circle
    ? canSeeCircle(d, p.circle, u)
    : p.pitch && d.pitches.some((x) => x.id === p.pitch && canSeePitch(d, x, u)))
export function view(d: DB, u: string) {
  const me = get(d, 'profiles', u)
  const mod = staff(d, u)
  const software = { ...defaults, ...get(d, 'accounts', u)?.software }
  const contact = (v: string) => (u && canRequest(d, u, v) ? choices(get(d, 'profiles', v)!) : [])
  const visible = d.posts
    .filter((x) => visiblePost(d, x, u))
    .map((x) => publicPost(d, x, u))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.at - a.at)
  const circles = d.circles
    .filter((c) => canSeeCircle(d, c.id, u) && !blocked(d, u, c.owner))
    .map((c) => {
      const people = d.memberships.filter((x) => x.circle === c.id && !blocked(d, u, x.user))
      const mine = member(d, c.id, u),
        manage = manager(d, c.id, u)
      const roster = mine
        ? people
            .filter((x) => manage || x.role !== 'pending')
            .map((x) => ({ ...safe(d, x.user), role: x.role, goals: contact(x.user) }))
        : []
      return {
        ...c,
        manage,
        role: mine?.role,
        count: people.filter((x) => x.role !== 'pending').length,
        roster,
        posts: visible.filter((p) => p.circle === c.id && !p.qa),
        sessions: d.sessions_qa
          .filter((x) => x.circle === c.id && !blocked(d, u, x.owner))
          .map((x) => ({
            ...x,
            pen: get(d, 'authors', x.owner)?.pen,
            questions: visible.filter((p) => p.qa === x.id).sort((a, b) => b.votes - a.votes),
          })),
      }
    })
    .sort((a, b) => Number(!!b.role) - Number(!!a.role))
  const pitches = d.pitches
    .filter((x) => canSeePitch(d, x, u) && !pref(d, u, 'mute', x.owner))
    .map((x) => ({
      ...x,
      person: safe(d, x.owner),
      saved: pref(d, u, 'pitch', x.id),
      comments: visible.filter((p) => p.pitch === x.id),
      interested: d.interested
        .filter((i) => i.pitch === x.id && (x.owner === u || i.user === u) && !blocked(d, u, i.user))
        .map((i) => ({ ...safe(d, i.user), goals: x.owner === u ? contact(i.user) : [] })),
    }))
  const authors = d.authors
    .filter((a) => live(d, a.id) && !blocked(d, u, a.id) && !pref(d, u, 'mute', a.id))
    .map((a) => ({
      ...a,
      avatar: safe(d, a.id).avatar,
      goals: contact(a.id),
      following: d.follows.some((f) => f.author === a.id && f.owner === u),
    }))
  const base = { circles, pitches, authors }
  if (!me) return { ...base, me: null }
  const invites = d.invites
    .filter((x) => inPair(x, u) && pending(x) && !blocked(d, x.from, x.to) && live(d, other(x, u)))
    .map((i) => {
      const id = other(i, u),
        p = get(d, 'profiles', id)!
      return {
        ...i,
        person: { ...safe(d, id), bio: p.showBio === false ? '' : p.bio, intent: p.intent },
        shared: topics(d, u, id).options,
      }
    })
  const chats = d.conversations
    .filter((c) => inPair(c, u) && !blocked(d, c.from, c.to) && live(d, other(c, u)))
    .map((c) => {
      const last = d.messages
        .filter((m) => m.chat === c.id)
        .sort((a, b) => a.at - b.at)
        .at(-1)
      return {
        id: c.id,
        person: safe(d, other(c, u)),
        topic: c.topic,
        ended: c.ended,
        at: last?.at || c.at,
        preview: !software.previews
          ? 'Preview hidden'
          : pref(d, u, 'mute', other(c, u))
            ? 'Muted'
            : last?.spoiler
              ? 'Spoiler hidden'
              : last?.file
                ? 'Reading material'
                : last?.body?.slice(0, 60) || 'Start with a question',
      }
    })
    .sort((a, b) => b.at - a.at)
  return {
    ...base,
    me: { ...me, mod },
    software,
    invites,
    chats,
    readers: discover(d, u),
    interests: d.interests.filter((x) => x.owner === u),
    shelf: d.shelf.filter((x) => x.owner === u).map((x) => ({ ...x, work: get(d, 'books', x.book) })),
    blocked: d.blocks.filter((x) => x.owner === u).map((x) => safe(d, x.target)),
    muted: d.preferences.filter((x) => x.owner === u && x.kind === 'mute').map((x) => safe(d, x.target)),
    requests: d.memberships.filter((x) => x.user === u && x.role === 'pending').length,
    reports: d.reports
      .filter((x) => !x.resolved && (mod || (x.circle && manager(d, x.circle, u))))
      .map((r) => ({ ...r, person: safe(d, r.target) })),
    verification: mod
      ? d.verification.filter((x) => !x.reviewed).map((x) => ({ ...x, pen: get(d, 'authors', x.owner)?.pen }))
      : [],
    submitted: d.verification.some((x) => x.owner === u && !x.reviewed),
  }
}
