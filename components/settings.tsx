import {
  BookOpen,
  Check,
  ChevronRight,
  CircleUserRound,
  LockKeyhole,
  LogIn,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Settings2,
  ShieldCheck,
  Sun,
  UsersRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { brand, intents, list } from '../lib/books'
import { api, auth, type Item, type State } from '../lib/client'
import { defaults, type Preferences } from '../lib/preferences'
import { Preview, Privacy } from './shelf'
import { Avatar, Byline, Field, form, Label, Modal, Pick, ToggleList, useApp } from './ui'

export const hasAccount = (d: State) => !!d.me && (!d.demo || d.testAccount)
export function changeSession(path = '') {
  try {
    localStorage.setItem('cs-visited', 'yes')
    localStorage.setItem('commonshelf-session', crypto.randomUUID())
  } catch {}
  location.replace(location.pathname + '?session=' + Date.now() + path)
}
export function useAppearance(p: Preferences) {
  const [night, dark] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    function sync() {
      const on = p.theme === 'Night' || (p.theme === 'System' && query.matches)
      dark(on)
      const root = document.documentElement
      root.classList.toggle('night', on)
      root.classList.toggle('reduced', !p.motion)
      root.dataset.reading = p.size
    }
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [p.theme, p.motion, p.size])
  return night
}
function Switch({
  label,
  help,
  on,
  update,
  disabled = false,
}: {
  label: string
  help?: string
  on: boolean
  update: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="settingLine">
      <div>
        <b>{label}</b>
        {help && <small>{help}</small>}
      </div>
      <button
        type="button"
        className="settingSwitch"
        role="switch"
        aria-label={label}
        aria-checked={on}
        disabled={disabled}
        onClick={() => update(!on)}
      >
        <span />
      </button>
    </div>
  )
}
function AccountButtons() {
  const { d, show, swap, problem } = useApp()
  async function leave(switching = false) {
    try {
      if (d.provider === 'supabase') {
        const result = await auth()!.auth.signOut({ scope: 'local' })
        if (result.error) throw result.error
      } else await api('demo', { user: 'guest' })
      changeSession(switching ? '#signin' : '')
    } catch (e) {
      problem(e)
    }
  }
  return (
    <div className="row">
      {d.me && (
        <button
          className="outline"
          onClick={() => (d.provider === 'supabase' ? leave(true) : show('switch'))}
        >
          <UsersRound size={17} />
          Switch account
        </button>
      )}
      {!hasAccount(d) && (
        <button className="primary" onClick={() => show('signin')}>
          <LogIn size={17} />
          Sign in
        </button>
      )}
      {d.me && (
        <button className="quiet red" onClick={() => leave()}>
          <LogOut size={16} />
          Sign out
        </button>
      )}
    </div>
  )
}
function DemoList() {
  const { d, swap } = useApp()
  return (
    <>
      <small>These are shared fictional readers. Use only sample details and files.</small>
      <div className="personas">
        {d.personas.map((p) => (
          <button
            key={p.id}
            aria-pressed={p.id === d.me?.id}
            className={'persona ' + (p.id === d.me?.id ? 'current' : '')}
            onClick={() => swap(p.id)}
          >
            <Avatar p={p} size={34} />
            <span>
              {p.alias}
              <small>{p.author || p.role}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="row">
        <button className="outline" onClick={() => swap('new')}>
          New demo reader
        </button>
        <button className="link" onClick={() => swap('guest')}>
          Explore as guest
        </button>
      </div>
    </>
  )
}
function Login() {
  const { d, problem, show, close } = useApp()
  const [email, set] = useState(''),
    [pending, stage] = useState<Item>(),
    [loading, wait] = useState(false),
    [code, fill] = useState(''),
    [redirect, authorize] = useState(false)
  const local = d.provider === 'local'
  const login = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (loading) return
    wait(true)
    try {
      if (d.provider === 'chatgpt') {
        const r = await api('personal', {})
        if (r.redirect) {
          authorize(true)
          return
        }
      } else if (local) {
        const r = await api(
          'local-code',
          pending ? { email, challenge: pending.challenge, code: code.trim() } : { email },
        )
        if (!pending) {
          stage(r)
          return
        }
      } else {
        const service = auth()
        if (!service) throw Error('Email sign-in is not configured.')
        if (!pending) {
          const r = await service.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: location.origin },
          })
          if (r.error) throw r.error
          stage({ sent: true })
          return
        }
        const r = await service.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
        if (r.error) throw r.error
      }
      changeSession()
    } catch (e) {
      problem(e)
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title="Sign in">
      <div className="signIntro">
        <img src="/art/valley.webp" width="163" alt="" />
        <div>
          <Label>{brand}</Label>
          <h3>Welcome to your shelf</h3>
          <p>Keep your books and preferences together. Other readers see your alias.</p>
        </div>
      </div>
      <form onSubmit={login} className="flow">
        {d.provider === 'chatgpt' ? (
          <>
            <p>
              Use your ChatGPT sign-in to open a personal reader profile. Your books and conversations stay
              separate from the demo readers.
            </p>
            {redirect ? (
              <a className="primary" target="_top" href="/signin-with-chatgpt?return_to=%2F%23signin">
                Sign in with ChatGPT
              </a>
            ) : (
              <button className="primary" disabled={loading}>
                <LogIn size={18} />
                {loading ? 'Opening your shelf…' : 'Continue with ChatGPT'}
              </button>
            )}
          </>
        ) : (
          <>
            {local && (
              <small className="testNote">
                Local sign-in test · Use a fictional address ending in .test. Your code appears here. No email
                will be sent.
              </small>
            )}
            <label>
              Email address
              <input
                type="email"
                value={email}
                maxLength={140}
                required
                autoComplete="email"
                placeholder={local ? 'reader@example.test' : 'you@example.com'}
                onChange={(e) => set(e.target.value)}
                disabled={!!pending}
              />
            </label>
            {pending && (
              <>
                {local ? (
                  <div className="callout">
                    Local test code <strong>{pending.testCode}</strong>
                  </div>
                ) : (
                  <p>Check your email for a sign-in link or one-time code.</p>
                )}
                <label>
                  One-time code
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={12}
                    value={code}
                    onChange={(e) => fill(e.target.value)}
                  />
                </label>
                <button
                  className="link"
                  type="button"
                  onClick={() => {
                    stage(undefined)
                    fill('')
                  }}
                >
                  Change email or request another code
                </button>
              </>
            )}
            <button className="primary" disabled={loading}>
              <Mail size={17} />
              {loading
                ? 'Please wait…'
                : pending
                  ? 'Verify and sign in'
                  : local
                    ? 'Get test code'
                    : 'Send sign-in email'}
            </button>
          </>
        )}
      </form>
      <div className="between wrap">
        <small className="row">
          {!local && <LockKeyhole size={14} />}
          {local ? 'Test accounts only' : 'Private sign-in'}
        </small>
        {d.demo ? (
          <button className="link" onClick={() => show('switch')}>
            Use a demo reader
          </button>
        ) : (
          <button className="link" onClick={close}>
            Keep browsing
          </button>
        )}
      </div>
    </Modal>
  )
}
export function AccountSheet({ type }: { type: string }) {
  const { d, show, go, swap, problem, act, busy, close } = useApp()
  const [success, done] = useState(false),
    [saving, wait] = useState(false)
  if (type === 'enableDiscovery' && d.me)
    return (
      <Modal title="Enable discovery?">
        <Preview p={d.me} />
        <p>
          Readers who share a book or interest with you can find your profile. You can pause matching again at
          any time.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await act('profile', { ...d.me, discover: true }, 'Discovery on')) close()
          }}
        >
          Enable discovery
        </button>
        <button className="quiet" onClick={close}>
          Keep discovery paused
        </button>
      </Modal>
    )
  if (type === 'email')
    return (
      <Modal title="Change sign-in email">
        {success ? (
          <p role="status">
            Check your inboxes and follow the confirmation links. Your existing address remains active until
            the change is verified.
          </p>
        ) : (
          <form
            className="flow"
            onSubmit={async (e) => {
              const f = form(e)
              wait(true)
              try {
                const result = await auth()!.auth.updateUser(
                  { email: f.email.trim() },
                  { emailRedirectTo: location.origin },
                )
                if (result.error) throw result.error
                done(true)
              } catch (e) {
                problem(e)
              } finally {
                wait(false)
              }
            }}
          >
            <Field label="New email address" type="email" k="email" required />
            <small>
              Your sign-in email stays off your reader profile. Check your old and new inboxes for
              confirmation.
            </small>
            <button className="primary" disabled={saving}>
              Send confirmation
            </button>
          </form>
        )}
      </Modal>
    )
  if (type === 'switch')
    return (
      <Modal title="Switch account">
        {d.provider === 'chatgpt' && hasAccount(d) && (
          <>
            <p>Use another authorized ChatGPT account for this private site, or return to the shared demo.</p>
            <a className="primary" href="/signout-with-chatgpt?return_to=%2F" target="_top">
              Use another ChatGPT account
            </a>
            <button className="outline" onClick={() => swap('fox')}>
              Open demo as InkFox
            </button>
          </>
        )}
        {d.demo && (
          <>
            <button className="primary" onClick={() => show('signin')}>
              {d.testAccount ? 'Sign in with another email' : 'Sign in to your account'}
            </button>
            <Label>Demo readers</Label>
            <DemoList />
          </>
        )}
      </Modal>
    )
  if (type === 'signin' || !d.me) return <Login />
  return (
    <Modal title="Your account">
      <Byline
        p={d.me}
        sub={hasAccount(d) ? (d.testAccount ? 'Local test account' : 'Personal account') : 'Demo reader'}
      />
      <div className="accountOptions">
        {[
          ['Account settings', 'account', CircleUserRound],
          ['Reader information', 'information', BookOpen],
          ['Software settings', 'software', Settings2],
          ['Privacy & safety', 'privacy', ShieldCheck],
        ].map(([name, key, Icon]: any) => (
          <button key={key} onClick={() => go('settings', key)}>
            <Icon size={19} />
            <span className="grow">{name}</span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <AccountButtons />
    </Modal>
  )
}

function Software() {
  const { d, prefs, updatePrefs, busy } = useApp()
  return (
    <div className="flow">
      <section className="panel prefPanel">
        <h2>Appearance</h2>
        <p className="muted">Choose how your reading room looks.</p>
        <div className="palettes">
          {(['Paper', 'Night', 'System'] as const).map((theme, i) => {
            const Icon = [Sun, Moon, Monitor][i]
            return (
              <button
                disabled={busy}
                aria-pressed={prefs.theme === theme}
                className="palette"
                key={theme}
                onClick={() => updatePrefs({ theme })}
              >
                <div aria-hidden="true" className={'swatch swatch' + theme}>
                  <span>Aa</span>
                  <i />
                </div>
                <span>
                  <Icon size={17} />
                  {theme}
                  {prefs.theme === theme && <Check size={16} />}
                </span>
              </button>
            )
          })}
        </div>
        <div className="settingLine wrap">
          <div>
            <b>Text size</b>
            <small>Adjust reading and interface text.</small>
          </div>
          <div className="segmented">
            {(['Standard', 'Large', 'Extra large'] as const).map((size) => (
              <button
                key={size}
                disabled={busy}
                aria-pressed={prefs.size === size}
                onClick={() => updatePrefs({ size })}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
        <Switch
          label="Reduce motion"
          help="Turn off transitions and animated effects."
          on={!prefs.motion}
          disabled={busy}
          update={(v) => updatePrefs({ motion: !v })}
        />
      </section>
      <section className="panel prefPanel">
        <h2>Inbox</h2>
        <Switch
          label="Request badges"
          help="Show the number of pending invitations in navigation."
          on={prefs.badges}
          disabled={busy}
          update={(badges) => updatePrefs({ badges })}
        />
        <Switch
          label="Message previews"
          help="Include the latest text in your inbox. Spoilers stay hidden."
          on={prefs.previews}
          disabled={busy}
          update={(previews) => updatePrefs({ previews })}
        />
        <Switch
          label="Enter to send"
          help="Turn this off to insert a new line with Enter."
          on={prefs.sendOnEnter}
          disabled={busy}
          update={(sendOnEnter) => updatePrefs({ sendOnEnter })}
        />
      </section>
      <div className="between wrap">
        <small>
          {d.me ? 'Saved automatically for ' + d.me.alias + '.' : 'Guest settings are saved in this browser.'}
        </small>
        <button className="link" disabled={busy} onClick={() => updatePrefs({ ...defaults })}>
          Restore software defaults
        </button>
      </div>
    </div>
  )
}
function AccountSettings() {
  const { d, show, act, go, busy } = useApp(),
    p = d.me
  const eligible =
    d.shelf?.some((x) => x.visible) || d.interests?.some((x) => x.kind === 'genre' && x.visible)
  const [email, set] = useState('')
  useEffect(() => {
    if (p && d.provider === 'supabase')
      auth()
        ?.auth.getSession()
        .then((r) => set(r.data.session?.user.email || ''))
  }, [p?.id, d.provider])
  return (
    <div className="flow">
      <section className="panel prefPanel">
        <Label>Active account</Label>
        {p ? (
          <Byline
            p={p}
            sub={
              d.testAccount
                ? 'Local test account'
                : d.demo
                  ? 'Shared demo reader'
                  : d.provider === 'chatgpt'
                    ? 'Signed in with ChatGPT'
                    : 'Signed in with email'
            }
          />
        ) : (
          <h3>Browsing as a guest</h3>
        )}
        {d.demo && !d.testAccount && (
          <p className="muted">
            The demo uses shared fictional profiles. Sign in for a reader profile of your own.
          </p>
        )}
        {d.testAccount && (
          <small>
            Use the same .test address to reopen this reader. Anyone who knows the address can access this
            local test profile.
          </small>
        )}
        {p && d.provider === 'chatgpt' && !d.demo && (
          <small>
            Signing out returns you to guest mode. On a shared device, also{' '}
            <a href="/signout-with-chatgpt?return_to=%2F" target="_top">
              sign out of ChatGPT for this site
            </a>
            .
          </small>
        )}
        {!!email && (
          <div className="settingLine wrap">
            <div>
              <b>Sign-in email</b>
              <small>{email}</small>
            </div>
            <button className="link" onClick={() => show('email')}>
              Change email
            </button>
          </div>
        )}
        <AccountButtons />
      </section>
      {p && (
        <section className="panel prefPanel">
          <h2>Discovery & invitations</h2>
          <Switch
            label="Appear in discovery"
            help={
              eligible
                ? 'Pause matching without ending any conversations.'
                : 'Choose a visible book or genre on your shelf to enable discovery.'
            }
            on={p.discover}
            disabled={busy || (!p.discover && !eligible)}
            update={(v) =>
              v ? show('enableDiscovery') : act('profile', { ...p, discover: false }, 'Discovery paused')
            }
          />
          {!eligible && (
            <button className="link" onClick={() => go('shelf', 'Matching')}>
              Choose matching interests
            </button>
          )}
          <div className="settingLine wrap">
            <div>
              <b>Invitation preferences</b>
              <small>{p.accepts.length ? p.accepts.join(' · ') : 'New requests are off'}</small>
            </div>
            <button className="link" onClick={() => show('profile')}>
              Manage requests
            </button>
          </div>
          <div className="settingLine wrap">
            <div>
              <b>Author page</b>
              <small>Write under a separate pen name.</small>
            </div>
            <button
              className="link"
              onClick={() =>
                show(
                  'authorEdit',
                  d.authors.find((a) => a.id === p.id),
                )
              }
            >
              Manage author page
            </button>
          </div>
        </section>
      )}
      {p && !d.personas.some((a) => a.id === p.id) && (
        <section className="panel prefPanel">
          <h3>Delete account</h3>
          <p className="muted">
            This removes your CommonShelf profile and private shelf. Text you’ve shared may remain in earlier
            conversations.
          </p>
          <button className="link red" onClick={() => show('delete')}>
            Delete my account
          </button>
        </section>
      )}
    </div>
  )
}

function Information() {
  const { d, show, act, busy } = useApp()
  const [p, set] = useState<Item>(d.me),
    [languages, change] = useState(d.me?.languages.join(', ') || '')
  if (!p)
    return (
      <section className="panel prefPanel">
        <h2>Reader information</h2>
        <p>Sign in to choose an alias, a portrait and the details other readers see.</p>
        <button className="primary" onClick={() => show('signin')}>
          Sign in
        </button>
      </section>
    )
  const patch = (fields: Item) => set({ ...p, ...fields })
  const live = {
    ...d.me,
    alias: p.alias,
    avatar: p.avatar,
    bio: p.bio,
    showBio: p.showBio !== false,
    showLanguages: p.showLanguages !== false,
    languages: list(languages),
    intent: p.intent,
    spoilers: p.spoilers,
  }
  return (
    <form
      className="flow"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await act('profile', live, 'Reader information saved')) {
          set({ ...live, alias: live.alias.trim(), bio: live.bio.trim() })
          change(live.languages.join(', '))
        }
      }}
    >
      <section className="panel prefPanel">
        <h2>Reader information</h2>
        <p className="muted">
          {d.demo
            ? 'This is a test profile. Use a fictional alias, bio and reading preferences.'
            : 'Choose a public alias and an illustrated portrait. You can change both at any time.'}
        </p>
        <div className="row faces">
          {['Fox', 'Hare', 'Owl', 'Cat', 'Robin', 'Bear', 'Badger', 'Mouse', 'Deer'].map((name, i) => (
            <button
              key={i}
              type="button"
              className={'face ' + (p.avatar === i ? 'selected' : '')}
              aria-pressed={p.avatar === i}
              aria-label={name + ' portrait'}
              onClick={() => patch({ avatar: i })}
            >
              <Avatar p={{ avatar: i }} size={42} />
            </button>
          ))}
        </div>
        <label>
          Reader alias
          <input
            autoComplete="off"
            required
            maxLength={24}
            minLength={2}
            value={p.alias}
            onChange={(e) => patch({ alias: e.target.value })}
          />
        </label>
        <label>
          Short bio
          <textarea
            maxLength={220}
            rows={3}
            value={p.bio}
            placeholder="What keeps you turning the page?"
            onChange={(e) => patch({ bio: e.target.value })}
          />
        </label>
        <Switch
          label="Show bio"
          help="Visible on your reader card and conversation requests."
          on={p.showBio !== false}
          update={(v) => patch({ showBio: v })}
        />
        <label>
          Conversation languages
          <input value={languages} placeholder="English, Bengali" onChange={(e) => change(e.target.value)} />
        </label>
        <Switch
          label="Show languages"
          help="Let readers filter by your conversation languages."
          on={p.showLanguages !== false}
          update={(v) => patch({ showLanguages: v })}
        />
        <Pick
          label="Spoiler preference"
          items={['Spoiler-free', 'Ask first', 'Spoilers welcome']}
          value={p.spoilers}
          change={(s) => patch({ spoilers: s })}
        />
        <b>Reading interests</b>
        <ToggleList items={intents} value={p.intent} change={(v) => patch({ intent: v })} />
      </section>
      <Preview p={live} />
      <div className="row infoSave">
        <button className="primary" disabled={busy}>
          Save information
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            set(d.me)
            change(d.me.languages.join(', '))
          }}
        >
          Discard changes
        </button>
      </div>
    </form>
  )
}
export function Settings() {
  const { d, go, id } = useApp()
  const sections = [
    ['software', 'Software', Settings2],
    ['account', 'Account', CircleUserRound],
    ['information', 'Information', BookOpen],
    ['privacy', 'Privacy', ShieldCheck],
  ] as const
  const key = sections.some((t) => t[0] === id) ? id : 'software'
  return (
    <div className="settingsWrap">
      <div className="settingsIntro">
        <div>
          <Label>{brand}</Label>
          <h1>Settings</h1>
        </div>
        {d.me && (
          <button className="row who" onClick={() => go('settings', 'account')}>
            <Avatar p={d.me} size={37} />
            {d.me.alias}
          </button>
        )}
      </div>
      <div className="tabs prefTabs" role="group" aria-label="Settings categories">
        {sections.map(([k, name, Icon]) => (
          <button key={k} aria-pressed={k === key} onClick={() => go('settings', k)}>
            <Icon size={18} />
            {name}
          </button>
        ))}
      </div>
      {key === 'software' ? (
        <Software />
      ) : key === 'account' ? (
        <AccountSettings />
      ) : key === 'information' ? (
        <Information key={d.me?.id || 'guest'} />
      ) : (
        <div className="panel prefPanel">
          <Privacy />
        </div>
      )}
    </div>
  )
}
