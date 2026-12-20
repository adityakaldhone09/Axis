# Axis — Personal Habit & Performance Tracking

Axis is a personal productivity system built to keep **recurring habits** and **deadline-driven tasks** logically separate while giving you measurable analytics across days, weeks, months, and years.

## Features

### Habits & Daily Tracking
- **Habit Management (`/habits`)**: Create, edit, pause, resume, archive, and delete habits with boolean, duration, numerical, and count targets, custom weekday schedules, priority levels, start/end dates, and optional reminder times.
- **Natural-Language Creation**: Describe a habit or task in plain English to generate an editable preview before saving (powered by Gemini with a deterministic local fallback).
- **Daily Tracking (`/today`)**: Log completed, partial, skipped (with optional reason), and measurable progress entries (`Target` / `Actual` / `Progress %`) with daily notes and duplicate-safe upserts.
- **Calendar & Heatmap (`/calendar`)**: Monthly calendar with distinct indicators for habit states and task deadlines, inline historical editing, and a yearly consistency heatmap. Rest days and future dates are never counted as missed.

### Tasks & Deadlines
- **Dedicated Tasks Module (`/tasks`)**: Plan and track one-time tasks with dynamic timezone-aware deadline presets (including month-end and leap years), derived overdue detection, deadline change history, percentage or subtask-based progress modes, custom categories, tags, project groups, filters, sorting, and list/card views.
- **Separate Metrics**: Habit consistency and task completion are always calculated and displayed separately across Dashboard, Analytics, and Reviews.

### Analytics, Reviews & AI
- **Analytics (`/analytics`)**: Daily, weekly, monthly, yearly, and custom date-range analytics with interactive Recharts visualizations, streaks, category/priority breakdowns, and period comparisons.
- **AI Insights (`/insights`)**: Account-scoped conversational assistant powered by Google Gemini (`gemini-3.5-flash-lite`) over your actual database records. Strictly refuses off-topic questions unrelated to your Axis account.
- **Reviews (`/reviews`)**: Automated weekly and monthly summaries for both habits and tasks.
- **Settings & Export (`/settings`)**: Theme (`light` / `dark` / `system`), timezone, week start day, date format, default analytics period, and CSV/JSON export.
- **Demo Account**: Explore the full app immediately via the **Try demo account** button (`demo@axis.app`) with 60 days of sample habit history and sample tasks.

## Tech Stack

- **Frontend**: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend & Auth**: Supabase (PostgreSQL, Auth, Row Level Security)
- **Charts & Validation**: Recharts, React Hook Form, Zod, date-fns, TanStack Query, Sonner
- **AI (Optional)**: Google Gemini REST API (`gemini-3.5-flash-lite` server-side)
- **Testing**: Vitest

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```env
# Supabase (required for auth and database persistence)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key

# Gemini API (optional, server-side only)
GEMINI_API_KEY=
# GEMINI_MODEL=gemini-3.5-flash-lite
```

> Both `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are supported.

### 3. Run database migrations

In your Supabase project's **SQL Editor**, run these migrations in order:

1. `supabase/migrations/001_initial_schema.sql` — `profiles`, `habits`, `habit_logs`, `habit_reminders`, `weekly_reviews`, `user_settings`, triggers, and RLS policies.
2. `supabase/migrations/002_tasks_schema.sql` — `task_categories`, `tasks`, `task_subtasks`, `task_reminders`, `task_deadline_history`, indexes, and RLS policies.

3. `supabase/migrations/003_ownership_and_ai_quota.sql` — ownership constraints and durable AI quotas.
4. `supabase/migrations/004_account_access_codes.sql` — server-only encrypted codes, challenges, rate limits and audit events.
5. `supabase/migrations/005_read_model_versions.sql` — atomic user-scoped cache invalidation.

Apply only migrations not already recorded. Review [account-code and cache deployment](docs/ACCOUNT-CODE-AND-CACHE.md) before enabling these features. No migration is run automatically.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle and verify TypeScript |
| `npm run start` | Serve production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |

## Project Structure

```text
src/
├── app/
│   ├── (app)/              # Authenticated routes (dashboard, today, habits, tasks, calendar, analytics, insights, reviews, settings)
│   ├── actions/            # Server Actions (auth, habits, logs, tasks, settings)
│   ├── api/                # API routes (AI parse-habit, parse-task, insights, export)
│   ├── login/ & signup/    # Auth pages
│   └── icon.png            # App icon from Axis brand mark
├── components/             # Feature modules, layout shell, logo, and UI primitives
├── lib/
│   ├── ai/                 # Gemini helper + deterministic fallback parsers
│   ├── analytics/          # Schedule-aware habit & streak engine + unit tests
│   ├── data/               # Cached server loaders + demo workspace fixtures
│   ├── date/               # Timezone-aware date helpers
│   ├── supabase/           # Browser/server clients & env helpers
│   ├── tasks/              # Deadline engine, derived overdue logic, task analytics + tests
│   └── validations/        # Zod schemas
├── proxy.ts                # Next.js 16 session refresh & route guard
└── types/database.ts       # Shared TypeScript interfaces
supabase/migrations/        # PostgreSQL schema & RLS migrations
design-notes.md             # Design tokens, playbook audit, and sign-off notes
```

## Notes

- **Mobile UX**: Responsive layout with a dark header, slide-over drawer, bottom quick-navigation bar (`Home`, `Today`, `Habits`, `Tasks`, `Stats`), and touch-friendly button sizing.
- **Performance**: Auth and data loaders use `React.cache()` with parallel Supabase queries to avoid duplicate round-trips per request.
- **Security**: `GEMINI_API_KEY` stays strictly server-side, and all user tables enforce `auth.uid()` Row Level Security in PostgreSQL.

## Optimization and security implementation

See [the audit and verification report](docs/RELIABILITY-AUDIT.md) for changes, checks, screenshots and remaining limitations. Shared caching is disabled by default; no Memcached provider is configured. Account codes require server-only credentials, migration 004 and the Supabase email OTP template.
