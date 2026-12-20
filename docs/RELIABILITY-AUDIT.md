# Axis implementation and verification report

Work is on `feat/axis-reliability-refinement`. The initial worktree was clean; changes remain uncommitted. No existing user records, production migrations, environment credentials, deployment or DNS were modified. No production-readiness claim is made.

## Prioritized findings

| Severity | Problem / root cause | Modules | Implemented change | Risk / limit |
| --- | --- | --- | --- | --- |
| High | Query failures appeared as empty successful data | Workspace/tasks | Explicit errors and workspace retry boundary | Service outages now show an error instead of misleading empty analytics |
| High | One-response queries could truncate growing history | Workspace/tasks | Explicit projections and stable ordered pagination for logs, habits, reminders, reviews, tasks/categories/subtasks/history | Full analytics still uses memory proportional to account history; offset pages are not a transactional snapshot |
| Medium | Date filters applied after fetching all history | Workspace | Inclusive database bounds; Today fetches only its local date | Full history retained for analytics/streak consumers |
| Medium | Settings, Tasks and landing loaded unused habit history | Pages/identity loader | Request-scoped identity loader; landing auth-only; Habits skips logs | Shell and preferences share an identity request |
| Medium | Task reminders/history loaded on screens that never use them | Tasks/analytics/dashboard/calendar/reviews/AI | Details opt-in; subtasks retained to preserve progress calculations | Task manager still retrieves all tasks via database pages; no user-facing task page controls added |
| High | Four-digit code could not safely act as a sole credential | New security actions/UI/migration 004 | Encrypted account-bound code, password reauth, durable limits, independent Supabase email OTP and one-use challenge | Requires migration, secrets, email template and staging email validation |
| High | Cache invalidation can be lost during provider outages or stale in-flight reads | Cache service/migration 005 | Database resource versions change with mutations; authenticated version-scoped keys | Migration/provider validation required before shared caching is enabled |
| Medium | Related habit/task mutation failures were ignored | Habit/task actions | Explicit partial-save errors plus revalidation | Existing multi-step writes still are not atomic; retry/idempotency work remains |
| Medium | Login accepted an unvalidated redirect destination | Login | Restrict destinations to local paths without slash/backslash ambiguity or controls | Password flow remains unchanged |
| Medium | Refreshed auth cookies lost on proxy redirects | Proxy | Copy refreshed cookies to redirect responses | Live expiry/refresh journey still needs staging validation |
| Medium | Loading state could stick after network exceptions | Login/settings | `try/finally`, explicit failures; theme applied only after successful save | Live persisted preferences not exercised |
| Medium | Cobalt/white small text measured 4.07:1 | Buttons/calendar/badges | Existing darker cobalt shade for filled text controls; accent remains #4A75F5 | Empty-state browser checks do not cover every populated status combination |
| Medium | Analytics tabs lacked arrow-key navigation | Tabs | Roving focus, ArrowLeft/Right/Home/End, panel labelling | ArrowRight flow verified in browser |
| Low | Default ICO remained alongside correct Axis PNG | App metadata/assets | ICO at 16/32/48, Apple icon, manifest and 192/512 icons from existing mark | Built HTML and served bytes verified |
| Low | Typography and brand class values were scattered | Theme/components | Newsreader headings/auth titles, Geist controls, centralized cobalt classes | No application redesign; existing rail retained |

## Architecture

Browser → authenticated Next.js actions/loaders → Supabase with RLS. The account-code service uses a separately guarded service-role client only for its dedicated security tables/RPCs. Password authentication and all existing tracking tables remain.

The dashboard can opt into `readUserCache` → current resource version under RLS → TLS/authenticated Memcached → direct loader on a miss/failure. User identity and preferences always come from the current request. Other reads remain direct. No Redis or in-memory data-cache substitute was added.

The owner confirmed no Memcached provider exists. Shared caching therefore defaults to **disabled**. TTL is 30 seconds (configurable 15–60); entries larger than 512 KB bypass writes. Durable version triggers cover habit/log/reminder/review, task/category/subtask/reminder/deadline-history, and profile/settings changes. Next.js route revalidation remains in the actions. See [deployment and security design](ACCOUNT-CODE-AND-CACHE.md) for keys, credentials, connection bounds and exact provider limitations.

## Verification evidence

- Node **22.23.2** used for clean `npm ci`, typecheck, lint, tests and production build. Existing Node 22 configuration preserved.
- `npm ci`: passed, zero reported vulnerabilities. npm emitted existing ESLint 10/plugin peer-range warnings; no force/legacy-peer-deps flags used.
- `npm run typecheck`: passed.
- `npm run lint`: passed with two existing React Hook Form/React Compiler warnings. The isolated `.next-preview` output is excluded like `.next`; an intermediate lint run included generated output before this configuration was added.
- `npm test`: **50 tests across 11 files passed**. Added cache hit/miss/expiry/outage/version isolation, code format/leading zeros/generation/owner binding, reauthentication, rotation/disable, OTP gating, challenge/account/version checks, query bounds, identity-only loading and pagination tests.
- PGlite tests execute new migrations against PostgreSQL with stubbed legacy tables. They exercise attempt reservation/window expiry, browser privilege denial, account code rotation/auditing, one-use challenge deletion, RLS-scoped versions, transactional invalidation and account deletion. They do not establish the complete deployed Supabase schema's RLS behavior or real SMTP delivery.
- `npm run build`: passed with the production route table, including icon/Apple/manifest routes.
- `scripts/check-icons.mjs`: production login HTML contains all icon/manifest links; five served assets returned HTTP 200, image MIME types and bytes identical to intended files. Manifest contains Axis name and both sizes.
- Browser: configured `/settings` redirects an anonymous visitor to `/login`; account-code toggle works; Analytics ArrowRight selects the Tasks panel using real keyboard input.
- Isolated unconfigured preview: visited Dashboard, Today, Habits, Tasks, Calendar, Analytics, AI Insights, Reviews and Settings. These are **empty-data layout checks**, not authenticated CRUD tests.
- Settings reviewed at 360, 768, 1024 and 1440 px, light/dark media and reduced-motion emulation. Contrast issues observed on buttons/calendar were corrected and rechecked. Automated overlap reports during viewport changes were inspected against screenshots; the desktop layout is separated correctly. Mobile fixed navigation can temporarily cover scroll content, which remains reachable by scrolling; content has bottom padding.

Screenshots (local, generated by Reticle):

- [360px Settings](../.reticle/visual/axis-final-settings-360.png)
- [768px Settings](../.reticle/visual/axis-final-settings-768.png)
- [1024px Settings](../.reticle/visual/axis-final-settings-1024.png)
- [1440px Settings](../.reticle/visual/axis-final-settings-1440.png)
- [Mobile login](../.reticle/visual/axis-login-360.png) (captured before final heading/contrast refinement)

## Performance evidence and limits

No representative authenticated dataset or Memcached deployment was available. **No valid before/after latency comparison, cache hit-rate benchmark, or p50/p95 improvement is claimed.** Timings of unit tests/builds are not application performance measurements.

The reduction in requested data is structural and testable: Settings/Tasks no longer request habit history; Today applies its date range in Supabase; non-task-manager screens omit task reminders/history. History pagination fixes completeness and can increase query count on large accounts. `AXIS_METRICS=1` and `scripts/summarize-metrics.mjs` provide measurement hooks; collect representative staging workloads before deciding whether caching improves latency.

## Release steps and unresolved issues

1. Follow [ACCOUNT-CODE-AND-CACHE.md](ACCOUNT-CODE-AND-CACHE.md): apply new migrations in staging, configure server-only secrets, customize Supabase OTP email template, verify SMTP and the full account-code/password journeys. No production migration was run.
2. Before enabling Memcached, select a provider with compatible meta protocol and TLS/client authentication and establish private Vercel connectivity. Provider compatibility, production connection limits, failure latency and real cache performance remain unverified.
3. Existing multi-step task/habit writes can partially save. They now report related-write failures, but transactional RPCs/idempotency are still needed to guarantee atomic history/reminder updates. Existing subtask add/delete progress persistence and UTC deadline interpretation also need separate regression work; this patch preserves their calculation semantics rather than declaring them fixed.
4. Full signup confirmation/password recovery, authenticated CRUD, session refresh/expiry, populated calendar/custom-range/DST behavior, export contents and AI grounding across two restricted staging accounts remain unverified. Existing unit tests cover only their listed cases.
5. User-facing task pagination/virtualization and a consistent snapshot strategy for very large/concurrently changing history remain future work. Data is not deliberately capped or discarded.
6. Existing cascaded habit deletion removes logs; no retention policy was changed. Agree on retention behavior before changing these destructive user actions.
7. No Vercel deployment or production telemetry was accessed. These infrastructure and journey checks are required before release.

## Files

Added: security actions and helpers/tests; account-code login and Settings components; cache abstraction/adapter/keys/user boundary/tests; data projections/pagination/tests; metrics helpers; migrations 004/005; workspace error boundary; manifest/Apple/home-screen icons; icon build/verification and metrics scripts; deployment/report documents.

Modified: workspace/task loaders and calling pages; habit/task actions; login/signup; proxy redirects; global theme/font layout; shared UI and brand classes across feature components; Settings errors/export links; dependency manifest/lockfile; preview/lint/TypeScript configuration; environment example, README and deployment/design notes. The ICO was replaced; the source Axis PNG and logo component were preserved. No source files were removed. `.reticle/` contains local verification artifacts, with no SDK dependency added.
