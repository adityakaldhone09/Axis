begin;
alter policy "Users can update own habit logs" on public.habit_logs
with check (auth.uid() = user_id and exists (
  select 1 from public.habits p where p.id = habit_id and p.user_id = auth.uid()
));
alter policy "Users can update own habit reminders" on public.habit_reminders
with check (auth.uid() = user_id and exists (
  select 1 from public.habits p where p.id = habit_id and p.user_id = auth.uid()
));
alter policy "Users can update own subtasks" on public.task_subtasks
with check (auth.uid() = user_id and exists (
  select 1 from public.tasks p where p.id = task_id and p.user_id = auth.uid()
));
alter policy "Users can update own task reminders" on public.task_reminders
with check (auth.uid() = user_id and exists (
  select 1 from public.tasks p where p.id = task_id and p.user_id = auth.uid()
));
alter policy "Users can create own tasks" on public.tasks
with check (auth.uid() = user_id and (category_id is null or exists (
  select 1 from public.task_categories c where c.id = category_id and c.user_id = auth.uid()
)));
alter policy "Users can update own tasks" on public.tasks
with check (auth.uid() = user_id and (category_id is null or exists (
  select 1 from public.task_categories c where c.id = category_id and c.user_id = auth.uid()
)));

-- One fixed-window counter per account; shared across serverless instances.
create table public.ai_request_quotas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  requests integer not null
);
alter table public.ai_request_quotas enable row level security;
revoke all on public.ai_request_quotas from anon, authenticated;
create function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare used integer;
begin
  if auth.uid() is null then return false; end if;
  insert into public.ai_request_quotas as q (user_id, window_start, requests)
  values (auth.uid(), date_trunc('hour', now()), 1)
  on conflict (user_id) do update set
    window_start = excluded.window_start,
    requests = case when q.window_start < excluded.window_start then 1 else q.requests + 1 end
  where q.window_start < excluded.window_start or q.requests < 30
  returning requests into used;
  return used is not null;
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
commit;
