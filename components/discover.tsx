import { MailPlus, Search, Send, Sun, X } from 'lucide-react'
import { useState } from 'react'
import { catalogue, genres, intents, themes } from '../lib/books'
import { includes, type Item } from '../lib/client'
import { CircleCard, PitchCard } from './community'
import {
  Avatar,
  Byline,
  Cover,
  Empty,
  Heading,
  Modal,
  More,
  Pick,
  Save,
  SearchField,
  Tabs,
  Title,
  useApp,
} from './ui'
function Reader({ r, query = '', buddy = false }: { r: Item; query?: string; buddy?: boolean }) {
  const { act, show } = useApp()
  const options = r.options as Item[]
  const selected =
    options.find((x) => x.book && query && includes(query, x.label)) || options.find((x) => x.book)
  const tags = options.filter((x) => !x.book).slice(0, 2)
  return (
    <article className="reader panel">
      <div className="byline">
        <button className="row alignStart name" onClick={() => show('reader', r)}>
          <Avatar p={r} size={46} />
          <span>
            <b className="person">{r.alias}</b>
            <small>{r.intent[0] || 'Open to requests'}</small>
          </span>
        </button>
        <Save
          on={r.saved}
          noun={r.alias}
          click={() =>
            act(
              'preference',
              { kind: 'save', target: r.id, on: !r.saved },
              r.saved ? 'Removed from saved readers' : 'Reader saved',
            )
          }
        />
      </div>
      <button className="overlap" onClick={() => show('reader', r)}>
        {selected && <Cover b={selected.book} />}
        <span>
          {tags.length ? (
            <>
              You both picked{' '}
              <strong>
                {tags[0].key.startsWith('author:') ? tags[0].label : tags[0].label.toLowerCase()}
              </strong>
              {tags[1] && (
                <>
                  {' '}
                  and{' '}
                  <strong>
                    {tags[1].key.startsWith('author:') ? tags[1].label : tags[1].label.toLowerCase()}
                  </strong>
                </>
              )}
              .
            </>
          ) : (
            r.reason
          )}
        </span>
      </button>
      <div className="actions">
        <button
          className="primary"
          onClick={() => show('invite', { p: r, options, selected: selected?.key, goals: r.goals, buddy })}
        >
          <MailPlus size={17} />
          Invite
        </button>
        <button
          className="quiet"
          onClick={() =>
            act('preference', { kind: 'pass', target: r.id, on: true }, 'Passed · Reset passes in My shelf')
          }
        >
          <X size={16} />
          Pass
        </button>
        <More p={r} />
      </div>
    </article>
  )
}
export function Home() {
  const { d, go, show } = useApp(),
    [query, set] = useState('')
  const choices = Array.from(
    new Set([
      ...(d.shelf?.filter((x) => x.visible).map((x) => x.work.title) || []),
      ...catalogue.map((b) => b.title),
      ...genres,
      ...themes,
      ...intents,
    ]),
  )
    .filter((x) => includes(query, x))
    .slice(0, 6)
  const start = (v: string) => {
    if (!d.me) {
      show('account')
      return
    }
    go('discover', v.trim())
  }
  return (
    <>
      <section className="hero">
        <div className="intro">
          <div className="eyebrow warm">
            <Sun size={20} /> {d.me ? 'Welcome back, ' + d.me.alias : 'The reading room'}
          </div>
          <h1>
            What are you in the
            <br /> mood to <em>talk about?</em>
          </h1>
          <form
            className="heroSearch"
            onSubmit={(e) => {
              e.preventDefault()
              start(query)
            }}
          >
            <Search size={21} />
            <input
              type="search"
              placeholder="Book, genre or theme"
              aria-label="Search a book, genre, or theme"
              value={query}
              onChange={(e) => set(e.target.value)}
              list="quick"
            />
            <datalist id="quick">
              {choices.map((x) => (
                <option value={x} key={x} />
              ))}
            </datalist>
            <button className="primary">Search</button>
          </form>
          <div className="try row">
            <span>Try</span>
            {['Mystery', 'Science fiction', 'Fantasy', 'Classics'].map((s) => (
              <button className="chip" key={s} onClick={() => start(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <img
          fetchPriority="high"
          className="valley"
          src="/art/valley.webp"
          width="1104"
          height="736"
          alt="An open book unfolds into a pine forest and mountains beneath a terracotta sun."
        />
      </section>
      {d.me && (
        <section>
          <Title name="Readers for you">
            <button className="link" onClick={() => go('discover')}>
              View all readers
            </button>
          </Title>
          {d.readers.length ? (
            <div className="grid3">
              {d.readers.slice(0, 3).map((r) => (
                <Reader r={r} key={r.id} />
              ))}
            </div>
          ) : (
            <NoMatches />
          )}
        </section>
      )}
      <section>
        <Title name="Active circles">
          <button className="link" onClick={() => go('circles')}>
            View all circles
          </button>
        </Title>
        {d.circles.length ? (
          <div className="grid3">
            {d.circles.slice(0, 3).map((c) => (
              <CircleCard key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <Empty>
            There are no public circles yet.{' '}
            <button className="link" onClick={() => show(d.me ? 'newCircle' : 'account')}>
              Start a circle
            </button>
          </Empty>
        )}
      </section>
      <section>
        <Title name="Open ideas">
          <button className="link" onClick={() => go('ideas')}>
            Browse ideas
          </button>
        </Title>
        <div className="grid3">
          {d.pitches
            .filter((p) => p.status === 'published')
            .slice(0, 3)
            .map((p) => (
              <PitchCard key={p.id} x={p} />
            ))}
        </div>
      </section>
    </>
  )
}
function NoMatches() {
  const { d, go, show } = useApp()
  return (
    <Empty>
      {!d.me?.discover ? (
        <>
          Discovery is paused.{' '}
          <button className="link" onClick={() => show('profile')}>
            Preview your profile
          </button>
        </>
      ) : (
        <>
          No readers match yet.{' '}
          <button className="link" onClick={() => go('shelf')}>
            Add another interest
          </button>{' '}
          or{' '}
          <button className="link" onClick={() => go('circles')}>
            explore a circle
          </button>
          .
        </>
      )}
    </Empty>
  )
}
export function Discover() {
  const { d, id, act } = useApp()
  const [q, setQ] = useState(id),
    [tab, setTab] = useState('All readers'),
    [language, lang] = useState(''),
    [intent, goal] = useState(''),
    [mode, change] = useState('Explore similar tastes'),
    [related, setRelated] = useState(false)
  const list = d.readers.filter(
    (r) =>
      (tab !== 'Saved' || r.saved) &&
      (!language || r.languages.includes(language)) &&
      (!intent || r.intent.includes(intent)) &&
      (mode !== 'Find a reading partner' || r.intent.includes(intents[1])) &&
      (mode !== 'Discuss this book' ||
        (r.intent.includes(intents[0]) && r.options.some((o: Item) => o.book))),
  )
  const book = catalogue.find((x) => x.title.toLowerCase() === q.trim().toLowerCase())
  function matches(label: string, term: string) {
    return (
      includes(term, label) ||
      (term.toLowerCase() === 'mystery' && /myster/i.test(label)) ||
      (term.toLowerCase() === 'classics' && /classic/i.test(label))
    )
  }
  const hits = list
    .filter((r) => !q.trim() || r.options.some((o: Item) => matches(o.label, q)) || includes(q, r.intent))
    .sort(
      (a, b) =>
        Number(b.options.some((o: Item) => o.book && includes(q, o.label))) -
        Number(a.options.some((o: Item) => o.book && includes(q, o.label))),
    )
  const others = list.filter(
    (r) =>
      !hits.includes(r) &&
      r.options.some((o: Item) => o.key.startsWith('genre:') && book?.genres?.includes(o.label)),
  )
  const languages = [...new Set(d.readers.flatMap((r) => r.languages as string[]))]
  return (
    <>
      <Heading name="Discover" sub="Who would enjoy talking about this with me?" />
      <div className="flow">
        <SearchField
          placeholder="Search shared titles, genres, themes or authors"
          value={q}
          set={(v) => {
            setQ(v)
            setRelated(false)
          }}
        />
        <div className="filters">
          <Pick
            label="Find readers"
            items={['Explore similar tastes', 'Discuss this book', 'Find a reading partner']}
            value={mode}
            change={change}
          />
          <Pick label="Language" items={languages} empty="Any language" value={language} change={lang} />
          <Pick label="Intent" items={intents} empty="Any intent" value={intent} change={goal} />
          <button
            className="link"
            onClick={() => {
              setQ('')
              lang('')
              goal('')
              change('Explore similar tastes')
              setRelated(false)
            }}
          >
            Clear filters
          </button>
        </div>
        <Tabs tabs={['All readers', 'Saved']} value={tab} on={setTab} />
        {hits.length ? (
          <div className="grid3">
            {hits.map((r) => (
              <Reader r={r} query={q} buddy={mode === 'Find a reading partner'} key={r.id} />
            ))}
          </div>
        ) : tab === 'Saved' ? (
          <Empty>Use the bookmark on a reader card to save a suggestion here.</Empty>
        ) : (
          <NoMatches />
        )}
        {book && others.length > 0 && (
          <>
            <button className="outline" onClick={() => setRelated(!related)}>
              {related ? 'Hide' : 'Explore'} related genres
            </button>
            {related && (
              <>
                <h2>Related genres</h2>
                <div className="grid3">
                  {others.map((r) => (
                    <Reader r={r} key={r.id} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}
export function ReaderSheet({ r }: { r: Item }) {
  const { show } = useApp()
  return (
    <Modal title="Shared interests">
      <Byline p={r} sub={r.languages.join(' · ')}>
        <More p={r} />
      </Byline>
      <p>{r.bio}</p>
      <small>Reading preference · {r.spoilers}</small>
      <p>{r.reason}</p>
      <div className="row">
        {r.options.map((x: Item) => (
          <span className="tag" key={x.key}>
            {x.label}
          </span>
        ))}
      </div>
      <small>{r.intent.join(' · ')}</small>
      <button
        className="primary"
        onClick={() => show('invite', { p: r, options: r.options, goals: r.goals })}
      >
        Invite {r.alias}
      </button>
    </Modal>
  )
}
export function Invite({ x }: { x: Item }) {
  const { act, close, d, go, busy } = useApp()
  const [ctx, set] = useState(x.selected || x.options[0].key)
  const [purpose, choose] = useState(
    x.buddy && x.goals.includes('Read together') ? 'Read together' : x.goals[0],
  )
  const label = x.options.find((v: Item) => v.key === ctx)?.label
  const send = async () => {
    const res = await act('invite', { target: x.p.id, context: ctx, purpose }, 'Request saved in Inbox')
    if (res) {
      close()
      go('inbox', 'requests')
    }
  }
  return (
    <Modal title={'Invite ' + x.p.alias}>
      <Byline p={x.p} sub={x.p.bio} />
      <label>
        Shared topic
        <select value={ctx} onChange={(e) => set(e.target.value)}>
          {x.options.map((o: Item) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <Pick label="Purpose" items={x.goals} value={purpose} change={choose} />
      <div className="callout">
        <small className="eyebrow">Request preview</small>
        <Byline p={d.me} sub={purpose} />
        <p>{label}</p>
      </div>
      <small>They have seven days to accept. Messages and files stay locked until then.</small>
      <button className="primary" onClick={send} disabled={busy}>
        <Send size={17} /> Send request
      </button>
    </Modal>
  )
}
