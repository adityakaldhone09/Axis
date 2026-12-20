begin;
-- Versions change in the SAME transaction as data. Cache outages cannot prevent
-- invalidation; an old in-flight read can only populate its old version key.
create table if not exists public.read_model_versions (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource text not null check (resource in ('workspace','tasks')),
  version uuid not null default gen_random_uuid(),
  primary key(user_id, resource)
);
alter table public.read_model_versions enable row level security;
revoke all on public.read_model_versions from anon, authenticated;
grant select on public.read_model_versions to authenticated;
drop policy if exists "Read own model versions" on public.read_model_versions;
create policy "Read own model versions" on public.read_model_versions for select to authenticated using (user_id = auth.uid());
create or replace function public.invalidate_read_model() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid; target text;
begin
  if TG_TABLE_NAME = 'profiles' then
    if TG_OP = 'DELETE' then owner_id := OLD.id; else owner_id := NEW.id; end if;
  else
    if TG_OP = 'DELETE' then owner_id := OLD.user_id; else owner_id := NEW.user_id; end if;
  end if;
  -- Account cascade deletion needs no new version row.
  if not exists(select 1 from auth.users where id = owner_id) then return null; end if;
  foreach target in array TG_ARGV loop
    insert into public.read_model_versions(user_id,resource) values(owner_id,target)
    on conflict(user_id,resource) do update set version = gen_random_uuid();
  end loop;
  return null;
end; $$;
revoke all on function public.invalidate_read_model() from public;
do $$ declare tbl text; begin
  foreach tbl in array array['habits','habit_logs','habit_reminders','weekly_reviews'] loop
    execute format('drop trigger if exists invalidate_read_model on public.%I',tbl);
    execute format('create trigger invalidate_read_model after insert or update or delete on public.%I for each row execute function public.invalidate_read_model(''workspace'')',tbl);
  end loop;
  foreach tbl in array array['tasks','task_categories','task_subtasks','task_reminders','task_deadline_history'] loop
    execute format('drop trigger if exists invalidate_read_model on public.%I',tbl);
    execute format('create trigger invalidate_read_model after insert or update or delete on public.%I for each row execute function public.invalidate_read_model(''tasks'')',tbl);
  end loop;
  foreach tbl in array array['profiles','user_settings'] loop
    execute format('drop trigger if exists invalidate_read_model on public.%I',tbl);
    execute format('create trigger invalidate_read_model after insert or update or delete on public.%I for each row execute function public.invalidate_read_model(''workspace'',''tasks'')',tbl);
  end loop;
end $$;
insert into public.read_model_versions(user_id,resource)
select id, r from auth.users cross join unnest(array['workspace','tasks']) r
on conflict do nothing;
commit;
