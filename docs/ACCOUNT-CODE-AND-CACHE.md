# Account-code and cache deployment

No production migration or deployment has been performed. Password authentication remains available. No Memcached provider is configured (confirmed by the owner), so `AXIS_CACHE_PROVIDER=none` is the supported default and every read goes to Supabase with request-scoped deduplication.

## Account code

1. Back up and validate in staging first. Apply migrations 001–003 only if not already recorded, then review/apply `004_account_access_codes.sql`. Do not rerun earlier migrations blindly.
2. Set `SUPABASE_SERVICE_ROLE_KEY` and `ACCOUNT_CODE_ENCRYPTION_KEY` **server-side only**. Generate the latter as 32 cryptographically random bytes, encoded as 64 hexadecimal characters, using your secret manager. Never prefix either with `NEXT_PUBLIC_`, put them in browser storage, or commit them.
3. In Supabase Auth, enable email OTP and configure the Magic Link email template to display `{{ .Token }}` instead of a clickable confirmation link. Keep the existing signup confirmation template separately configured. Use a functioning SMTP provider and review Supabase's email rate limits. This implementation accepts 6–10 numeric OTP digits. See [Supabase signInWithOtp](https://supabase.com/docs/reference/javascript/auth-signinwithotp) and [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp).
4. Redeploy. With a staging account: set `0027`, reveal, hide/copy, rotate, disable; verify old pending challenges cannot be used after rotation/disable. Test the complete email-delivery flow and unchanged password sign-in before release.

The account code is a string of four ASCII digits. Node's AES-256-GCM encrypts it with a new 12-byte nonce and account-bound additional authenticated data. The key stays in server environment configuration. A versioned representation is stored in a dedicated table, excluded from profile/settings/export payloads. Generation uses `crypto.randomInt`. Comparison uses `timingSafeEqual` after format validation.

Every management operation requires a fresh password verification of the current authenticated user in an isolated client. Its temporary session is signed out locally and never written to browser cookies. Set/rotation/disable and the corresponding audit event are atomic in PostgreSQL. Reveal requires reauthentication and audit recording; the UI hides revealed codes after 30 seconds or window blur. Password-only reauthentication assumes the existing password-based Axis account model; introducing MFA requires a separate assurance-level policy review.

Login verifies the email/code server-side, requests Supabase OTP with `shouldCreateUser:false`, and creates an opaque, ten-minute, HttpOnly, SameSite=Strict challenge cookie (Secure in production). Only `verifyOtp` creates a browser session. Challenges are consumed once, bound to account and code version, and checked for expiry. A failed OTP requires restarting the code flow. Existing password login is unchanged. Email OTP remains an independent credential supported by Supabase itself; the PIN is never a standalone credential.

Durable PostgreSQL limits reserve attempts before credential work: five per account and thirty per source per 15 minutes, independently for login, OTP and management. The source bucket is reserved first. Blocked requests stay blocked until the window expires. Vercel's platform `x-vercel-forwarded-for` supplies source identity; outside Vercel, requests share a conservative `local` bucket rather than trusting arbitrary headers. If deploying behind a different trusted proxy, explicitly adapt that policy. See [Vercel request headers](https://vercel.com/docs/headers/request-headers). Email/IP bucket identifiers are keyed digests. Responses do not distinguish absent accounts, wrong codes or lockouts. Audits contain event type, optional user ID and timestamp, never codes/passwords/tokens.

Browser roles have neither table privileges nor execution privileges on the security RPCs. RLS is enabled with no browser policies. Only the service role can access encrypted records, attempts, audits or challenges. Treat service-role key compromise as a privileged incident.

Schedule maintenance through your existing trusted database scheduler: delete expired challenges, attempt buckets whose window is older than one day, and audit events older than your retention requirement (e.g. 90 days). Never delete active attempt buckets to resolve a lockout. No maintenance task is installed automatically. Retain the encryption key securely; changing it without migrating encrypted rows makes old codes unusable. Password reauthentication can replace them. A planned key rotation needs a separately reviewed re-encryption procedure.

## Memcached

The adapter uses `@platformatic/memcached` (Node >=22.12), Memcached >=1.6 **meta protocol**, TLS certificate validation and either mutual TLS or ASCII authfile credentials. It does **not** support binary SASL-only services. Verify the actual service's protocol/auth mode before choosing it. References: [client documentation](https://www.npmjs.com/package/@platformatic/memcached), [Memcached TLS](https://docs.memcached.org/features/tls/).

Before enabling, verify from the deployed Vercel Node runtime: private routing, DNS, CA/hostname validation, client authentication, provider connection limits, cold starts, concurrent reads, and reconnect/failure behavior. A TLS URL alone does not establish private reachability. No provider or Vercel private networking configuration has been supplied; these checks are outstanding. Do not expose an unauthenticated public endpoint. Redis is not used as a replacement.

Apply `005_read_model_versions.sql` before opting into caching. Set:

- `AXIS_CACHE_PROVIDER=memcached`
- `AXIS_CACHE_NAMESPACE`: unique project/environment namespace, separate for each preview
- `MEMCACHED_URL=memcacheds://host:port`
- `MEMCACHED_USERNAME` + `MEMCACHED_PASSWORD` for ASCII authfile authentication, **or** `MEMCACHED_CLIENT_CERT` + `MEMCACHED_CLIENT_KEY` for mutual TLS
- `MEMCACHED_CA` if the endpoint uses a private CA
- `AXIS_CACHE_TTL_SECONDS=30` (clamped to 15–60 seconds)

Only the dashboard workspace read model opts into shared caching. Authentication identity, settings, PINs, verification results, security sessions and tokens never enter the cache. Entries over 512 KB bypass writes. Other screens and task data retain direct Supabase reads. Namespace keys are `axis:v1:{environment}:{authenticatedUserId}:{resource}:{queryHash}`; the hash includes the durable version and current local day. The user ID is derived inside the server cache boundary.

Each relevant mutation changes the owner's resource version in the same database transaction. A read first checks its current version under RLS; old cache entries become unreachable and expire naturally. Failed writes roll back invalidation. Concurrent old readers only populate old-version keys. Settings/profile changes invalidate both resource versions. No global flush is used. Existing route revalidation remains. Missing versions/migrations or cache errors cause direct reads, not application failure.

Connections reuse one client per warm runtime; connect budget is 200 ms and each operation has a 250 ms budget. Pending operations are capped at 64. On failure, the client is quarantined while it drains/closes; no unbounded replacement sockets are opened if a provider stalls. There is a five-second retry backoff and no local data-cache fallback. Latency, reconnect behavior and connection counts still require testing against a real provider.

## Observability and local checks

`AXIS_METRICS=1` emits structured server timings for auth, identity/workspace/task queries, loader totals, server AI analytics calculations, cache reads/writes, hits, misses and failures. No identities, values or keys are logged. Client-rendered analytics are not measured by these server metrics. Pipe sanitized JSON lines to `node scripts/summarize-metrics.mjs`; it reports p50 and p95 only when at least 20 timing samples exist for p95.

Use Node 22: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. `npm test` includes embedded PostgreSQL tests with PGlite and stubbed legacy tables, not a connection to your Supabase project. After `npm start -- --port 3002`, run `node scripts/check-icons.mjs http://localhost:3002` to verify production metadata and exact asset responses.

For isolated layout checks alongside an existing dev server: `AXIS_PREVIEW=1 NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co npm run dev -- --port 3001`. This uses `.next-preview` and an intentionally unconfigured workspace. It is not an authenticated end-to-end test.
