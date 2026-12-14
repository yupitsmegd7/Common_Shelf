import { kinds } from '../lib/books'
import { finish, flag, one, opt, rate, stopPair, str, url, type Input } from './actions'
import {
  add,
  blocked,
  canSeePitch,
  cut,
  get,
  inPair,
  live,
  manager,
  member,
  other,
  staff,
  type DB,
  type Row,
} from './model'
import { chatFor, check, visiblePost } from './view'
export function community(d: DB, u: string, b: Input): Row | undefined {
  const at = Date.now(),
    owner = u,
    id = opt(b.id)
  const manage = (circle: string) => {
    check(manager(d, circle, u))
  }
  const join = (circle: string) => {
    check(member(d, circle, u), 'Join the circle first.')
  }
  switch (b.action) {
    case 'circle': {
      const c = add(d, 'circles', {
        owner,
        name: str(b.name, 80),
        genre: str(b.genre, 60),
        author: opt(b.author, 80),
        goal: opt(b.goal, 100),
        description: str(b.description, 450),
        rules: str(b.rules, 500),
        current: opt(b.current),
        language: str(b.language, 50),
        private: flag(b.private),
        art: [0, 1, 2].includes(b.art) ? b.art : 0,
      })
      add(d, 'memberships', { circle: c.id, user: u, role: 'owner' })
      return { id: c.id }
    }
    case 'join': {
      const c = get(d, 'circles', id)
      check(c && !blocked(d, c.owner, u), 'Check your circle code.', 404)
      const mine = d.memberships.find((x) => x.user === u && x.circle === id)
      if (!mine) add(d, 'memberships', { user: u, circle: id, role: c.private ? 'pending' : 'member' })
      break
    }
    case 'membership': {
      const x = d.memberships.find((x) => x.user === b.target && x.circle === id)
      check(x && x.role !== 'owner')
      const role = one(b.role, ['remove', 'moderator', 'member'])
      if (x.user !== u || role !== 'remove') {
        manage(id)
        if (role === 'moderator' || x.role === 'moderator') check(member(d, id, u)?.role === 'owner')
      }
      if (role === 'remove') cut(d, 'memberships', (r) => r === x)
      else x.role = role
      add(d, 'decisions', { owner, target: x.user, circle: id, action: role, at })
      break
    }
    case 'pitch': {
      const p = get(d, 'pitches', id)
      if (id) check(p && p.owner === u)
      const circle = opt(b.circle)
      if (circle) join(circle)
      if (p && circle !== p.circle)
        check(
          !d.posts.some((x) => x.pitch === id) && !d.interested.some((x) => x.pitch === id),
          'A pitch with responses cannot change audiences.',
          409,
        )
      const entry = {
        owner,
        title: str(b.title, 100),
        hook: str(b.hook, 240, b.status === 'draft'),
        description: str(b.description, 3000, b.status === 'draft'),
        genre: opt(b.genre, 100),
        help: str(b.help, 160, b.status === 'draft'),
        kind: one(b.kind, kinds),
        circle,
        status: one(b.status, ['draft', 'published', 'closed', 'archived']),
        at,
      }
      if (p) {
        Object.assign(p, entry)
        return { id: p.id }
      }
      return { id: add(d, 'pitches', entry).id }
    }
    case 'interest': {
      const x = get(d, 'pitches', id)
      check(x && x.owner !== u && x.status === 'published' && canSeePitch(d, x, u))
      cut(d, 'interested', (r) => r.pitch === id && r.user === u)
      if (flag(b.on)) add(d, 'interested', { user: u, pitch: id })
      break
    }
    case 'author': {
      const a = get(d, 'authors', u)
      const fields = {
        pen: str(b.pen, 60),
        books: str(b.books, 400),
        bio: str(b.bio, 600),
        link: b.link ? url(b.link) : '',
      }
      if (a) {
        if (a.pen !== fields.pen) {
          a.verified = false
          cut(d, 'verification', (v) => v.owner === u)
        }
        Object.assign(a, fields)
      } else add(d, 'authors', { id: u, ...fields, verified: false })
      if (b.evidence && !a?.verified && !d.verification.some((x) => x.owner === u && !x.reviewed))
        add(d, 'verification', { owner, evidence: str(b.evidence, 800), at })
      break
    }
    case 'verify': {
      const v = get(d, 'verification', id)
      check(staff(d, u) && v && !v.reviewed && v.owner !== u)
      const a = get(d, 'authors', v.owner)!
      a.verified = flag(b.approve)
      v.reviewed = true
      v.evidence = ''
      add(d, 'decisions', { owner, target: v.owner, action: a.verified ? 'verified' : 'denied', at })
      break
    }
    case 'follow': {
      check(get(d, 'authors', id) && id !== u && !blocked(d, u, id))
      cut(d, 'follows', (x) => x.owner === u && x.author === id)
      if (flag(b.on)) add(d, 'follows', { owner, author: id })
      break
    }
    case 'qa': {
      const a = get(d, 'authors', u)
      check(a)
      if (id) {
        const q = get(d, 'sessions_qa', id)
        check(q && q.owner === u)
        join(q.circle)
        q.open = flag(b.open)
      } else {
        join(b.circle)
        add(d, 'sessions_qa', {
          owner,
          circle: b.circle,
          title: str(b.title, 100),
          date: str(b.date, 100),
          open: true,
        })
      }
      break
    }
    case 'post': {
      rate(d, u, 'post', 20, 60000)
      const body = str(b.body, 2400),
        spoiler = flag(b.spoiler ?? false)
      const options = b.options
        ? str(b.options, 420)
            .split('|')
            .map((v) => str(v, 80))
        : []
      check(
        !options.length || (options.length >= 2 && options.length <= 6),
        'Add 2–6 choices separated by |.',
        400,
      )
      const data: Input = { owner, body, spoiler, at, options, pinned: false }
      if (b.qa) {
        const q = get(d, 'sessions_qa', b.qa)
        check(q && q.open && !blocked(d, u, q.owner))
        join(q.circle)
        Object.assign(data, { qa: q.id, circle: q.circle, options: [] })
      } else if (b.pitch) {
        const p = get(d, 'pitches', b.pitch)
        check(p && canSeePitch(d, p, u) && p.status === 'published')
        Object.assign(data, { pitch: p.id, options: [] })
      } else {
        const circle = str(b.circle)
        join(circle)
        data.circle = circle
      }
      return { id: add(d, 'posts', data).id }
    }
    case 'answer':
    case 'vote':
    case 'pin':
    case 'removePost': {
      const x = get(d, 'posts', id)
      check(x && visiblePost(d, x, u))
      if (b.action === 'removePost') {
        if (x.owner !== u) manage(x.circle)
        cut(d, 'votes', (v) => v.post === id)
        cut(d, 'posts', (r) => r === x)
        add(d, 'decisions', { owner, target: x.owner, action: 'remove post', at, circle: x.circle })
        break
      }
      join(x.circle)
      if (b.action === 'pin') {
        manage(x.circle)
        x.pinned = flag(b.on)
      }
      if (b.action === 'answer') {
        check(get(d, 'sessions_qa', x.qa)?.owner === u)
        x.answer = str(b.body, 2400)
      }
      if (b.action === 'vote') {
        check((x.qa && b.choice === 0) || (Number.isInteger(b.choice) && x.options[b.choice]))
        const prev = d.votes.find((v) => v.post === id && v.owner === u)
        cut(d, 'votes', (v) => v === prev)
        if (prev?.choice !== b.choice) add(d, 'votes', { owner, post: id, choice: b.choice })
      }
      break
    }
    case 'report': {
      const type = one(b.type, ['message', 'request', 'post', 'reader', 'pitch', 'author'])
      let target = '',
        evidence = '',
        circle = ''
      if (type === 'message') {
        const m = get(d, 'messages', id)
        check(m)
        chatFor(d, u, m.chat)
        target = m.owner
        const file = d.attachments.find((f) => f.message === id)
        evidence = [m.kind, m.body, m.work?.title, m.link, file?.name, file?.mime].filter(Boolean).join(' · ')
      }
      if (type === 'request') {
        const x = get(d, 'invites', id)
        check(x && inPair(x, u))
        target = other(x, u)
        evidence = x.topic + ' · ' + x.purpose
      }
      if (type === 'post') {
        const x = get(d, 'posts', id)
        check(x && visiblePost(d, x, u))
        target = x.owner
        evidence = x.body
        circle = x.circle || get(d, 'pitches', x.pitch)?.circle || ''
      }
      if (type === 'reader') {
        const x = get(d, 'profiles', id)
        check(x && live(d, id))
        target = id
        evidence = x.alias + (x.discover && x.showBio !== false ? ' · ' + x.bio : '')
      }
      if (type === 'pitch') {
        const x = get(d, 'pitches', id)
        check(x && canSeePitch(d, x, u))
        target = x.owner
        evidence = x.title + ' · ' + x.description
        circle = x.circle
      }
      if (type === 'author') {
        const a = get(d, 'authors', id)
        check(a)
        target = id
        evidence = a.pen + ' · ' + a.bio
      }
      check(target && target !== u)
      add(d, 'reports', {
        owner,
        target,
        type,
        evidence,
        reference: id,
        circle: circle || null,
        reason: str(b.reason, 360),
        at,
        resolved: false,
      })
      break
    }
    case 'review': {
      const r = get(d, 'reports', id)
      check(r && !r.resolved && r.target !== u && (staff(d, u) || (r.circle && manager(d, r.circle, u))))
      const action = one(b.decision, ['dismiss', 'remove post', 'suspend'])
      if (action === 'remove post') {
        check(r.type === 'post')
        cut(d, 'votes', (v) => v.post === r.reference)
        cut(d, 'posts', (p) => p.id === r.reference)
      }
      if (action === 'suspend') {
        check(staff(d, u) && !staff(d, r.target))
        get(d, 'accounts', r.target)!.suspended = true
        for (const c of d.conversations) if (inPair(c, r.target) && !c.ended) finish(d, c)
      }
      r.resolved = true
      add(d, 'decisions', { owner, target: r.target, report: id, action, at })
      break
    }
    case 'deleteAccount': {
      check(b.confirm === 'DELETE')
      for (const x of d.profiles) if (x.id !== u) stopPair(d, u, x.id)
      for (const t of [
        'preferences',
        'shelf',
        'interests',
        'verification',
        'grants',
        'attachments',
        'votes',
        'reactions',
        'follows',
        'blocks',
        'receipts',
      ] as const)
        cut(d, t, (x) => x.owner === u || x.target === u || x.recipient === u || x.author === u)
      cut(d, 'sessions', (x) => x.user === u)
      cut(d, 'interested', (x) => x.user === u)
      cut(d, 'memberships', (x) => x.user === u)
      for (const c of d.circles.filter((c) => c.owner === u)) {
        const next = d.memberships.find((m) => m.circle === c.id && m.role !== 'pending')
        if (next) {
          next.role = 'owner'
          c.owner = next.user
        }
      }
      for (const q of d.sessions_qa.filter((q) => q.owner === u)) q.open = false
      for (const x of d.pitches.filter((x) => x.owner === u)) x.status = 'archived'
      for (const x of d.authors.filter((x) => x.id === u))
        Object.assign(x, { pen: 'Former author', bio: '', books: '', link: '', verified: false })
      const p = get(d, 'profiles', u)!
      Object.assign(p, {
        alias: 'Former reader',
        discover: false,
        bio: '',
        languages: [],
        intent: [],
        avatar: 0,
        accepts: [],
      })
      const account = get(d, 'accounts', u)!
      delete account.software
      delete account.testAddress
      delete account.siteKey
      account.deleted = true
      break
    }
    default:
      check(false, 'Unknown action.', 400)
  }
}
