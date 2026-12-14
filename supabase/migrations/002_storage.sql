-- Supabase-only services. Clients never receive a Storage URL or object key.
insert into storage.buckets(id,name,public,file_size_limit)
values ('reading-materials','reading-materials',false,10485760)
on conflict(id) do update set public=false,file_size_limit=10485760;
create policy protect_reading_materials on storage.objects as restrictive
  for all to anon, authenticated using(bucket_id <> 'reading-materials')
  with check(bucket_id <> 'reading-materials');
do $$
begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='cs_signals') then
  alter publication supabase_realtime add table public.cs_signals;
 end if;
end $$;

-- The channel itself is authorized in addition to the cs_signals row check.
-- Realtime's private channel join checks a SELECT policy on realtime.messages.
create policy commonshelf_join on realtime.messages for select to authenticated
using (
  (select realtime.topic()) like 'conversation:%'
  and public.cs_live(split_part((select realtime.topic()), ':', 2))
);
