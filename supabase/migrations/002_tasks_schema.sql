-- Axis: Tasks & Deadlines Module
-- Extends existing schema with task_categories, tasks, task_subtasks,
-- task_reminders, and task_deadline_history tables + RLS policies.

-- 1. Task Categories
create table if not exists public.task_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0 and char_length(name) <= 60),
  color text not null default '#4f46e5',
  created_at timestamptz not null default timezone('utc', now()),
  constraint task_categories_unique_user_name unique (user_id, name)
);

create index if not exists idx_task_categories_user on public.task_categories(user_id);

alter table public.task_categories enable row level security;

create policy "Users can view own task categories"
  on public.task_categories for select
  using (auth.uid() = user_id);

create policy "Users can create own task categories"
  on public.task_categories for insert
  with check (auth.uid() = user_id);

create policy "Users can update own task categories"
  on public.task_categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own task categories"
  on public.task_categories for delete
  using (auth.uid() = user_id);

-- 2. Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  description text,
  category_id uuid references public.task_categories(id) on delete set null,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed', 'cancelled', 'on_hold')),
  start_at timestamptz,
  deadline_at timestamptz,
  original_deadline_at timestamptz,
  completed_at timestamptz,
  estimated_duration integer check (estimated_duration is null or estimated_duration >= 0),
  progress_percentage numeric not null default 0
    check (progress_percentage >= 0 and progress_percentage <= 100),
  progress_mode text not null default 'percentage'
    check (progress_mode in ('percentage', 'subtask')),
  tags text[] not null default '{}'::text[],
  project_group text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  archived_at timestamptz
);

create index if not exists idx_tasks_user_status on public.tasks(user_id, status);
create index if not exists idx_tasks_user_deadline on public.tasks(user_id, deadline_at);
create index if not exists idx_tasks_user_category on public.tasks(user_id, category_id);
create index if not exists idx_tasks_user_archived on public.tasks(user_id, archived_at);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

create policy "Users can view own tasks"
  on public.tasks for select
  using (auth.uid() = user_id);

create policy "Users can create own tasks"
  on public.tasks for insert
  with check (auth.uid() = user_id);

create policy "Users can update own tasks"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own tasks"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- 3. Task Subtasks
create table if not exists public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  is_completed boolean not null default false,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_task_subtasks_task on public.task_subtasks(task_id, sort_order);
create index if not exists idx_task_subtasks_user on public.task_subtasks(user_id);

create trigger task_subtasks_set_updated_at
  before update on public.task_subtasks
  for each row execute function public.set_updated_at();

alter table public.task_subtasks enable row level security;

create policy "Users can view own subtasks"
  on public.task_subtasks for select
  using (auth.uid() = user_id);

create policy "Users can create own subtasks"
  on public.task_subtasks for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

create policy "Users can update own subtasks"
  on public.task_subtasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own subtasks"
  on public.task_subtasks for delete
  using (auth.uid() = user_id);

-- 4. Task Reminders
create table if not exists public.task_reminders (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_at timestamptz not null,
  is_enabled boolean not null default true,
  notification_status text not null default 'pending'
    check (notification_status in ('pending', 'sent', 'cancelled')),
  created_at timestamptz not null default timezone('utc', now()),
  constraint task_reminders_unique_task_time unique (task_id, reminder_at)
);

create index if not exists idx_task_reminders_user on public.task_reminders(user_id, is_enabled, reminder_at);

alter table public.task_reminders enable row level security;

create policy "Users can view own task reminders"
  on public.task_reminders for select
  using (auth.uid() = user_id);

create policy "Users can create own task reminders"
  on public.task_reminders for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

create policy "Users can update own task reminders"
  on public.task_reminders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own task reminders"
  on public.task_reminders for delete
  using (auth.uid() = user_id);

-- 5. Task Deadline History (preserves original & modified deadlines)
create table if not exists public.task_deadline_history (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  previous_deadline_at timestamptz,
  new_deadline_at timestamptz,
  reason text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_task_deadline_history_task on public.task_deadline_history(task_id, created_at desc);

alter table public.task_deadline_history enable row level security;

create policy "Users can view own deadline history"
  on public.task_deadline_history for select
  using (auth.uid() = user_id);

create policy "Users can create own deadline history"
  on public.task_deadline_history for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );
