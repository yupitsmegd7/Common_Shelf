import { BadgeCheck, Heart, Pin, Plus, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { kinds } from '../lib/books'
import { includes, type Item } from '../lib/client'
import {
  Avatar,
  Byline,
  Empty,
  Field,
  form,
  Heading,
  Label,
  Modal,
  More,
  Pick,
  Save,
  SearchField,
  Spoiler,
  Tabs,
  useApp,
} from './ui'
export function CircleCard({ c }: { c: Item }) {
  const { go } = useApp()
  return (
    <button className="circle panel" onClick={() => go('circles', c.id)}>
      <div className="scene" style={{ backgroundPosition: '50% ' + c.art * 50 + '%' }} />
      <div className="summary">
        <div className="between">
          <Label>{c.genre}</Label>
          <small className="row">
            <UsersRound size={15} />
            {c.count} {c.count === 1 ? 'member' : 'members'}
          </small>
        </div>
        <h3>{c.name}</h3>
        <p>{c.current ? 'Reading ' + c.current : c.description}</p>
      </div>
    </button>
  )
}
export function PitchCard({ x }: { x: Item }) {
  const { go, need, act } = useApp()
  return (
    <article className="panel stack">
      <div className="between">
        <Label>{x.kind}</Label>
        <Save
          noun={x.title}
          on={x.saved}
          click={() => need() && act('preference', { kind: 'pitch', target: x.id, on: !x.saved })}
        />
      </div>
      <button className="left grow" onClick={() => go('ideas', x.id)}>
        <h3>{x.title}</h3>
        <p>{x.hook}</p>
      </button>
      <div className="between">
        <div className="row">
          <Avatar p={x.person} size={27} />
          <small>{x.person.alias}</small>
        </div>
        <button className="link" onClick={() => go('ideas', x.id)}>
          {x.status === 'published' ? 'View pitch' : x.status}
        </button>
      </div>
    </article>
  )
}
function Ask({ person, topic, label }: { person: Item; topic: string; label: string }) {
  const { show } = useApp()
  if (!person.goals?.length) return null
  return (
    <button
      className="link"
      onClick={() =>
        show('invite', {
          p: { ...person, alias: person.pen || person.alias },
          options: [{ key: topic, label }],
          goals: person.goals,
        })
      }
    >
      Invite
    </button>
  )
}
function Writer({ a }: { a: Item }) {
  const { d, act, need, go, show } = useApp()
  return (
    <article className="panel stack">
      <Byline p={a} sub={a.verified ? 'Verified author' : 'Self-declared author'}>
        {a.verified && <BadgeCheck />}
        <More p={{ ...a, alias: a.pen }} type="author" />
      </Byline>
      <p>{a.bio}</p>
      <div className="muted">Books · {a.books}</div>
      {a.link && (
        <a href={a.link} target="_blank" rel="noreferrer">
          Author website
        </a>
      )}
      {d.circles.flatMap((c) =>
        c.sessions
          .filter((q: Item) => q.owner === a.id)
          .map((q: Item) => (
            <button className="callout left" key={q.id} onClick={() => go('circles', c.id)}>
              <b>{q.title}</b>
              <small>
                {q.date} · {c.name}
              </small>
            </button>
          )),
      )}
      <div className="row">
        {d.me?.id === a.id ? (
          <button className="outline" onClick={() => show('authorEdit', a)}>
            Edit author page
          </button>
        ) : (
          <>
            <button
              className="outline"
              onClick={() => need() && act('follow', { id: a.id, on: !a.following })}
            >
              {a.following ? 'Following' : 'Follow'}
            </button>
            <Ask person={a} topic={'author:' + a.id} label={a.pen + ' · author conversation'} />
            {!a.goals?.length && <small>Private requests unavailable</small>}
          </>
        )}
      </div>
    </article>
  )
}
export function Community() {
  const { route, id, d, show, need, go } = useApp(),
    ideas = route === 'ideas'
  const [tab, change] = useState(id === 'authors' ? 'Authors & Q&A' : ideas ? 'Open pitches' : 'All circles'),
    [q, search] = useState('')
  if (id && id !== 'authors') {
    const x = (ideas ? d.pitches : d.circles).find((x) => x.id === id)
    return (
      <div className="flow">
        <button className="link" onClick={() => go(route)}>
          {ideas ? 'All ideas' : 'All circles'}
        </button>
        {!x ? (
          <Empty>This page isn’t available to this reader.</Empty>
        ) : ideas ? (
          <Pitch x={x} />
        ) : (
          <Circle c={x} />
        )}
      </div>
    )
  }
  const hits = ideas
    ? d.pitches.filter(
        (x) =>
          includes(q, x.title, x.hook, x.genre, x.kind, x.description, x.help) &&
          (tab === 'Saved'
            ? x.saved
            : tab === 'My pitches'
              ? x.owner === d.me?.id
              : x.status === 'published'),
      )
    : tab === 'Authors & Q&A'
      ? d.authors.filter(
          (x) =>
            includes(q, x.books, x.pen, x.bio) ||
            d.circles.some((c) => c.sessions.some((s: Item) => s.owner === x.id && includes(q, s.title))),
        )
      : d.circles.filter(
          (x) =>
            includes(q, x.name, x.description, x.genre, x.current, x.language, x.author, x.goal) &&
            (tab !== 'Joined' || x.role),
        )
  return (
    <>
      <Heading
        name={ideas ? 'Ideas' : 'Circles'}
        sub={
          ideas
            ? 'Find collaborators for a literary project.'
            : 'Read together, compare notes and meet authors.'
        }
      >
        {!ideas && (
          <button className="link" onClick={() => need() && show('code')}>
            Use a circle code
          </button>
        )}
        <button className="primary" onClick={() => need() && show(ideas ? 'pitchEdit' : 'newCircle')}>
          <Plus size={17} />
          {ideas ? 'Pitch an idea' : 'Start a circle'}
        </button>
      </Heading>
      <div className="flow">
        <SearchField
          placeholder={
            ideas
              ? 'Search pitches, genres or skills'
              : tab === 'Authors & Q&A'
                ? 'Search authors, books or Q&A'
                : 'Search books, genres, authors, languages or goals'
          }
          value={q}
          set={search}
        />
        <Tabs
          tabs={ideas ? ['Open pitches', 'Saved', 'My pitches'] : ['All circles', 'Joined', 'Authors & Q&A']}
          value={tab}
          on={(t) => {
            if ((t === 'Joined' || t === 'Saved' || t === 'My pitches') && !need()) return
            change(t)
            search('')
          }}
        />
        {tab === 'Joined' && d.requests > 0 && <p>{d.requests} membership request awaiting approval.</p>}
        {hits.length ? (
          <div className={tab === 'Authors & Q&A' ? 'grid2' : 'grid3'}>
            {hits.map((x) =>
              ideas ? (
                <PitchCard key={x.id} x={x} />
              ) : tab === 'Authors & Q&A' ? (
                <Writer key={x.id} a={x} />
              ) : (
                <CircleCard key={x.id} c={x} />
              ),
            )}
          </div>
        ) : (
          <Empty>No results here yet. Try a different search or start one of your own.</Empty>
        )}
        {tab === 'Authors & Q&A' && (
          <button
            className="link"
            onClick={() =>
              need() &&
              show(
                'authorEdit',
                d.authors.find((a) => a.id === d.me.id),
              )
            }
          >
            Manage my author page
          </button>
        )}
      </div>
    </>
  )
}
function PostForm({ where, audience, poll = false }: { where: Item; audience: string; poll?: boolean }) {
  const { act, busy } = useApp()
  return (
    <form
      className="flow composer"
      onSubmit={async (e) => {
        const el = e.currentTarget,
          data = form(e)
        if (await act('post', { ...where, ...data, spoiler: !!data.spoiler })) el.reset()
      }}
    >
      <Field
        label={'Visible to ' + audience}
        k="body"
        placeholder={
          where.qa
            ? 'Ask the author a question…'
            : where.pitch
              ? 'Ask a question or give feedback…'
              : 'Start a discussion…'
        }
        area
        max={2400}
        required
      />
      {poll && (
        <details>
          <summary>Add a poll</summary>
          <Field
            label="Choices separated by |"
            k="options"
            placeholder="One chapter | Two chapters"
            max={420}
          />
        </details>
      )}
      <div className="between">
        <label className="check">
          <input name="spoiler" type="checkbox" />
          Contains spoilers
        </label>
        <button className="primary" disabled={busy}>
          {where.qa ? 'Submit question' : 'Post'}
        </button>
      </div>
    </form>
  )
}
function Posts({
  posts,
  manage = false,
  answer = false,
  member = false,
}: {
  posts: Item[]
  manage?: boolean
  answer?: boolean
  member?: boolean
}) {
  const { act, d } = useApp()
  return (
    <div className="flow">
      {posts.map((x) => (
        <article key={x.id} className="panel stack">
          <Byline p={x.person} sub={x.pinned ? 'Pinned discussion' : new Date(x.at).toLocaleDateString()}>
            {x.pinned && <Pin size={17} />}
            <More p={x.person} type="post" id={x.id} extra={{ evidence: x.body }} />
          </Byline>
          <Spoiler hidden={x.spoiler}>
            <p className="prose">{x.body}</p>
            {x.options.map((s: string, i: number) => (
              <button
                className={x.myVote === i ? 'soft' : 'outline'}
                key={i}
                disabled={!member}
                onClick={() => act('vote', { id: x.id, choice: i })}
              >
                {s} · {x.counts[i]} votes
              </button>
            ))}
            {x.answer && (
              <p className="callout">
                <b>Author’s reply</b>
                <br />
                {x.answer}
              </p>
            )}
          </Spoiler>
          {answer && (
            <form
              className="flow"
              onSubmit={async (e) => {
                const el = e.currentTarget
                if (await act('answer', { id: x.id, ...form(e) })) el.reset()
              }}
            >
              <Field label="Your answer" k="body" max={2400} required />
              <button className="outline">Answer</button>
            </form>
          )}
          <div className="row">
            {x.qa && (
              <button
                disabled={!member}
                className="quiet"
                onClick={() => act('vote', { id: x.id, choice: 0 })}
              >
                <Heart size={16} fill={x.myVote === 0 ? 'currentColor' : 'none'} />
                Upvote · {x.votes}
              </button>
            )}
            {manage && !x.qa && (
              <button className="link" onClick={() => act('pin', { id: x.id, on: !x.pinned })}>
                {x.pinned ? 'Unpin' : 'Pin thread'}
              </button>
            )}
            {(manage || d.me?.id === x.owner) && (
              <button className="link red" onClick={() => act('removePost', { id: x.id })}>
                Remove post
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
function Circle({ c }: { c: Item }) {
  const { d, act, show, need, go } = useApp()
  const audience = c.private ? 'approved members only' : 'everyone, including guests'
  const mine = c.role,
    me = d.me?.id
  const change = (v: string, role: string) => act('membership', { id: c.id, target: v, role })
  return (
    <>
      <div className="split">
        <div className="flow">
          <div className="scene wideScene" style={{ backgroundPosition: '50% ' + c.art * 50 + '%' }} />
          <Label>
            {c.private ? 'Approval only' : 'Public'} · {c.genre} · {c.language}
          </Label>
          <h1>{c.name}</h1>
          <p>{c.description}</p>
          <b>Current read · {c.current || 'Undecided'}</b>
          {!mine && (
            <button
              className="primary"
              onClick={() => need() && act('join', { id: c.id }, 'You joined the circle')}
            >
              Join circle
            </button>
          )}
          {c.sessions.map((q: Item) => (
            <section className="flow qa" key={q.id}>
              <Label>Author Q&A · {q.open ? 'Open' : 'Closed'}</Label>
              <h2>{q.title}</h2>
              <p>
                {q.pen} · {q.date}
              </p>
              {mine && q.owner === me && (
                <button className="outline" onClick={() => act('qa', { id: q.id, open: !q.open })}>
                  {q.open ? 'Close submissions' : 'Open submissions'}
                </button>
              )}
              {mine && q.open && <PostForm where={{ qa: q.id }} audience={audience} />}
              <Posts posts={q.questions} member={!!mine} manage={c.manage} answer={mine && q.owner === me} />
            </section>
          ))}
          <h2>Discussion</h2>
          {mine && <PostForm where={{ circle: c.id }} audience={audience} poll />}
          <Posts posts={c.posts} member={!!mine} manage={c.manage} />
        </div>
        <div className="flow">
          <div className="panel stack">
            <h3>Circle rules</h3>
            <p>{c.rules}</p>
            <small>
              {c.goal} · {c.count} members
            </small>
            {mine && c.private && (
              <label>
                Invite code
                <input value={c.id} readOnly onFocus={(e) => e.target.select()} />
              </label>
            )}
            {mine && d.authors.some((a) => a.id === me) && (
              <button className="outline" onClick={() => show('newQA', c)}>
                Host a Q&A
              </button>
            )}
            {mine && (
              <button className="link" onClick={() => show('pitchEdit', { circle: c.id })}>
                Pitch to this circle
              </button>
            )}
            {mine && mine !== 'owner' && (
              <button className="link red" onClick={() => change(me, 'remove')}>
                Leave circle
              </button>
            )}
          </div>
          {mine && (
            <div className="panel stack">
              <h3>Members</h3>
              {c.roster.map((r: Item) => (
                <div key={r.id} className="roster">
                  <Byline p={r} sub={r.role}>
                    <More p={r} />
                  </Byline>
                  <div className="row">
                    {r.role !== 'pending' && <Ask person={r} topic={'circle:' + c.id} label={c.name} />}
                    {c.manage && r.role !== 'owner' && r.id !== me && (
                      <>
                        {r.role === 'pending' && (
                          <button className="link" onClick={() => change(r.id, 'member')}>
                            Approve
                          </button>
                        )}
                        {mine === 'owner' && r.role !== 'pending' && (
                          <button
                            className="link"
                            onClick={() => change(r.id, r.role === 'member' ? 'moderator' : 'member')}
                          >
                            {r.role === 'member' ? 'Make moderator' : 'Make member'}
                          </button>
                        )}
                        <button className="link red" onClick={() => change(r.id, 'remove')}>
                          {r.role === 'pending' ? 'Deny' : 'Remove'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {c.manage && (
                <button className="link" onClick={() => go('shelf', 'Review')}>
                  Review reports
                </button>
              )}
            </div>
          )}
          {d.pitches
            .filter((p) => p.circle === c.id)
            .map((p) => (
              <PitchCard key={p.id} x={p} />
            ))}
        </div>
      </div>
    </>
  )
}
function Pitch({ x }: { x: Item }) {
  const { d, show, act, need } = useApp()
  const own = d.me?.id === x.owner,
    open = x.status === 'published',
    circle = d.circles.find((c) => c.id === x.circle)
  return (
    <div className="split">
      <div className="flow">
        <Label>
          {x.kind} · {x.status} · {circle?.name || 'Public'}
        </Label>
        <h1>{x.title}</h1>
        <Byline p={x.person} sub={x.genre}>
          <More p={x.person} id={x.id} type="pitch" extra={{ evidence: x.title }} />
          <Save
            noun="pitch"
            on={x.saved}
            click={() => need() && act('preference', { kind: 'pitch', target: x.id, on: !x.saved })}
          />
        </Byline>
        <h3>{x.hook}</h3>
        <p className="prose">{x.description}</p>
        <div className="callout">Looking for · {x.help}</div>
        <small>
          Feedback doesn’t grant permission to collaborate, copy or republish this work. Private contact
          requires a separate invitation.
        </small>
        {own ? (
          <button className="outline" onClick={() => show('pitchEdit', x)}>
            Edit pitch
          </button>
        ) : (
          open && (
            <button
              className="primary"
              onClick={() => need() && act('interest', { id: x.id, on: !x.interested.length })}
            >
              {x.interested.length ? 'Withdraw interest' : 'I’m interested'}
            </button>
          )
        )}
        {own && (
          <>
            <h3>Interested readers</h3>
            {!x.interested.length && <p>No responses yet.</p>}
            {x.interested.map((r: Item) => (
              <Byline key={r.id} p={r}>
                {open && <Ask person={r} topic={'pitch:' + x.id} label={x.title} />}
                <More p={r} />
              </Byline>
            ))}
          </>
        )}
      </div>
      <div className="flow">
        <h2>Questions</h2>
        {open && d.me && (
          <PostForm
            where={{ pitch: x.id }}
            audience={x.circle ? 'circle members only' : 'everyone, including guests'}
          />
        )}
        <Posts posts={x.comments} />
      </div>
    </div>
  )
}
export function CommunityModal({ type, x }: { type: string; x: Item }) {
  const { act, close, go, d } = useApp()
  const pitch = type === 'pitchEdit',
    qa = type === 'newQA',
    code = type === 'code'
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    const a = form(e)
    const result = await (pitch
      ? act('pitch', { id: x.id, ...a })
      : qa
        ? act('qa', { circle: x.id, ...a })
        : code
          ? act('join', a, 'Membership request recorded')
          : act('circle', { ...a, private: !!a.private, art: Number(a.art) }))
    if (result) {
      close()
      if (result.id) go(pitch ? 'ideas' : 'circles', result.id)
    }
  }
  return (
    <Modal
      title={
        pitch
          ? x.id
            ? 'Edit pitch'
            : 'Pitch an idea'
          : qa
            ? 'Host a Q&A'
            : code
              ? 'Join by code'
              : 'Start a circle'
      }
    >
      <form className="flow" onSubmit={submit}>
        {code ? (
          <>
            <Field label="Circle code" k="id" required />
            <small>
              Private circles require approval. Once approved, the circle will appear under Joined.
            </small>
          </>
        ) : qa ? (
          <>
            <Field label="Discussion topic" k="title" required max={100} />
            <Field label="Date and time, including time zone" k="date" max={100} required />
          </>
        ) : pitch ? (
          <>
            <Field label="Title" k="title" value={x.title} max={100} required />
            <Pick label="Project type" name="kind" items={kinds} value={x.kind} />
            <Field label="One-sentence hook" k="hook" max={240} value={x.hook} />
            <Field label="Description" k="description" value={x.description} max={3000} area />
            <Field label="Genres" k="genre" max={100} value={x.genre} />
            <Field label="Help wanted" k="help" value={x.help} />
            <label>
              Audience
              <select name="circle" defaultValue={x.circle || ''}>
                <option value="">Everyone · public</option>
                {d.circles
                  .filter((c) => c.role)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · members only
                    </option>
                  ))}
              </select>
            </label>
            <Pick
              label="Status"
              name="status"
              value={x.status || 'published'}
              items={['published', 'draft', 'closed', 'archived']}
            />
            <small>Drafts and archives are visible only to you.</small>
          </>
        ) : (
          <>
            <Field label="Circle name" k="name" max={80} required />
            <Field label="Genre" k="genre" max={60} required />
            <Field label="Language" k="language" value="English" max={50} required />
            <Field label="Description" k="description" max={450} area required />
            <Field label="Reading goal" k="goal" max={100} />
            <Field label="Current book" k="current" />
            <Field label="Author" k="author" max={80} />
            <Field label="Rules" k="rules" max={500} value="Be kind and tag spoilers." required />
            <label>
              Illustration
              <select name="art">
                <option value="0">Woodland manor</option>
                <option value="1">Distant planet</option>
                <option value="2">Island castle</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" name="private" />
              Approval only · hidden from search
            </label>
          </>
        )}
        <button className="primary">
          {pitch ? 'Save pitch' : qa ? 'Open questions' : code ? 'Request to join' : 'Create circle'}
        </button>
      </form>
    </Modal>
  )
}
