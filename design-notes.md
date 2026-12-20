# Axis — Design & Enhancement Notes

Structured record following the **Design Enhancement Playbook** (Phases 0–10) and **Project Enhancement Playbook**.

## Phase 0 — Ground in the Subject
- **Product / subject**: Axis is a personal habit and deadline tracking system that separates recurring daily consistency from one-time deadline-driven tasks.
- **Audience**: Students, developers, and self-directed professionals tracking study hours, projects, workouts, and deadlines on desktop and mobile.
- **Primary job**: Open the app and within one minute know what is scheduled today, what is overdue, and how recent execution compares against prior weeks and months.
- **Vocabulary**: axis, streak, scheduled day, rest day, partial, skip, target vs actual, deadline, overdue, on-time rate, heatmap, review.

## Phase 1 — Audit for Generated-Looking Tells
| # | Tell | Status | Resolution / Justification |
|---|---|---|---|
| 1 | Purple gradients | Clear | No decorative gradient washes; flat solid surfaces with `#4A75F5` cobalt accent. |
| 2 | Lucide icons everywhere | Clear | Single consistent icon set (`lucide-react`), used strictly for nav items, actions, and prompt meaning. |
| 3 | Sparkle icons | Fixed | Replaced all `Sparkles` icons in `app-shell.tsx`, `page.tsx`, `ai-insights-client.tsx`, `habit-form-dialog.tsx`, and `task-form-dialog.tsx` with `MessageSquareText` and `Gauge`. |
| 4 | Three cards in a row | Clear | Dashboards vary column grids by data importance (4 KPIs, 7/5 asymmetric trend + streaks, 12-col calendar + inspector). |
| 5 | Bento grids | Clear | Standard structured grids and tables; no ornamental mosaic layout. |
| 6 | Glass cards | Clear | Solid card surfaces (`#FFFFFF` / `#111318`) with single-pixel borders. |
| 7 | Glowing orbs | Clear | None present. |
| 8 | Colour stripe on cards | Clear | Only the active navigation item uses a 2px `#4A75F5` left indicator to communicate current route. |
| 9 | Inter or Geist as only font | Justified | `Geist` + `Geist Mono` (strictly for tags/IDs/code) kept for crisp tabular telemetry readability without adding font payload. |
| 10 | Emojis in headings | Clear | Plain text headings throughout. |
| 11 | Em dashes everywhere | Clear | Avoided in new UI copy; retained only in brand metadata title separator. |
| 12 | Three pricing tiers | Clear | Not applicable (no pricing section). |
| 13 | Fake testimonials | Clear | None present. |
| 14 | Dot-grid backgrounds | Clear | Clean solid canvas. |
| 15 | Hover animations on everything | Clear | Hover/press feedback scoped to interactive controls (`Button`, nav links, prompt buttons). |
| 16 | Default framework tab title | Fixed | Added `%s | Axis` template in `src/app/layout.tsx` and specific `metadata` title/description on all 9 app routes. |
| 17 | Default favicon | Clear | Replaced with extracted `src/app/icon.png` from the real Axis brand mark. |
| 18 | Lorem ipsum / placeholder copy | Clear | Only email input hint `you@example.com` in login/signup forms; no live placeholder text. |

## Phase 2 — Design Plan & Tokens
- **Color (`src/app/globals.css`)**:
  - Brand accent: `Axis Cobalt` `#4A75F5` (hover `#335EE0` light / `#5C84FF` dark), matched to the `AX` brand mark.
  - Navigation rail: `Ink Black` `#000000` (user-specified persistent rail).
  - Surfaces: `Paper Canvas` `#F6F7F9` / `Pure Surface` `#FFFFFF` (light); `Obsidian` `#090A0D` / `Graphite` `#111318` (dark).
  - Borders: `#E3E6EC` (light) / `#232732` (dark).
- **Type**: `Geist` for display, body, and controls; `Geist Mono` reserved for code, tags, and env keys; `tabular-nums` on all metrics, streaks, percentages, and dates; `text-wrap: balance` on `h1–h3`, `text-wrap: pretty` on `p`.
- **Boldness in one place**: The black left rail with the `#4A75F5` active edge indicator + the cobalt `AX` logo system. Everything else stays calm and disciplined.

## Phase 6 — Motion & Microinteractions
- **Single easing curve**: `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Button press**: `active:scale-[0.97]` at `150ms` in `src/components/ui/button.tsx` (interruptible, CSS-only).
- **AI Insights**: `axis-msg-in` (`240ms`) message/prompt reveal and `axis-dot-pulse` (`1.2s`) thinking indicator.
- **Reduced motion**: Global `@media (prefers-reduced-motion: reduce)` rule in `src/app/globals.css` collapses durations cleanly.

## Phase 7 — Tools Justified
- Zero new animation or UI dependencies added. All microinteractions use native CSS transitions/keyframes to keep bundle size lean.

## Phase 9 — Quality Floor Notes
- **What worked**: Removing duplicate `auth.getUser()` calls via `React.cache()`, adding `text-wrap` rules, removing sparkle tells, and adding per-route metadata titles.
- **What was removed**: Decorative `Sparkles` icons, template arrow subtitles, and redundant full-workspace fetches in `AppGroupLayout`.
- **What remains unverified**: Live multi-viewport visual screenshots (`360px / 768px / 1024px / 1440px`) and keyboard-only walkthrough in Chrome (remote debugging port is not active in this environment).

## Phase 10 — Sign-off Sheet
| Phase | Done | Notes |
|---|---|---|
| 0 Subject, audience, job | [x] | Recorded above. |
| 1 Audit table clear | [x] | All 18 tells audited; Tell #3 and #16 fixed. |
| 2 Design plan written | [x] | Anchored in `#4A75F5` + `#000000` rail. |
| 3 Plan reviewed against brief | [x] | Preserves habit/task separation and existing architecture. |
| 4 Build with tokens | [x] | Centralized in `src/app/globals.css`. |
| 5 Refinement fixes applied | [x] | Specific fixes applied; `text-wrap` and icons tightened. |
| 6 Motion and microinteractions | [x] | CSS-only press feedback, AI Insights reveal, reduced-motion safe. |
| 7 Tools justified | [x] | Zero extra dependencies added. |
| 8 Copy reviewed | [x] | Active voice, plain labels, strict AI scope message. |
| 9 Quality floor passed (code) | [x] | Tests, lint, and build pass; visual screenshot check pending Chrome remote debug. |

## Current refinement

Newsreader now supplies page headings and authentication titles via `next/font/google`; Geist remains the body/control face. Cobalt `#4A75F5` remains the accent. White-on-cobalt small text measured 4.07:1, so filled action buttons, badges and selected calendar dates use the existing darker cobalt shade `#335EE0`. The favicon ICO and mobile icons now derive from the existing `src/app/icon.png` mark. See the reliability report for rendered checks; older verification notes above describe the earlier work.
