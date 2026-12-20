> Current account-code/cache deployment instructions and verification: [ACCOUNT-CODE-AND-CACHE.md](ACCOUNT-CODE-AND-CACHE.md) and [RELIABILITY-AUDIT.md](RELIABILITY-AUDIT.md). These supersede the earlier implementation status below.

# AXIS deployment audit and release gates

Status: NOT READY FOR PRODUCTION. No deployment or database mutation performed.

## Repository audit

Next.js 16 App Router with React 19, server actions, Supabase SSR cookies, and four API routes (three AI endpoints and export). PostgreSQL schema is defined in migrations 001 and 002. All application tables enable RLS; actions obtain the user from Supabase rather than accepting a caller's user ID. Data loaders use request-scoped React cache. Gemini is optional and called by server routes. npm lockfile is present; no prior hosting configuration was found. Existing user edits were preserved.

Identified critical gaps: anonymous AI parsing, no shared AI rate limit, child-update policies lacking parent ownership checks, category ownership checks missing, provider requests without a timeout, and CSV formula injection. This change addresses these in source and migration 003. Migration 003 must be applied before enabling AI; quota errors fail closed with 503. Quota is shared across all AI endpoints: 30 requests per user per fixed UTC hour. Supabase Auth's provider-level limits still need configuration and verification.

## Validation performed

- TypeScript: passed (`npm run typecheck`).
- Unit tests: 20 passed in five files, including four new mocked AI authorization tests.
- ESLint: zero errors, two existing React Hook Form compiler warnings.
- Diff whitespace check: passed.
- Production build: blocked by Turbopack worker port binding (`Operation not permitted`), including an elevated retry. No successful build is claimed.
- Database migration and live RLS tests: NOT executed.
- Auth lifecycle, browser workflows, Gemini connectivity, domain, HTTPS and production smoke tests: NOT verified.

## Configuration

Use `.env.example` for required public Supabase URL and publishable/anonymous key. Never use a service-role key in a public variable. Gemini key and optional model name belong only in server environment settings. Core tracking does not require a service-role key; the optional account-code feature requires a server-only service-role key. Existing local credentials were not replaced or printed. Environment files are ignored except `.env.example`.

Vercel configuration uses repository root, Next.js, `npm ci`, and `npm run build`. Node 22 is declared in package.json and .nvmrc; local checks do not establish compatibility on that exact runtime. Self-hosted startup is `npm start` after a successful build. Public environment values are compiled into client bundles, so rebuild after changing them.

## Remaining blockers

- Password recovery and email confirmation callback flows require implementation and end-to-end testing.
- Database loaders now propagate errors and page through records. Large-account memory consumption and consistency during concurrent offset-page mutations still require staging validation.
- Multi-step habit/task writes are not atomic; retries can duplicate creates and partial failures can omit reminders/history. Transactional RPCs and idempotency require implementation and concurrency tests.
- Migration 003 strengthens future writes but does not audit or repair existing cross-owner references. Inspect existing data without deleting records.
- Existing delete cascades remove habit logs; confirm required historical retention semantics.
- AI provider JSON still needs stricter schema validation. Timeout/network errors fall back, but malformed provider JSON currently produces a generic error.
- Full user isolation and RLS behavior require two restricted test accounts against a staging copy of the schema. Mocked authorization tests do not establish database security.
- No complete browser, CRUD, session-expiry, recovery, historical-calendar, DST or concurrency test suite exists.
- No live hosting project or domain was selected or verified. No production URL exists from this work.

## Required release sequence

1. Resolve remaining application blockers and obtain a passing build on Node 22 in an environment permitting Turbopack worker ports.
2. In a staging Supabase project, apply migrations 001 and 002 only if not already recorded, then 003. Do not rerun existing migrations blindly. Migration 003 is transactional and does not delete user records.
3. With two ordinary authenticated accounts, test all CRUD operations and direct database calls: foreign-user selects must return no records; inserts and updates referencing another user's habit, task or category must fail. Test quota concurrency, the 31st call, and next-hour reset. Verify anonymous quota RPC execution is denied.
4. Complete auth registration, confirmation, login, logout, recovery, session refresh and expiry tests; verify all module workflows and failure cases.
5. Import the repository into the intended Vercel account with root `.` and set production environment variables. Deploy only after checks pass.
6. Add the actual domain in Vercel; copy the DNS records shown for that project into your DNS provider. Do not guess records. Confirm certificate issuance and HTTPS resolution.
7. Set Supabase Auth Site URL to the final HTTPS origin and allow only the actual callback/recovery URLs implemented by the application. Verify redirect destinations end to end.
8. Back up production and review staging results before applying migration 003 to production. Coordinate its deployment before the new AI routes.
9. Smoke-test production with a restricted account: login, create/edit/log habits, tasks/subtasks, historical dates, analytics, exports and AI failure behavior. Inspect server logs without logging tokens or personal records.

Use hosting request/error logs initially; decide on additional monitoring after operational requirements are established. Do not disable the ownership or quota protections to resolve rollout errors.
