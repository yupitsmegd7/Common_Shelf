import { catalogue, fold, intents } from '../lib/books'
import type { Taste } from '../lib/matching'
export const tables = [
  'accounts',
  'profiles',
  'books',
  'editions',
  'shelf',
  'interests',
  'blocks',
  'preferences',
  'circles',
  'memberships',
  'pitches',
  'interested',
  'authors',
  'verification',
  'follows',
  'sessions_qa',
  'posts',
  'votes',
  'invites',
  'conversations',
  'participants',
  'messages',
  'reactions',
  'attachments',
  'grants',
  'reports',
  'decisions',
  'receipts',
  'sessions',
  'staging',
] as const
export type Table = (typeof tables)[number]
export type Row = { id: string; [key: string]: any }
export type DB = Record<Table, Row[]>
export interface Snapshot {
  revision: number
  db: DB
}
export type Repository = {
  demo: boolean
  localTests?: boolean
  siteSubject?: string
  read: () => Promise<Snapshot>
  commit: (old: Snapshot, db: DB) => Promise<boolean>
  put: (key: string, bytes: Uint8Array, mime: string) => Promise<void>
  get: (key: string) => Promise<ArrayBuffer | null>
  remove: (key: string) => Promise<void>
  authenticate?: (token: string) => Promise<string | null>
  deleteAuth?: (id: string) => Promise<void>
}
export const uid = () => crypto.randomUUID()
export const empty = () => Object.fromEntries(tables.map((t) => [t, []])) as unknown as DB
export function add(d: DB, t: Table, fields: Record<string, any>): Row {
  const r = { id: uid(), ...fields }
  d[t].push(r)
  return r
}
export const get = (d: DB, t: Table, id: string) => d[t].find((x) => x.id === id)
export function cut(d: DB, t: Table, fn: (r: Row) => boolean) {
  d[t] = d[t].filter((x) => !fn(x))
}
export function profile(d: DB, id: string, alias: string, avatar: number, role = 'reader') {
  add(d, 'accounts', { id, role, suspended: false })
  return add(d, 'profiles', {
    id,
    alias,
    avatar,
    bio: '',
    languages: [],
    intent: [],
    accepts: [...intents],
    spoilers: 'Spoiler-free',
    discover: false,
    ready: false,
  })
}
export function taste(d: DB, id: string): Taste {
  const p = get(d, 'profiles', id)
  const tags = d.interests.filter((x) => x.owner === id && x.visible)
  const values = (k: string) => tags.filter((x) => x.kind === k).map((x) => x.key)
  return {
    genre: values('genre'),
    theme: values('theme'),
    author: values('author'),
    book: d.shelf.filter((x) => x.owner === id && x.visible).map((x) => x.book),
    intent: (p?.intent || []).filter((name: string) => p?.accepts.includes(name)),
  }
}
export function tag(d: DB, owner: string, kind: string, label: string, visible: boolean) {
  return add(d, 'interests', { owner, kind, label, key: fold(label), visible })
}
export function addBooks(d: DB) {
  for (const b of catalogue) {
    add(d, 'books', b)
    if (b.isbn) add(d, 'editions', { book: b.id, isbn: b.isbn })
  }
}
export const pair = (x: string, y: string) => [x, y].sort().join('|')
export const live = (d: DB, id: string) => {
  const a = get(d, 'accounts', id)
  return !!a && !a.suspended && !a.deleted
}
export const blocked = (d: DB, u: string, v: string) => d.blocks.some((x) => x.pair === pair(u, v))
export const pref = (d: DB, owner: string, kind: string, target: string) =>
  d.preferences.some((x) => x.owner === owner && x.kind === kind && x.target === target)
export const member = (d: DB, circle: string, user: string) =>
  d.memberships.find((x) => x.circle === circle && x.user === user && x.role !== 'pending')
export const staff = (d: DB, u: string) => get(d, 'accounts', u)?.role === 'moderator'
export const manager = (d: DB, c: string, u: string) => ['owner', 'moderator'].includes(member(d, c, u)?.role)
export const canSeeCircle = (d: DB, c: string, u: string) => {
  const x = get(d, 'circles', c)
  return !!x && (!x.private || !!member(d, c, u))
}
export const canSeePitch = (d: DB, p: Row, u: string) =>
  p.owner === u ||
  (['published', 'closed'].includes(p.status) &&
    (!p.circle || (canSeeCircle(d, p.circle, u) && !!member(d, p.circle, u))) &&
    !blocked(d, p.owner, u))
export const day = 86400000
export const other = (r: Row, u: string) => (r.from === u ? r.to : r.from)
export const inPair = (r: Row, u: string) => [r.from, r.to].includes(u)
export const pending = (r: Row, now = Date.now()) => r.status === 'pending' && r.expires > now
export function active(d: DB, c: Row, u: string) {
  return (
    !c.ended &&
    inPair(c, u) &&
    !blocked(d, c.from, c.to) &&
    live(d, c.from) &&
    live(d, c.to) &&
    !!d.participants.find((x) => x.chat === c.id && x.user === u)
  )
}
