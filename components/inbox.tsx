import { BookOpen, ChevronDown, Download, Flag, Paperclip, Reply, Send, Smile, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { promptFor } from '../lib/books'
import { api, ApiError, auth, type Item, sendFile, when } from '../lib/client'
import { BookPicker } from './shelf'
import { Byline, Empty, Field, form, Heading, Label, Modal, More, Pick, Spoiler, Tabs, useApp } from './ui'
export function Inbox() {
  const { d, id, act, go, busy } = useApp()
  const [tab, set] = useState(
    id === 'requests' || (!d.chats.length && d.invites.length) ? 'Requests' : 'Conversations',
  )
  async function respond(id: string, decision: string) {
    const r = await act('respond', { id, decision })
    if (r && decision === 'accepted') go('chat', r.id)
  }
  return (
    <>
      <Heading name="Inbox" sub="Conversations start when you both agree." />
      <div className="flow">
        <Tabs tabs={['Conversations', 'Requests']} value={tab} on={set} />
        {tab === 'Requests' ? (
          d.invites.length ? (
            <div className="grid2">
              {d.invites.map((x) => {
                const received = x.to === d.me.id
                return (
                  <article key={x.id} className="panel stack">
                    <div className="between">
                      <Label>{received ? 'Incoming request' : 'Pending · sent'}</Label>
                      <small>Expires {new Date(x.expires).toLocaleDateString()}</small>
                    </div>
                    <Byline p={x.person} sub={x.person.bio}>
                      <More
                        p={x.person}
                        type="request"
                        id={x.id}
                        extra={{ evidence: x.topic + ' · ' + x.purpose }}
                      />
                    </Byline>
                    <div className="callout">
                      <h3>{x.topic}</h3>
                      <p>{x.purpose}</p>
                    </div>
                    <div className="row">
                      {x.shared.slice(0, 4).map((o: Item) => (
                        <span className="tag" key={o.key}>
                          {o.label}
                        </span>
                      ))}
                    </div>
                    {received ? (
                      <div className="row">
                        <button className="primary" disabled={busy} onClick={() => respond(x.id, 'accepted')}>
                          Accept
                        </button>
                        <button className="outline" onClick={() => respond(x.id, 'declined')}>
                          Decline
                        </button>
                        <button className="link" onClick={() => respond(x.id, 'ignored')}>
                          Ignore
                        </button>
                      </div>
                    ) : (
                      <button className="outline" onClick={() => respond(x.id, 'withdrawn')}>
                        Withdraw request
                      </button>
                    )}
                  </article>
                )
              })}
            </div>
          ) : (
            <Empty>No pending requests.</Empty>
          )
        ) : d.chats.length ? (
          d.chats.map((c) => (
            <button key={c.id} className="panel between wrap left" onClick={() => go('chat', c.id)}>
              <Byline p={c.person} sub={c.topic} />
              <small className="excerpt">{c.preview}</small>
              <span className="tag">{c.ended ? 'Read only' : 'Open chat'}</span>
            </button>
          ))
        ) : (
          <Empty>
            Once a request is accepted, your conversation will appear here.{' '}
            <button className="link" onClick={() => go('discover')}>
              Discover readers
            </button>
          </Empty>
        )}
      </div>
    </>
  )
}
function Material({ m }: { m: Item }) {
  const { problem } = useApp()
  async function download() {
    try {
      const blob = await api('file/' + m.file.id, undefined, {}, true)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = m.file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch (e) {
      problem(e)
    }
  }
  return (
    <>
      {m.kind !== 'Text' && (
        <strong className="row">
          <BookOpen size={16} />
          {m.kind}
        </strong>
      )}
      {m.work && (
        <div>
          <b>{m.work.title}</b> · {m.work.author}
        </div>
      )}
      {m.body && <div className="prose">{m.body}</div>}
      {m.link && (
        <a href={m.link} rel="noreferrer nofollow" target="_blank">
          {m.link}
        </a>
      )}
      {m.file ? (
        <button className="link" onClick={download}>
          <Download size={15} />
          {m.file.name} · {(m.file.size / 1024).toFixed(1)} KB
        </button>
      ) : (
        m.kind === 'File' && <small>Download unavailable</small>
      )}
    </>
  )
}
export function Chat() {
  const { d, id, act, go, show } = useApp()
  const [c, set] = useState<Item>(),
    [error, fail] = useState(''),
    [open, pin] = useState(true),
    [draft, write] = useState(''),
    [reply, quote] = useState<Item>(),
    [spoiler, hide] = useState(false),
    [menu, expand] = useState(''),
    [sync, status] = useState(true)
  const ref = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null),
    sequence = useRef(0)
  const load = useCallback(async () => {
    const n = ++sequence.current
    try {
      const t = await api('chat/' + id)
      if (n === sequence.current) {
        set(t)
        status(true)
        fail('')
      }
    } catch (e) {
      if (n !== sequence.current) return
      if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
        set(undefined)
        quote(undefined)
        fail('This conversation is unavailable.')
        return
      }
      status(false)
    }
  }, [id])
  useEffect(() => {
    let stop = false,
      channel: any
    load()
    const t = setInterval(
      () => {
        if (!document.hidden) load()
      },
      d.demo ? 1400 : 4500,
    )
    const service = auth()
    if (service && !d.demo)
      api('subscribe/' + id)
        .then((r) => {
          if (!stop)
            channel = service
              .channel(r.topic, { config: { private: true } })
              .on(
                'postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'cs_signals', filter: 'chat=eq.' + id },
                load,
              )
              .subscribe()
        })
        .catch(() => {})
    const focus = () => load()
    window.addEventListener('focus', focus)
    return () => {
      stop = true
      clearInterval(t)
      window.removeEventListener('focus', focus)
      if (channel) service?.removeChannel(channel)
    }
  }, [load, id, d.demo])
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [c?.messages.length])
  const send = async () => {
    if (!draft.trim()) return
    const r = await act('send', { chat: id, body: draft, reply: reply?.id, spoiler })
    if (r) {
      write('')
      hide(false)
      quote(undefined)
      await load()
      box.current?.focus()
    }
  }
  if (!c)
    return (
      <Empty>
        {error || (sync ? 'Opening conversation…' : 'Connection interrupted.')}{' '}
        <button className="link" onClick={load}>
          Retry
        </button>{' '}
        ·{' '}
        <button className="link" onClick={() => go('inbox')}>
          Inbox
        </button>
      </Empty>
    )
  const my = d.me.id,
    them = c.person,
    active = !c.ended
  const same = c.progress.every((p: Item) => p.chapter && p.scheme === c.progress[0].scheme)
  const boundary = same
    ? 'Through ' +
      c.progress[0].scheme.toLowerCase() +
      ' ' +
      Math.min(...c.progress.map((p: Item) => p.chapter))
    : 'Spoiler-free'
  const run = async (action: string, body: Item) => {
    if (await act(action, { chat: id, ...body })) load()
  }
  const details = c.grants.filter((g: Item) => g.owner !== my)
  return (
    <div className="conversation flow">
      <button className="link" onClick={() => go('inbox')}>
        All conversations
      </button>
      <div className="between wrap">
        <Byline p={them} sub={active ? boundary : 'Ended · read only'} />
        <div className="row">
          {active && (
            <>
              <button className="outline" onClick={() => show('share', c)}>
                Share about me
              </button>
              <button className="link red" onClick={() => show('end', c)}>
                End chat
              </button>
            </>
          )}
          <More p={them} />
        </div>
      </div>
      {!!details.length && (
        <details>
          <summary>Shared by {them.alias}</summary>
          {details.map((g: Item) => (
            <p key={g.id}>
              {g.field} ·{' '}
              {g.field === 'Contact link' ? (
                <a href={g.value} rel="noreferrer" target="_blank">
                  {g.value}
                </a>
              ) : (
                g.value
              )}
            </p>
          ))}
        </details>
      )}
      <div className="callout flow">
        <button className="between left" onClick={() => pin(!open)} aria-expanded={open}>
          <span>
            <small className="eyebrow">Book on the table</small>
            <b>{c.topic}</b>
          </span>
          <ChevronDown size={19} />
        </button>
        {open && (
          <>
            <p>{promptFor(c.topic)}</p>
            {active && (
              <div className="row">
                <button className="link" onClick={() => show('topic', c)}>
                  Change topic
                </button>
                <button className="link" onClick={() => show('chapter', c)}>
                  Reading progress
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {!sync && (
        <p role="alert">
          Reconnecting…{' '}
          <button className="link" onClick={load}>
            Retry
          </button>
        </p>
      )}
      <div className="messages" role="log" aria-label="Messages" ref={ref}>
        {!c.messages.length && <Empty>Either of you can start. Your alias is enough.</Empty>}
        {c.messages.map((m: Item) => {
          const mine = m.owner === my,
            original = c.messages.find((x: Item) => x.id === m.reply)
          return (
            <article key={m.id} className={'message ' + (mine ? 'mine' : '')}>
              <small>
                {mine ? d.me.alias : them.alias} · {when(m.at)}
              </small>
              <div className="bubble">
                {original && (
                  <small className="quote">
                    Reply to{' '}
                    {original.spoiler ? 'a hidden spoiler' : original.body?.slice(0, 65) || original.kind}
                  </small>
                )}
                <Spoiler hidden={m.spoiler}>
                  <Material m={m} />
                </Spoiler>
              </div>
              <div className="row mini">
                {m.reactions.map((r: Item) => (
                  <span key={r.id}>{r.emoji}</span>
                ))}
                {active && (
                  <>
                    <button
                      aria-label="Reply"
                      className="icon"
                      onClick={() => {
                        quote(m)
                        box.current?.focus()
                      }}
                    >
                      <Reply size={16} />
                    </button>
                    <button
                      aria-label="React"
                      className="icon"
                      onClick={() => expand(menu === m.id ? '' : m.id)}
                    >
                      <Smile size={16} />
                    </button>
                    {menu === m.id &&
                      ['♡', '★', '👏', '💡'].map((emoji) => (
                        <button
                          className="icon"
                          key={emoji}
                          onClick={() => {
                            run('react', { id: m.id, emoji })
                            expand('')
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                  </>
                )}
                {!mine && (
                  <button
                    className="icon"
                    aria-label="Report message"
                    onClick={() =>
                      show('report', {
                        type: 'message',
                        p: them,
                        id: m.id,
                        evidence: m.spoiler ? 'Spoiler hidden' : m.body || m.kind,
                      })
                    }
                  >
                    <Flag size={15} />
                  </button>
                )}
                {mine && m.kind !== 'Text' && active && (
                  <button className="link" onClick={() => run('removeResource', { id: m.id })}>
                    Remove
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
      {active && (
        <div className="flow send">
          {reply && (
            <div className="between">
              <small>Replying to {reply.spoiler ? 'a spoiler' : reply.body || reply.kind}</small>
              <button className="icon" onClick={() => quote(undefined)} aria-label="Cancel reply">
                <X size={18} />
              </button>
            </div>
          )}
          <div className="inputRow">
            <button className="icon" onClick={() => show('resource', c)} aria-label="Share reading material">
              <Paperclip />
            </button>
            <textarea
              rows={1}
              maxLength={4000}
              ref={box}
              placeholder="Write a message…"
              aria-label="Message"
              value={draft}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  d.software?.sendOnEnter !== false &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <button
              className="primary"
              aria-label="Send message"
              disabled={!draft.trim() || !sync}
              onClick={send}
            >
              <Send size={18} />
            </button>
          </div>
          <div className="between">
            <button className="link" onClick={() => show('resource', c)}>
              Share material
            </button>
            <label className="check">
              <input type="checkbox" checked={spoiler} onChange={(e) => hide(e.target.checked)} />
              Mark as spoiler
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
export function ChatModal({ type, x }: { type: string; x: Item }) {
  const { d, act, close, go, problem, refresh } = useApp()
  const [stage, set] = useState<Item>(),
    [kind, change] = useState('File'),
    [book, select] = useState<Item>(),
    [loading, wait] = useState(false)
  const my = d.me.id
  const run = async (action: string, b: Item) => {
    if (await act(action, { chat: x.id, ...b })) {
      close()
      if (action === 'end') go('inbox')
    }
  }
  if (type === 'end')
    return (
      <Modal title="End this conversation?">
        <p>
          The history becomes read-only. Downloads and shared identity fields are revoked for both readers. A
          new chat needs a new invitation.
        </p>
        <button className="danger" onClick={() => run('end', {})}>
          End conversation
        </button>
      </Modal>
    )
  if (type === 'topic')
    return (
      <Modal title="Book on the table">
        <form className="flow" onSubmit={(e) => run('topic', form(e))}>
          <Field label="New topic" k="topic" max={140} required />
          <button className="primary">Change topic</button>
        </form>
      </Modal>
    )
  if (type === 'chapter') {
    const mine = x.progress.find((p: Item) => p.user === my)
    return (
      <Modal title="Reading progress">
        {x.progress.map((p: Item) => (
          <p key={p.id}>
            {p.user === my ? 'You' : x.person.alias} ·{' '}
            {p.chapter ? p.scheme + ' ' + p.chapter : 'Progress unknown'}
          </p>
        ))}
        <small>
          The earlier boundary applies when both of you use the same scheme. Otherwise the discussion stays
          spoiler-free.
        </small>
        <form
          className="flow"
          onSubmit={(e) => {
            const v = form(e)
            run('chapter', { scheme: v.scheme, value: v.value ? Number(v.value) : null })
          }}
        >
          <Pick name="scheme" label="Scheme" items={['Chapter', 'Part', 'Page']} value={mine.scheme} />
          <Field
            k="value"
            type="number"
            label="Last completed number · clear for unknown"
            value={mine.chapter || ''}
          />
          <button className="primary">Update progress</button>
        </form>
      </Modal>
    )
  }
  if (type === 'share')
    return (
      <Modal title="Share about me">
        <p>
          Only {x.person.alias} will see what you choose. Removing a field can’t erase what they already saw
          or saved.
        </p>
        {x.grants
          .filter((g: Item) => g.owner === my)
          .map((g: Item) => (
            <div className="between" key={g.id}>
              <span>
                {g.field} · {g.value}
              </span>
              <button className="link red" onClick={() => run('share', { field: g.field, value: null })}>
                Stop sharing
              </button>
            </div>
          ))}
        {!stage ? (
          <form className="flow" onSubmit={(e) => set(form(e))}>
            <Pick
              label="Choose a field"
              name="field"
              items={['First name', 'Introduction', 'Contact link']}
            />
            <Field k="value" max={400} required label="What they’ll see" />
            <button className="outline">Preview</button>
          </form>
        ) : (
          <>
            <div className="callout">
              <b>
                {stage.field} for {x.person.alias}
              </b>
              <p>{stage.value}</p>
            </div>
            <div className="row">
              <button className="outline" onClick={() => set(undefined)}>
                Back
              </button>
              <button className="primary" onClick={() => run('share', stage)}>
                Confirm sharing
              </button>
            </div>
          </>
        )}
      </Modal>
    )
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const body = String(data.get('body') || ''),
      spoiler = data.has('spoiler')
    if (kind === 'File') {
      wait(true)
      try {
        await sendFile(x.id, data.get('file') as File, body, spoiler)
        await refresh()
        close()
      } catch (e) {
        problem(e)
      } finally {
        wait(false)
      }
    } else await run('send', { body, kind, link: data.get('link'), work: book, spoiler })
  }
  return (
    <Modal title="Share reading material">
      <form className="flow" onSubmit={submit}>
        <Pick
          label="Material"
          value={kind}
          change={change}
          items={['File', 'Book', 'Link', 'Reading list', 'Recommendation', 'Note']}
        />
        {kind === 'Book' &&
          (book ? (
            <p>
              {book.title} · {book.author}
            </p>
          ) : (
            <BookPicker select={select} />
          ))}
        {kind === 'Link' && <Field label="HTTPS link" k="link" max={500} required />}
        {kind === 'File' && (
          <>
            <label>
              PDF, JPEG, PNG or text · up to 10 MB
              <input
                type="file"
                name="file"
                required
                accept="application/pdf,image/jpeg,image/png,text/plain"
              />
            </label>
            <small>
              {d.demo && <strong>Shared demo. Only upload fictional samples. </strong>}Check filenames,
              document properties and visible details. Images lose location metadata. Downloads use a neutral
              filename.
            </small>
            <label className="check">
              <input type="checkbox" required />I have permission to share this file.
            </label>
          </>
        )}
        <Field
          k="body"
          label={['Link', 'File', 'Book'].includes(kind) ? 'Description (optional)' : 'Text'}
          max={kind === 'File' ? 240 : 400}
          area
          required={!['Link', 'File', 'Book'].includes(kind)}
        />
        <label className="check">
          <input type="checkbox" name="spoiler" />
          Hide as a spoiler
        </label>
        <button className="primary" disabled={loading || (kind === 'Book' && !book)}>
          {loading ? 'Sharing…' : 'Share with ' + x.person.alias}
        </button>
      </form>
    </Modal>
  )
}
