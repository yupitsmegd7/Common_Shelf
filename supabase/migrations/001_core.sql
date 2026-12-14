-- All app data lives outside the exposed public schema.
create schema commonshelf;
revoke all on schema commonshelf from public, anon, authenticated;
create table commonshelf.clock(singleton boolean primary key default true check(singleton), revision bigint not null);
insert into commonshelf.clock(revision) values (0);
alter table commonshelf.clock enable row level security;
create table commonshelf.accounts (
  id text primary key,
  data jsonb not null check (data->>'id' = id)
);
alter table commonshelf.accounts enable row level security;
create table commonshelf.profiles (
  id text primary key references commonshelf.accounts(id) deferrable initially deferred,
  data jsonb not null check (data->>'id' = id)
);
alter table commonshelf.profiles enable row level security;
create table commonshelf.books (
  id text primary key,
  data jsonb not null check (data->>'id' = id)
);
alter table commonshelf.books enable row level security;
create table commonshelf.editions (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  book_id text generated always as (nullif(data->>'book', '')) stored references commonshelf.books(id) deferrable initially deferred
);
alter table commonshelf.editions enable row level security;
create table commonshelf.shelf (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  book_id text generated always as (nullif(data->>'book', '')) stored references commonshelf.books(id) deferrable initially deferred
);
alter table commonshelf.shelf enable row level security;
create table commonshelf.interests (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.interests enable row level security;
create table commonshelf.blocks (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  target_id text generated always as (nullif(data->>'target', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.blocks enable row level security;
create table commonshelf.preferences (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.preferences enable row level security;
create table commonshelf.circles (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.circles enable row level security;
create table commonshelf.memberships (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred,
  user_id text generated always as (nullif(data->>'user', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.memberships enable row level security;
create table commonshelf.pitches (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred
);
alter table commonshelf.pitches enable row level security;
create table commonshelf.interested (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  pitch_id text generated always as (nullif(data->>'pitch', '')) stored references commonshelf.pitches(id) deferrable initially deferred,
  user_id text generated always as (nullif(data->>'user', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.interested enable row level security;
create table commonshelf.authors (
  id text primary key references commonshelf.profiles(id) deferrable initially deferred,
  data jsonb not null check (data->>'id' = id)
);
alter table commonshelf.authors enable row level security;
create table commonshelf.verification (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.authors(id) deferrable initially deferred
);
alter table commonshelf.verification enable row level security;
create table commonshelf.follows (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  author_id text generated always as (nullif(data->>'author', '')) stored references commonshelf.authors(id) deferrable initially deferred,
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.follows enable row level security;
create table commonshelf.sessions_qa (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.authors(id) deferrable initially deferred,
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred
);
alter table commonshelf.sessions_qa enable row level security;
create table commonshelf.posts (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  qa_id text generated always as (nullif(data->>'qa', '')) stored references commonshelf.sessions_qa(id) deferrable initially deferred,
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred,
  pitch_id text generated always as (nullif(data->>'pitch', '')) stored references commonshelf.pitches(id) deferrable initially deferred
);
alter table commonshelf.posts enable row level security;
create table commonshelf.votes (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  post_id text generated always as (nullif(data->>'post', '')) stored references commonshelf.posts(id) deferrable initially deferred
);
alter table commonshelf.votes enable row level security;
create table commonshelf.invites (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  from_id text generated always as (nullif(data->>'from', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  to_id text generated always as (nullif(data->>'to', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.invites enable row level security;
create table commonshelf.conversations (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  from_id text generated always as (nullif(data->>'from', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  to_id text generated always as (nullif(data->>'to', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  invite_id text generated always as (nullif(data->>'invite', '')) stored references commonshelf.invites(id) deferrable initially deferred
);
alter table commonshelf.conversations enable row level security;
create table commonshelf.participants (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  chat_id text generated always as (nullif(data->>'chat', '')) stored references commonshelf.conversations(id) deferrable initially deferred,
  user_id text generated always as (nullif(data->>'user', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.participants enable row level security;
create table commonshelf.messages (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  chat_id text generated always as (nullif(data->>'chat', '')) stored references commonshelf.conversations(id) deferrable initially deferred,
  reply_id text generated always as (nullif(data->>'reply', '')) stored references commonshelf.messages(id) deferrable initially deferred
);
alter table commonshelf.messages enable row level security;
create table commonshelf.reactions (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  message_id text generated always as (nullif(data->>'message', '')) stored references commonshelf.messages(id) deferrable initially deferred
);
alter table commonshelf.reactions enable row level security;
create table commonshelf.attachments (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  chat_id text generated always as (nullif(data->>'chat', '')) stored references commonshelf.conversations(id) deferrable initially deferred,
  message_id text generated always as (nullif(data->>'message', '')) stored references commonshelf.messages(id) deferrable initially deferred
);
alter table commonshelf.attachments enable row level security;
create table commonshelf.grants (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  recipient_id text generated always as (nullif(data->>'recipient', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  chat_id text generated always as (nullif(data->>'chat', '')) stored references commonshelf.conversations(id) deferrable initially deferred
);
alter table commonshelf.grants enable row level security;
create table commonshelf.reports (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  target_id text generated always as (nullif(data->>'target', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred
);
alter table commonshelf.reports enable row level security;
create table commonshelf.decisions (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  target_id text generated always as (nullif(data->>'target', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  report_id text generated always as (nullif(data->>'report', '')) stored references commonshelf.reports(id) deferrable initially deferred,
  circle_id text generated always as (nullif(data->>'circle', '')) stored references commonshelf.circles(id) deferrable initially deferred
);
alter table commonshelf.decisions enable row level security;
create table commonshelf.receipts (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.receipts enable row level security;
create table commonshelf.sessions (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  user_id text generated always as (nullif(data->>'user', '')) stored references commonshelf.accounts(id) deferrable initially deferred
);
alter table commonshelf.sessions enable row level security;
create table commonshelf.staging (
  id text primary key,
  data jsonb not null check (data->>'id' = id),
  owner_id text generated always as (nullif(data->>'owner', '')) stored references commonshelf.accounts(id) deferrable initially deferred,
  chat_id text generated always as (nullif(data->>'chat', '')) stored references commonshelf.conversations(id) deferrable initially deferred
);
alter table commonshelf.staging enable row level security;

create unique index on commonshelf.editions ((data->>'isbn'));
create unique index on commonshelf.shelf (owner_id, book_id);
create index on commonshelf.shelf (book_id) where data->>'visible'='true';
create unique index on commonshelf.interests (owner_id, (data->>'kind'), (data->>'key'));
create index on commonshelf.interests ((data->>'key')) where data->>'visible'='true';
create unique index on commonshelf.blocks (owner_id, target_id);
create unique index on commonshelf.memberships (circle_id, user_id);
create index on commonshelf.memberships (user_id);
create index on commonshelf.pitches (circle_id, (data->>'status'));
create unique index on commonshelf.interested (pitch_id, user_id);
create unique index on commonshelf.follows (owner_id, author_id);
create unique index on commonshelf.votes (owner_id, post_id);
create unique index on commonshelf.reactions (owner_id, message_id);
create unique index on commonshelf.receipts (owner_id, (data->>'nonce'));
create index on commonshelf.posts (circle_id, ((data->>'at')::bigint) desc);
create index on commonshelf.invites (to_id, ((data->>'at')::bigint) desc);
create index on commonshelf.invites (from_id, ((data->>'at')::bigint) desc);
create unique index one_pending on commonshelf.invites (least(from_id,to_id),greatest(from_id,to_id)) where data->>'status'='pending';
create unique index one_open on commonshelf.conversations (least(from_id,to_id),greatest(from_id,to_id)) where data->>'ended' is null;
create unique index on commonshelf.conversations(invite_id);
create unique index on commonshelf.participants(chat_id,user_id);
create index on commonshelf.participants(user_id);
create unique index on commonshelf.grants(chat_id,owner_id,recipient_id,(data->>'field'));
create unique index on commonshelf.attachments(message_id);
create unique index on commonshelf.attachments((data->>'key'));
create index on commonshelf.messages(chat_id,((data->>'at')::bigint) desc,id);
alter table commonshelf.invites add check (from_id is not null and to_id is not null and from_id<>to_id);
alter table commonshelf.conversations add check (from_id is not null and to_id is not null and from_id<>to_id);
alter table commonshelf.messages add foreign key (chat_id,owner_id) references commonshelf.participants(chat_id,user_id) deferrable initially deferred;
alter table commonshelf.grants add foreign key (chat_id,recipient_id) references commonshelf.participants(chat_id,user_id) deferrable initially deferred;
alter table commonshelf.grants add foreign key (chat_id,owner_id) references commonshelf.participants(chat_id,user_id) deferrable initially deferred;

-- Service-only API. No client supplied table names are executed.
create function public.cs_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('revision',(select revision from commonshelf.clock), 'db', jsonb_build_object(
  'accounts', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.accounts),
  'profiles', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.profiles),
  'books', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.books),
  'editions', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.editions),
  'shelf', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.shelf),
  'interests', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.interests),
  'blocks', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.blocks),
  'preferences', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.preferences),
  'circles', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.circles),
  'memberships', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.memberships),
  'pitches', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.pitches),
  'interested', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.interested),
  'authors', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.authors),
  'verification', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.verification),
  'follows', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.follows),
  'sessions_qa', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.sessions_qa),
  'posts', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.posts),
  'votes', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.votes),
  'invites', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.invites),
  'conversations', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.conversations),
  'participants', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.participants),
  'messages', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.messages),
  'reactions', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.reactions),
  'attachments', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.attachments),
  'grants', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.grants),
  'reports', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.reports),
  'decisions', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.decisions),
  'receipts', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.receipts),
  'sessions', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.sessions),
  'staging', (select coalesce(jsonb_agg(data),'[]'::jsonb) from commonshelf.staging)
)) $$;
create function public.cs_commit(expected bigint,changes jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare t text; delta jsonb;
begin
 update commonshelf.clock set revision=revision+1 where revision=expected;
 if not found then return false; end if;
 foreach t in array array['accounts','profiles','books','editions','shelf','interests','blocks','preferences','circles','memberships','pitches','interested','authors','verification','follows','sessions_qa','posts','votes','invites','conversations','participants','messages','reactions','attachments','grants','reports','decisions','receipts','sessions','staging'] loop
  delta := changes->t;
  if delta is null then continue; end if;
  execute format('delete from commonshelf.%I where id in (select jsonb_array_elements_text($1))', t) using delta->'deleted';
  -- Close previous invitations and chats before inserting a fresh pair.
  execute format('update commonshelf.%I as r set data=j.value from jsonb_array_elements($1) as j where r.id=j.value->>''id'' ',t) using delta->'upserts';
  execute format('insert into commonshelf.%I(id,data) select value->>''id'',value from jsonb_array_elements($1) on conflict(id) do nothing',t) using delta->'upserts';
 end loop;
 return true;
end $$;
revoke all on function public.cs_snapshot(),public.cs_commit(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.cs_snapshot(),public.cs_commit(bigint,jsonb) to service_role;
-- Realtime carries only an opaque invalidation nonce. RLS is evaluated for each event.
create table public.cs_signals(chat text primary key, signal text not null);
alter table public.cs_signals enable row level security;
revoke all on public.cs_signals from public,anon,authenticated;
grant select on public.cs_signals to authenticated;
create function public.cs_live(chat_key text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from commonshelf.conversations c
  join commonshelf.participants p on p.chat_id=c.id
  where c.id=chat_key and p.user_id=auth.uid()::text and c.data->>'ended' is null
  and p.user_id in(c.from_id,c.to_id)
  and not exists (select 1 from commonshelf.blocks b where (b.owner_id=c.from_id and b.target_id=c.to_id) or (b.owner_id=c.to_id and b.target_id=c.from_id))
  and not exists (select 1 from commonshelf.accounts a where a.id in(c.from_id,c.to_id) and (a.data->>'suspended'='true' or a.data->>'deleted'='true'))
 )
$$;
revoke all on function public.cs_live(text) from public,anon;
grant execute on function public.cs_live(text) to authenticated;
create policy active_chat on public.cs_signals for select to authenticated using (public.cs_live(chat));
create function commonshelf.pulse() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.data->>'ended' is null then
 insert into public.cs_signals values(new.id,new.data->>'signal') on conflict(chat) do update set signal=excluded.signal;
 end if;
 return new;
end $$;
create trigger pulse after insert or update on commonshelf.conversations for each row execute function commonshelf.pulse();

