import { BookPlus, Plus, Settings2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { catalogue, genres, intents, list, shelves, themes } from '../lib/books'
import { api, auth, type Item } from '../lib/client'
import {
  Avatar,
  Byline,
  Cover,
  Empty,
  Field,
  form,
  Heading,
  Label,
  Modal,
  Pick,
  SearchField,
  Tabs,
  ToggleList,
  useApp,
} from './ui'

export function Preview({ p, extra = [] }: { p: Item; extra?: string[] }) {
  const { d } = useApp()
  const tags = [
    ...new Set([
      ...extra,
      ...d.interests.filter((t) => t.visible).map((t) => t.label),
      ...d.shelf.filter((x) => x.visible).map((x) => x.work.title),
    ]),
  ]
  return (
    <div className="callout flow">
      <h3>What another reader can see</h3>
      <Byline p={p} sub={p.showLanguages === false ? '' : p.languages.join(' · ')} />
      {p.showBio !== false && p.bio && <p>{p.bio}</p>}
      <small>Spoiler preference · {p.spoilers}</small>
      <div className="row">
        {p.intent.map((v: string) => (
          <span className="tag" key={v}>
            {v}
          </span>
        ))}
      </div>
      <small>Only matching selections you have in common can appear in a suggestion.</small>
      <div className="row">
        {tags.map((t) => (
          <span className="tag" key={t}>
            {t}
          </span>
        ))}
        {!tags.length && 'No visible interests yet.'}
      </div>
    </div>
  )
}
export function Profile() {
  const { d, act, close, go, busy } = useApp(),
    m = d.me
  const [stage, step] = useState(false),
    [p, set] = useState<Item>(m),
    [gs, pick] = useState<string[]>([]),
    [bs, choose] = useState<string[]>([]),
    [langs, language] = useState(m.languages.join(', '))
  const update = (k: string, v: any) => set({ ...p, [k]: v })
  async function finish() {
    for (const label of gs) if (!(await act('tag', { kind: 'genre', label, visible: true }))) return
    for (const title of bs)
      if (
        !(await act('shelve', {
          work: catalogue.find((x) => x.title === title),
          status: 'Favourites',
          visible: true,
        }))
      )
        return
    if (await act('profile', { ...p, languages: list(langs) }, 'Profile saved')) {
      close()
      if (!m.ready) go('home')
    }
  }
  return (
    <Modal title={m.ready ? 'Reader profile' : 'Make a reading alias'} wide>
      {!stage ? (
        <>
          <div className="row">
            {Array.from({ length: 9 }, (_, i) => (
              <button
                className={'face ' + (p.avatar === i ? 'selected' : '')}
                key={i}
                aria-label={'Avatar ' + (i + 1)}
                aria-pressed={p.avatar === i}
                onClick={() => update('avatar', i)}
              >
                <Avatar p={{ avatar: i }} size={38} />
              </button>
            ))}
          </div>
          <label>
            Alias
            <input value={p.alias} maxLength={24} onChange={(e) => update('alias', e.target.value)} />
          </label>
          <b>What would you like to do here?</b>
          <ToggleList items={intents} value={p.intent} change={(v) => update('intent', v)} />
          {!m.ready && (
            <>
              <b>Choose a genre or book for matching</b>
              <small>
                Try three genres and a few favourite books. Selected interests can appear in shared-interest
                explanations. You can change them in My shelf.
              </small>
              <ToggleList items={genres} value={gs} change={pick} />
              <b>Favourite books</b>
              <ToggleList items={catalogue.slice(0, 6).map((x) => x.title)} value={bs} change={choose} />
            </>
          )}
          <details open={m.ready}>
            <summary>Bio, languages and spoilers</summary>
            <div className="flow">
              <label>
                Short bio
                <textarea
                  maxLength={220}
                  value={p.bio}
                  placeholder="Leave out identifying details."
                  onChange={(e) => update('bio', e.target.value)}
                />
              </label>
              <label>
                Conversation languages, separated by commas
                <input value={langs} onChange={(e) => language(e.target.value)} />
              </label>
              <Pick
                label="Spoiler preference"
                value={p.spoilers}
                items={['Spoiler-free', 'Ask first', 'Spoilers welcome']}
                change={(s) => update('spoilers', s)}
              />
            </div>
          </details>
          <b>Allow requests for</b>
          <small>Clear all to close your inbox to new requests, including author requests.</small>
          <ToggleList items={intents} value={p.accepts} change={(v) => update('accepts', v)} />
          <button
            className="primary"
            onClick={() => {
              if (!m.ready) update('discover', !!(gs.length || bs.length))
              step(true)
            }}
          >
            Preview profile
          </button>
        </>
      ) : (
        <>
          <Preview p={{ ...p, languages: list(langs) }} extra={[...gs, ...bs]} />
          <label className="check">
            <input
              type="checkbox"
              checked={p.discover}
              onChange={(e) => update('discover', e.target.checked)}
            />
            Enable discovery
          </label>
          <small>
            When paused, your profile won’t appear in discovery. Your circles, requests and existing chats
            stay available.
          </small>
          <div className="row">
            <button className="outline" onClick={() => step(false)}>
              Back
            </button>
            <button className="primary" onClick={finish} disabled={busy}>
              Save profile
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
function Review() {
  const { act, d } = useApp()
  return (
    <div className="flow">
      {!d.verification.length && !d.reports.length && <Empty>Nothing awaiting review.</Empty>}
      {d.verification.map((v) => (
        <article className="panel stack" key={v.id}>
          <h3>{v.pen}</h3>
          <p>{v.evidence}</p>
          <div className="row">
            {[true, false].map((approve) => (
              <button
                className="outline"
                key={String(approve)}
                onClick={() => act('verify', { id: v.id, approve })}
              >
                {approve ? 'Verify author' : 'Decline'}
              </button>
            ))}
          </div>
        </article>
      ))}
      {d.reports.map((r) => (
        <article className="panel stack" key={r.id}>
          <Label>
            Reported {r.type} · {r.person.alias}
          </Label>
          <p>{r.evidence}</p>
          <b>Reason</b>
          <p>{r.reason}</p>
          <div className="row">
            {['dismiss', ...(r.type === 'post' ? ['remove post'] : []), ...(d.me.mod ? ['suspend'] : [])].map(
              (decision) => (
                <button
                  key={decision}
                  className="outline"
                  onClick={() => act('review', { id: r.id, decision })}
                >
                  {decision}
                </button>
              ),
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
export function Shelf() {
  const { d, show, act, id } = useApp(),
    [tab, change] = useState(id || 'Books'),
    [shelf, filter] = useState('All books')
  const m = d.me,
    work = d.shelf.filter((x) => shelf === 'All books' || x.status === shelf)
  const review = m.mod || d.circles.some((c) => c.manage)
  return (
    <>
      <Heading name="My shelf" sub="Your books and notes are private by default.">
        <button className="outline" onClick={() => show('privacy')}>
          <Settings2 size={17} /> Privacy
        </button>
        <button className="primary" onClick={() => show('book')}>
          <BookPlus size={17} /> Add book
        </button>
      </Heading>
      <div className="flow">
        <div className="panel between wrap">
          <Byline p={m} sub={m.discover ? 'Discovery on' : 'Discovery paused'} />
          <div className="row">
            <button className="link" onClick={() => show('profile')}>
              Edit profile
            </button>
            <button
              className="outline"
              onClick={() =>
                m.discover ? act('profile', { ...m, discover: false }, 'Discovery paused') : show('profile')
              }
            >
              {m.discover ? 'Pause discovery' : 'Enable discovery'}
            </button>
          </div>
        </div>
        <Tabs
          value={tab}
          on={change}
          tabs={['Books', 'Matching', 'Privacy', ...(review ? ['Review'] : [])]}
        />
        {tab === 'Books' ? (
          <>
            <div className="row">
              {['All books', ...shelves].map((v) => (
                <button
                  key={v}
                  className={'chip ' + (shelf === v ? 'selected' : '')}
                  onClick={() => filter(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            {work.length ? (
              <div className="grid2">
                {work.map((b) => (
                  <article className="panel libraryBook" key={b.id}>
                    <Cover b={b.work} />
                    <div className="flow grow">
                      <div>
                        <Label>{b.status}</Label>
                        <h3>{b.work.title}</h3>
                        <small>{b.work.author}</small>
                      </div>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={b.visible}
                          onChange={(e) => act('shelve', { ...b, visible: e.target.checked })}
                        />
                        Use for matching
                      </label>
                      <button className="link" onClick={() => show('book', b)}>
                        Edit book & notes
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <Empty>Add a title to begin this shelf.</Empty>
            )}
          </>
        ) : tab === 'Matching' ? (
          <>
            <Preview p={m} />
            <div className="between">
              <h2>Interests</h2>
              <button className="outline" onClick={() => show('tags')}>
                <Plus size={17} />
                Add interest
              </button>
            </div>
            {d.interests.map((t) => (
              <div key={t.id} className="between wrap itemLine">
                <div>
                  <small>{t.kind}</small>
                  <strong>{t.label}</strong>
                </div>
                <div className="row">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={t.visible}
                      onChange={(e) => act('tag', { ...t, visible: e.target.checked })}
                    />
                    Use for matching
                  </label>
                  <button
                    className="icon"
                    aria-label={'Remove ' + t.label}
                    onClick={() => act('removeItem', { id: t.id, kind: 'interests' })}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
            <button className="link" onClick={() => act('clearPass', {}, 'Passed readers can appear again')}>
              Reset passed readers
            </button>
          </>
        ) : tab === 'Privacy' ? (
          <Privacy />
        ) : (
          <Review />
        )}
      </div>
    </>
  )
}
export function Privacy() {
  const { d, show, act } = useApp()
  return (
    <div className="flow">
      <h3>Identity & contact</h3>
      <p>
        Your alias is public where you post. Your sign-in email and notes stay private. People can still
        recognise you by what you write or share. Check document properties, links and filenames before
        sending.
      </p>
      {d.me && (
        <>
          <button className="outline" onClick={() => show('profile')}>
            Edit request preferences
          </button>
          <button
            className="outline"
            onClick={() =>
              show(
                'authorEdit',
                d.authors.find((a) => a.id === d.me.id),
              )
            }
          >
            Manage author page
          </button>
          <h3>Blocked and muted readers</h3>
          {!d.blocked.length && !d.muted.length && <small>None yet.</small>}
          {d.blocked.map((p) => (
            <Byline p={p} key={p.id}>
              <button className="link" onClick={() => act('unblock', { target: p.id })}>
                Unblock
              </button>
            </Byline>
          ))}
          {d.muted.map((p) => (
            <Byline p={p} key={p.id}>
              <button
                className="link"
                onClick={() => act('preference', { target: p.id, kind: 'mute', on: false })}
              >
                Unmute
              </button>
            </Byline>
          ))}
        </>
      )}
      <h3>Retention and deletion</h3>
      <p>
        Requests expire after seven days. Chats remain in your history after ending. Closing a chat revokes
        file access and profile grants. A person may already have saved a copy.
      </p>
      <p>
        Deleting your CommonShelf account removes your profile details, shelf, grants and uploads. Past
        discussions, messages, expired request records and reports may remain under an anonymous identifier.
        Text you wrote can still identify you.
      </p>
      {d.me && !d.personas.some((a) => a.id === d.me.id) && (
        <button className="link red" onClick={() => show('delete')}>
          Delete my account
        </button>
      )}
    </div>
  )
}
export function BookPicker({ select }: { select: (b: Item) => void }) {
  const [q, set] = useState(''),
    [books, results] = useState<Item[]>(catalogue),
    [loading, wait] = useState(false),
    [manual, enter] = useState(false)
  const [fields, fill] = useState({ title: '', author: '', isbn: '' })
  useEffect(() => {
    if (!q) {
      results(catalogue)
      return
    }
    const t = setTimeout(async () => {
      wait(true)
      try {
        results(await api('catalogue?q=' + encodeURIComponent(q)))
      } catch {
        results([])
      } finally {
        wait(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q])
  return (
    <div className="flow">
      {!manual ? (
        <>
          <SearchField placeholder="Title, author or ISBN" value={q} set={set} />
          <div className="bookResults">
            {loading ? (
              'Looking up books…'
            ) : books.length ? (
              books.map((b) => (
                <button key={b.id} className="row choiceBook" type="button" onClick={() => select(b)}>
                  <Cover b={b} />
                  <div>
                    <b>{b.title}</b>
                    <small>{b.author}</small>
                  </div>
                </button>
              ))
            ) : (
              <p>No results. Try a manual entry.</p>
            )}
          </div>
          <button type="button" className="link" onClick={() => enter(true)}>
            Enter a book manually
          </button>
        </>
      ) : (
        <>
          {(['title', 'author', 'isbn'] as const).map((k) => (
            <label key={k}>
              {k === 'isbn' ? 'ISBN (optional)' : k === 'title' ? 'Book title' : 'Author'}
              <input
                maxLength={k === 'isbn' ? 17 : 100}
                value={fields[k]}
                onChange={(e) => fill({ ...fields, [k]: e.target.value })}
              />
            </label>
          ))}
          <button
            type="button"
            className="outline"
            disabled={!fields.title || !fields.author}
            onClick={() => select(fields)}
          >
            Use this book
          </button>
        </>
      )}
    </div>
  )
}
export function ShelfModal({ type, x }: { type: string; x: Item }) {
  const { d, act, close, show } = useApp(),
    [book, select] = useState<Item | undefined>(x.work),
    [kind, set] = useState('genre')
  if (type === 'privacy')
    return (
      <Modal title="Settings & privacy">
        <Privacy />
      </Modal>
    )
  if (type === 'delete')
    return (
      <Modal title="Delete account?">
        <form
          className="flow"
          onSubmit={async (e) => {
            if (await act('deleteAccount', form(e))) {
              localStorage.removeItem('cs-night')
              localStorage.setItem('cs-visited', 'yes')
              if (d.provider !== 'supabase') await api('demo', { user: 'guest' })
              else await auth()?.auth.signOut({ scope: 'local' })
              localStorage.setItem('commonshelf-session', crypto.randomUUID())
              location.replace('/')
            }
          }}
        >
          <Field k="confirm" label="Type DELETE to permanently remove your account" required />
          <button className="danger">Delete account</button>
        </form>
      </Modal>
    )
  if (type === 'authorEdit')
    return (
      <Modal title="Author page">
        <form
          className="flow"
          onSubmit={async (e) => {
            if (await act('author', form(e), 'Author page saved')) close()
          }}
        >
          <Field k="pen" label="Public pen name" value={x.pen} max={60} required />
          <Field k="books" label="Books" value={x.books} max={400} required />
          <Field k="bio" label="Public bio" area max={600} value={x.bio} required />
          <Field k="link" label="Public website (HTTPS)" value={x.link} />
          {!x.verified && !d.submitted && (
            <Field
              label="Optional verification evidence · private to moderators"
              k="evidence"
              max={800}
              area
            />
          )}
          <small>
            {d.submitted ? 'Verification pending. ' : ''}Private contact follows your reader request
            preferences. Clear all to disable invitations.
          </small>
          <button type="button" className="link" onClick={() => show('profile')}>
            Edit request preferences
          </button>
          <button className="primary">Save public page</button>
        </form>
      </Modal>
    )
  if (type === 'tags')
    return (
      <Modal title="Add a reading interest">
        <form
          className="flow"
          onSubmit={async (e) => {
            const f = form(e)
            if (await act('tag', { ...f, kind, visible: !!f.visible })) close()
          }}
        >
          <Pick label="Type" value={kind} change={set} items={['genre', 'theme', 'author']} />
          <label>
            Interest
            <input name="label" required list="tags" maxLength={64} />
          </label>
          <datalist id="tags">
            {(kind === 'genre'
              ? genres
              : kind === 'theme'
                ? themes
                : [...new Set(catalogue.map((b) => b.author))]
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </datalist>
          <label className="check">
            <input type="checkbox" name="visible" />
            Use for matching
          </label>
          <small>This can appear in shared-interest explanations.</small>
          <button className="primary">Save interest</button>
        </form>
      </Modal>
    )
  return (
    <Modal title={book ? 'Your book' : 'Add a book'}>
      {book ? (
        <>
          <div className="libraryBook">
            <Cover b={book} />
            <div>
              <h3>{book.title}</h3>
              <p>{book.author}</p>
            </div>
          </div>
          <form
            className="flow"
            onSubmit={async (e) => {
              const f = form(e)
              if (await act('shelve', { ...f, work: book, visible: !!f.visible }, 'Shelf updated')) close()
            }}
          >
            <Pick name="status" label="Shelf" value={x.status} items={shelves} />
            <Field k="note" value={x.note} max={1500} label="Private notes" area />
            <label className="check">
              <input name="visible" type="checkbox" defaultChecked={x.visible} />
              Use for matching
            </label>
            <small>
              If selected, the title can appear in shared-interest explanations. Your notes and reading status
              stay private.
            </small>
            <button className="primary">Save to shelf</button>
            {x.id && (
              <button
                type="button"
                className="link red"
                onClick={async () => {
                  if (await act('removeItem', { kind: 'shelf', id: x.id })) close()
                }}
              >
                Remove from shelf
              </button>
            )}
          </form>
        </>
      ) : (
        <BookPicker select={select} />
      )}
    </Modal>
  )
}
