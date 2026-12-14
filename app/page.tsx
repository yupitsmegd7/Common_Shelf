'use client'
import {
  BookOpen,
  ChevronDown,
  Compass,
  House,
  LibraryBig,
  Lightbulb,
  LogIn,
  Mail,
  Moon,
  Settings2,
  Sun,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Community, CommunityModal } from '../components/community'
import { Discover, Home, Invite, ReaderSheet } from '../components/discover'
import { Chat, ChatModal, Inbox } from '../components/inbox'
import { AccountSheet, changeSession, hasAccount, Settings, useAppearance } from '../components/settings'
import { Profile, Shelf, ShelfModal } from '../components/shelf'
import { Avatar, Context, Field, form, Modal, useApp } from '../components/ui'
import { brand } from '../lib/books'
import { api, ApiError, auth, bindReader, type Item, type State } from '../lib/client'
import { defaults, guestPrefs, type Preferences } from '../lib/preferences'

const routes = [
  ['home', 'Home', House],
  ['discover', 'Discover', Compass],
  ['circles', 'Circles', UsersRound],
  ['ideas', 'Ideas', Lightbulb],
  ['inbox', 'Inbox', Mail],
  ['shelf', 'My shelf', LibraryBig],
] as const
function Logo() {
  const { go } = useApp()
  return (
    <button className="brand" onClick={() => go('home')}>
      <svg width="38" height="37" viewBox="0 0 44 40" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M22 34Q15 29 3 31V10Q14 9 22 16Q30 9 41 10V31Q29 29 22 34Z" fill="currentColor" />
          <path d="M21 31Q14 25 6 26V7Q16 8 22 15Q29 8 38 7V26Q29 25 23 31" stroke="var(--rail)" />
          <path
            d="M22 15V32M10 11V23Q15 23 18 26M34 11V23Q29 23 26 26"
            stroke="var(--rail)"
            strokeWidth="1.4"
          />
        </g>
        <path d="M22 0L23.6 4.5L28 6L23.6 7.5L22 12L20.4 7.5L16 6L20.4 4.5Z" fill="var(--rust)" />
      </svg>
      {brand}
    </button>
  )
}
function Sheet({ type, x }: { type: string; x: Item }) {
  const { d, act, show, close, go } = useApp()
  const p = x.p
  if (['signin', 'account', 'switch', 'email', 'enableDiscovery'].includes(type))
    return <AccountSheet type={type} />
  if (type === 'reader') return <ReaderSheet r={x} />
  if (type === 'invite') return <Invite x={x} />
  if (type === 'profile') return <Profile />
  if (type === 'safety') {
    const muted = d.muted.some((a) => a.id === p.id)
    return (
      <Modal title={p.alias}>
        <p>
          Muting hides their suggestions and message previews. Blocking ends your chats and cuts off access to
          files and shared details.
        </p>
        <button
          className="outline"
          onClick={async () =>
            (await act(
              'preference',
              { kind: 'mute', target: p.id, on: !muted },
              muted ? 'Unmuted' : 'Muted',
            )) && close()
          }
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <button className="outline" onClick={() => show('report', x)}>
          Report {x.type}
        </button>
        <button className="danger" onClick={() => show('block', x)}>
          Block {p.alias}
        </button>
      </Modal>
    )
  }
  if (type === 'block')
    return (
      <Modal title={'Block ' + p.alias + '?'}>
        <p>Both of you will lose access to each other’s messages and files. Unblocking won’t reopen chats.</p>
        <button
          className="danger"
          onClick={async () => {
            if (await act('block', { target: p.id }, 'Reader blocked')) {
              close()
              go('home')
            }
          }}
        >
          Confirm block
        </button>
      </Modal>
    )
  if (type === 'report')
    return (
      <Modal title="Report content">
        <p>
          Only the selected {x.type}, its author and the reason below are sent for review. File reports
          include the file description and type.
        </p>
        <div className="callout">
          {p.alias} · {x.type}
          {x.evidence && <p>{x.evidence}</p>}
        </div>
        <form
          className="flow"
          onSubmit={async (e) => {
            const data = form(e)
            if (await act('report', { ...data, type: x.type, id: x.id }, 'Report submitted for review'))
              close()
          }}
        >
          <Field k="reason" label="Why are you reporting this?" max={360} area required />
          <button className="primary">Submit report</button>
        </form>
      </Modal>
    )
  if (['book', 'tags', 'preview', 'privacy', 'delete', 'authorEdit'].includes(type))
    return <ShelfModal type={type} x={x} />
  if (['share', 'resource', 'topic', 'chapter', 'end'].includes(type)) return <ChatModal type={type} x={x} />
  return <CommunityModal type={type} x={x} />
}
export default function Page() {
  const [data, set] = useState<State | null>(null),
    [route, routeTo] = useState('home'),
    [id, select] = useState(''),
    [guest, saveGuest] = useState(defaults)
  const prefs = data?.me ? (data.software ?? defaults) : guest
  const dark = useAppearance(prefs)
  const reader = useRef<string | null>(null)
  const [stack, layer] = useState<{ type: string; x: Item }[]>([]),
    [error, fail] = useState(''),
    [notice, msg] = useState(''),
    [offline, off] = useState(false),
    [busy, wait] = useState(false),
    [issue, setIssue] = useState('')
  const lock = useRef(false),
    boot = useRef(false),
    now = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const close = () => {
      layer([])
      setIssue('')
    },
    back = () => {
      layer((s) => s.slice(0, -1))
      setIssue('')
    }
  const show = (type: string, x: Item = {}) => {
    setIssue('')
    layer((s) => [...s, { type, x }])
  }
  const go = (page: string, key = '') => {
    close()
    location.hash = page + (key ? '/' + encodeURIComponent(key) : '')
    routeTo(page)
    select(key)
    window.scrollTo(0, 0)
  }
  function tell(t: string) {
    msg(t)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => msg(''), 3800)
  }
  const problem = (e: any) => {
    const message = e?.message || 'Something went wrong. Please retry.'
    if (stack.length) setIssue(message)
    else tell(message)
  }
  const refresh = useCallback(async () => {
    const seq = ++now.current
    const s = await api('state')
    if (seq === now.current) {
      if (reader.current !== null && reader.current !== (s.me?.id ?? 'guest')) {
        set(null)
        layer([])
        location.replace('/')
        return
      }
      set(s)
      fail('')
      off(false)
    }
  }, [])
  const swap = async (user: string) => {
    try {
      await api('demo', { user })
      changeSession()
    } catch (e) {
      problem(e)
    }
  }
  const act = async (action: string, x: Item = {}, feedback?: string) => {
    if (lock.current) return
    lock.current = true
    wait(true)
    setIssue('')
    try {
      const b = { ...x, action, requestId: crypto.randomUUID() }
      let result
      try {
        result = await api('action', b)
      } catch (e) {
        if (e instanceof ApiError) throw e
        result = await api('action', b)
      }
      if (action !== 'deleteAccount') await refresh().catch(() => off(true))
      if (feedback) tell(feedback)
      return result
    } catch (e) {
      problem(e)
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const updatePrefs = (patch: Partial<Preferences>) => {
    if (data?.me) {
      void act('software', { patch })
      return
    }
    const next = { ...guest, ...patch }
    saveGuest(next)
    try {
      localStorage.setItem('cs-guest-prefs', JSON.stringify(next))
    } catch {
      tell('Settings will last until you close this page.')
    }
  }
  useEffect(() => {
    const sync = () => {
      const [r, key] = location.hash.slice(1).split('/')
      routeTo(r === 'signin' ? 'home' : r || 'home')
      try {
        select(decodeURIComponent(key || ''))
      } catch {
        select('')
      }
      close()
      if (r === 'signin') {
        history.replaceState(null, '', location.pathname + location.search)
        show('signin')
      }
    }
    const start = async () => {
      if (boot.current) return
      boot.current = true
      try {
        saveGuest(guestPrefs())
        await auth()?.auth.getSession()
        sync()
        let s = await api('state')
        if (s.demo && !s.me && !localStorage.getItem('cs-visited')) {
          await api('demo', { user: 'fox' })
          localStorage.setItem('cs-visited', 'yes')
          s = await api('state')
        }
        reader.current = s.me?.id ?? 'guest'
        bindReader(reader.current!)
        set(s)
        if (s.me && !s.me.ready) {
          history.replaceState(null, '', '#shelf')
          routeTo('shelf')
          select('')
          show('profile')
        }
      } catch (e: any) {
        fail(e?.message || 'Connection unavailable.')
      }
    }
    start()
    const tick = () => {
      if (!document.hidden && !lock.current) refresh().catch(() => off(true))
    }
    const changed = (e: StorageEvent) => {
      if (e.key === 'commonshelf-session') {
        layer([])
        set(null)
        location.replace('/')
      }
    }
    window.addEventListener('storage', changed)
    const stop = () => off(true)
    const interval = setInterval(tick, 6000)
    window.addEventListener('hashchange', sync)
    window.addEventListener('online', tick)
    window.addEventListener('offline', stop)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(interval)
      window.removeEventListener('storage', changed)
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('online', tick)
      window.removeEventListener('offline', stop)
      window.removeEventListener('focus', tick)
    }
  }, [refresh])
  useEffect(() => {
    document.title =
      brand +
      ' · ' +
      (route === 'settings' ? 'Settings' : routes.find((x) => x[0] === route)?.[1] || 'Reading room')
  }, [route])
  if (!data)
    return (
      <div className="loading" role="status">
        <BookOpen size={42} />
        <h2>{brand}</h2>
        {error ? (
          <>
            <p>{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <small>Opening your reading room…</small>
        )}
      </div>
    )
  const d = data,
    me = d.me,
    top = stack.at(-1)
  const need = () => {
    if (!me) show('account')
    return !!me
  }
  const nav = (
    <nav aria-label="Main navigation">
      {routes.map(([key, name, Icon]) => {
        const active = (route === 'chat' ? 'inbox' : route) === key,
          count = prefs.badges && key === 'inbox' ? d.invites?.filter((i) => i.to === me?.id).length : 0
        return (
          <button
            aria-current={active ? 'page' : undefined}
            className={active ? 'active' : ''}
            key={key}
            onClick={() => {
              if (['discover', 'inbox', 'shelf'].includes(key) && !need()) return
              go(key)
            }}
          >
            <Icon strokeWidth={1.7} size={21} />
            <span>{name}</span>
            {!!count && <b className="badge">{count}</b>}
          </button>
        )
      })}
    </nav>
  )
  const mode = (
    <button
      className="mode"
      aria-label={dark ? 'Light mode' : 'Dark mode'}
      onClick={() => updatePrefs({ theme: dark ? 'Paper' : 'Night' })}
    >
      {dark ? <Sun /> : <Moon />}
      <span>{dark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
  const login = !hasAccount(d) && (
    <button className="primary loginEntry" onClick={() => show('signin')}>
      <LogIn size={17} />
      <span>Sign in</span>
    </button>
  )
  const settings = (
    <button
      aria-label="Settings"
      aria-current={route === 'settings' ? 'page' : undefined}
      className="settingsEntry"
      onClick={() => go('settings', 'software')}
    >
      <Settings2 size={21} />
      <span>Settings</span>
    </button>
  )
  const user = (
    <button className="account" aria-label="Your account" onClick={() => show('account')}>
      {me ? <Avatar p={me} size={41} /> : <UserRound />}
      <span className="grow">
        <strong>{me?.alias || 'Sign in'}</strong>
        <small>{d.testAccount ? 'Test account' : d.demo ? 'Demo reader' : 'My account'}</small>
      </span>
      <ChevronDown size={17} />
    </button>
  )
  let body
  if (!me && ['shelf', 'discover', 'inbox', 'chat'].includes(route))
    body = (
      <div className="empty">
        <button className="primary" onClick={need}>
          Sign in to continue
        </button>
      </div>
    )
  else
    switch (route) {
      case 'settings':
        body = <Settings />
        break
      case 'discover':
        body = <Discover key={id} />
        break
      case 'circles':
      case 'ideas':
        body = <Community key={route + id} />
        break
      case 'inbox':
        body = <Inbox key={id} />
        break
      case 'chat':
        body = <Chat key={id} />
        break
      case 'shelf':
        body = <Shelf key={id} />
        break
      default:
        body = <Home />
    }
  return (
    <Context.Provider
      value={{
        d,
        route,
        id,
        go,
        show,
        back,
        close,
        act,
        tell,
        problem,
        swap,
        need,
        refresh,
        busy,
        prefs,
        updatePrefs,
      }}
    >
      <div className="shell">
        <aside>
          <Logo />
          {nav}
          <div className="railBottom">
            {mode}
            {settings}
            {login}
            {me && user}
          </div>
        </aside>
        <header className="mobile">
          <Logo />
          {login}
          {settings}
          {me && user}
        </header>
        <div className="mobileNav">{nav}</div>
        <main className={route === 'home' ? 'homePage' : ''}>
          {offline && (
            <div role="alert" className="callout">
              Connection interrupted. Your draft stays here.{' '}
              <button className="link" onClick={() => refresh().catch(problem)}>
                Retry
              </button>
            </div>
          )}
          {body}
        </main>
      </div>
      {top && <Sheet key={stack.length + top.type} {...top} />}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {top && issue && <DialogIssue text={issue} />}
    </Context.Provider>
  )
}
function DialogIssue({ text }: { text: string }) {
  useEffect(() => {
    const el = document.createElement('p')
    el.className = 'dialogError'
    el.role = 'alert'
    el.textContent = text
    document.querySelector('dialog .modalInside')?.appendChild(el)
    el.scrollIntoView({ block: 'nearest' })
    return () => el.remove()
  }, [text])
  return null
}
