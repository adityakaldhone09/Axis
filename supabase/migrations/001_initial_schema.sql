-- Axis: Personal Habit & Performance Tracking System
-- Initial PostgreSQL Schema & Row Level Security (RLS) Migration

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- 1. Updated-at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Profiles table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3. Habits table
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0 and char_length(name) <= 120),
  description text,
  category text not null default 'General',
  icon text not null default 'Target',
  color text not null default '#0d9488',
  measurement_type text not null default 'boolean'
    check (measurement_type in ('boolean', 'numerical', 'duration', 'count')),
  target_value numeric not null default 1 check (target_value > 0),
  unit text not null default 'times',
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekly', 'custom')),
  scheduled_days smallint[] not null default '{0,1,2,3,4,5,6}'::smallint[],
  weekly_target_days smallint check (weekly_target_days is null or (weekly_target_days >= 1 and weekly_target_days <= 7)),
  start_date date not null default current_date,
  end_date date,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  status text not null default 'active'
    check (status in ('active', 'paused', 'archived')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint habits_valid_date_range check (end_date is null or end_date >= start_date)
);

create index if not exists idx_habits_user_status on public.habits(user_id, status);
create index if not exists idx_habits_user_category on public.habits(user_id, category);

create trigger habits_set_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

alter table public.habits enable row level security;

create policy "Users can view own habits"
  on public.habits for select
  using (auth.uid() = user_id);

create policy "Users can create own habits"
  on public.habits for insert
  with check (auth.uid() = user_id);

create policy "Users can update own habits"
  on public.habits for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own habits"
  on public.habits for delete
  using (auth.uid() = user_id);

-- 4. Habit Logs table
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tracking_date date not null,
  status text not null
    check (status in ('completed', 'partial', 'missed', 'skipped')),
  actual_value numeric check (actual_value is null or actual_value >= 0),
  target_value_snapshot numeric check (target_value_snapshot is null or target_value_snapshot > 0),
  note text,
  skip_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint habit_logs_unique_habit_date unique (habit_id, tracking_date)
);

create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, tracking_date desc);
create index if not exists idx_habit_logs_habit_date on public.habit_logs(habit_id, tracking_date desc);

create trigger habit_logs_set_updated_at
  before update on public.habit_logs
  for each row execute function public.set_updated_at();

alter table public.habit_logs enable row level security;

create policy "Users can view own habit logs"
  on public.habit_logs for select
  using (auth.uid() = user_id);

create policy "Users can create own habit logs"
  on public.habit_logs for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy "Users can update own habit logs"
  on public.habit_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own habit logs"
  on public.habit_logs for delete
  using (auth.uid() = user_id);

-- 5. Habit Reminders table
create table if not exists public.habit_reminders (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_time time not null,
  enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint habit_reminders_unique_habit unique (habit_id)
);

create index if not exists idx_habit_reminders_user on public.habit_reminders(user_id, enabled);

create trigger habit_reminders_set_updated_at
  before update on public.habit_reminders
  for each row execute function public.set_updated_at();

alter table public.habit_reminders enable row level security;

create policy "Users can view own habit reminders"
  on public.habit_reminders for select
  using (auth.uid() = user_id);

create policy "Users can create own habit reminders"
  on public.habit_reminders for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy "Users can update own habit reminders"
  on public.habit_reminders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own habit reminders"
  on public.habit_reminders for delete
  using (auth.uid() = user_id);

-- 6. Weekly Reviews table
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  constraint weekly_reviews_unique_period unique (user_id, period_start, period_end)
);

create index if not exists idx_weekly_reviews_user_period on public.weekly_reviews(user_id, period_start desc);

alter table public.weekly_reviews enable row level security;

create policy "Users can view own weekly reviews"
  on public.weekly_reviews for select
  using (auth.uid() = user_id);

create policy "Users can create own weekly reviews"
  on public.weekly_reviews for insert
  with check (auth.uid() = user_id);

create policy "Users can update own weekly reviews"
  on public.weekly_reviews for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own weekly reviews"
  on public.weekly_reviews for delete
  using (auth.uid() = user_id);

-- 7. User Settings table
create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  timezone text not null default 'UTC',
  week_starts_on smallint not null default 1 check (week_starts_on in (0, 1)),
  date_format text not null default 'MMM d, yyyy',
  default_analytics_period text not null default 'monthly'
    check (default_analytics_period in ('daily', 'weekly', 'monthly', 'yearly')),
  reminders_enabled boolean not null default true,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;

create policy "Users can view own settings"
  on public.user_settings for select
  using (auth.uid() = user_id);

create policy "Users can create own settings"
  on public.user_settings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own settings"
  on public.user_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 8. Auto-provision profile & settings on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC')
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id, timezone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC')
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
