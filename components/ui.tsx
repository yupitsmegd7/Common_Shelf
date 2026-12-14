import { Bookmark, BookOpen, Check, Ellipsis, Search, X } from 'lucide-react'
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { type Item, type State } from '../lib/client'
import type { Preferences } from '../lib/preferences'
export type AppContext = {
  prefs: Preferences
  updatePrefs: (patch: Partial<Preferences>) => void
  d: State
  route: string
  id: string
  go: (page: string, id?: string) => void
  show: (type: string, x?: Item) => void
  back: () => void
  close: () => void
  act: (action: string, data?: Item, feedback?: string) => Promise<any>
  tell: (s: string) => void
  problem: (e: unknown) => void
  swap: (id: string) => Promise<void>
  need: () => boolean
  refresh: () => Promise<void>
  busy: boolean
}
export const Context = createContext<AppContext>(null!)
export const useApp = () => useContext(Context)
export function Avatar({ p, size = 42 }: { p: Item; size?: number }) {
  const i = p?.avatar || 0
  return (
    <span
      className="avatar"
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%',
      }}
    />
  )
}
export function Cover({ b }: { b: Item }) {
  if (!b) return null
  return (
    <div
      className="cover"
      title={b.title + ' · ' + b.author}
      role="img"
      aria-label={b.title + ' by ' + b.author}
      style={
        b.art != null
          ? {
              backgroundImage: 'url(/art/covers.webp)',
              backgroundPosition: (b.art % 3) * 50 + '% ' + Math.floor(b.art / 3) * 100 + '%',
            }
          : {}
      }
    >
      {b.art == null && (
        <>
          <BookOpen size={16} />
          <strong>{b.title}</strong>
        </>
      )}
    </div>
  )
}
export function Label({ children }: { children: React.ReactNode }) {
  return <div className="eyebrow">{children}</div>
}
export function Heading({ name, children, sub }: { name: string; children?: React.ReactNode; sub?: string }) {
  return (
    <div className="heading">
      <div>
        <h1>{name}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      <div className="row">{children}</div>
    </div>
  )
}
export function Title({ name, children }: { name: string; children?: React.ReactNode }) {
  return (
    <div className="sectionTitle">
      <h2>{name}</h2>
      {children}
    </div>
  )
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Save({ on, click, noun }: { on: boolean; click: () => void; noun: string }) {
  return (
    <button
      className={'icon save ' + (on ? 'chosen' : '')}
      onClick={click}
      aria-label={(on ? 'Unsave ' : 'Save ') + noun}
      aria-pressed={on}
    >
      <Bookmark size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
export function More({
  p,
  type = 'reader',
  id,
  extra,
}: {
  p: Item
  type?: string
  id?: string
  extra?: Item
}) {
  const { d, show } = useApp()
  if (!p || !d.me || d.me.id === p.id) return null
  return (
    <button
      className="icon"
      aria-label={'More options for ' + p.alias}
      onClick={() => show('safety', { p, type, id: id || p.id, ...extra })}
    >
      <Ellipsis size={21} />
    </button>
  )
}
export function Modal({
  title,
  children,
  wide = false,
}: {
  title: string
  children: React.ReactNode
  wide?: boolean
}) {
  const { back, busy } = useApp(),
    ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) back()
      }}
      aria-labelledby="dialogHeading"
      onClick={(e) => {
        if (e.target === ref.current && !busy) back()
      }}
    >
      <div className="modalInside">
        <div className="between">
          <h2 id="dialogHeading">{title}</h2>
          <button aria-label="Close" className="icon" onClick={back}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function ToggleList({
  items,
  value,
  change,
}: {
  items: string[]
  value: string[]
  change: (v: string[]) => void
}) {
  return (
    <div className="row choices">
      {items.map((i) => (
        <button
          key={i}
          type="button"
          aria-pressed={value.includes(i)}
          className={'chip ' + (value.includes(i) ? 'selected' : '')}
          onClick={() => change(value.includes(i) ? value.filter((x) => x !== i) : [...value, i])}
        >
          {value.includes(i) && <Check size={14} />}
          {i}
        </button>
      ))}
    </div>
  )
}
export function Tabs({ tabs, value, on }: { tabs: string[]; value: string; on: (t: string) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t} aria-pressed={value === t} onClick={() => on(t)}>
          {t}
        </button>
      ))}
    </div>
  )
}
export function Field({
  label,
  k,
  value = '',
  type = 'text',
  max = 160,
  required = false,
  placeholder,
  area = false,
}: {
  label: string
  k: string
  value?: string
  type?: string
  max?: number
  required?: boolean
  placeholder?: string
  area?: boolean
}) {
  const props = { name: k, defaultValue: value, required, maxLength: max, placeholder }
  return (
    <label>
      {label}
      {area ? <textarea rows={3} {...props} /> : <input type={type} {...props} />}
    </label>
  )
}
export function Pick({
  label,
  name,
  items,
  value,
  change,
  empty,
}: {
  label: string
  name?: string
  items: string[]
  value?: string
  change?: (s: string) => void
  empty?: string
}) {
  return (
    <label>
      {label}
      <select
        name={name}
        {...(change
          ? { value: value || '', onChange: (e) => change(e.target.value) }
          : { defaultValue: value })}
      >
        {empty && <option value="">{empty}</option>}
        {items.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </label>
  )
}
export function SearchField({
  value,
  set,
  placeholder,
}: {
  value: string
  set: (v: string) => void
  placeholder: string
}) {
  return (
    <label className="searchField">
      <Search size={19} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
export const form = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
export function Byline({ p, sub, children }: { p: Item; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="byline">
      <Avatar p={p} />
      <div className="grow">
        <h3>{p.alias || p.pen}</h3>
        {sub && <small>{sub}</small>}
      </div>
      {children}
    </div>
  )
}
export function Spoiler({ hidden, children }: { hidden: boolean; children: React.ReactNode }) {
  const [reveal, set] = useState(false)
  return hidden && !reveal ? (
    <button className="soft" onClick={() => set(true)}>
      Spoiler · Tap to reveal
    </button>
  ) : (
    <>{children}</>
  )
}
