# Pruvia CRM: development plan

**Status:** proposal for review. Nothing here is built yet. The five decisions at the end are yours to make before phase 1 starts.

**Inputs:** `PRODUCT.md` (what the product does), `DESIGN.md` (the Flag Line system), the approved prototypes in `design/`, and `BUILD_PROMPT.md` (stack and data model).

---

## 1. Architecture

### 1.1 The shape in one picture

```
Browser (React)                    Next.js server                           Supabase
───────────────                    ──────────────                           ────────
Pages (Server Components) ──read──▶ queries/      ─────────────────────────▶ Postgres views
Client components ──mutate──▶ server actions ─┐                              (RLS on every table)
External clients ──HTTP──▶ /api/v1 handlers ──┼─▶ use cases ─▶ ports ─▶ repositories ─▶ tables
Cron / webhooks ──▶ Edge Functions ───────────┘      │
                                                      └─▶ domain (pure rules: stage, visit → hot, overdue, budget)
```

**One rule holds it together:** business logic lives in exactly one place, the use cases and the domain. Server actions, REST handlers and Edge Functions are thin doors into the same use cases. Pages never talk to Supabase directly.

### 1.2 Layers, and what each may import

| Layer | Folder | Holds | May import |
|---|---|---|---|
| Domain | `src/server/domain` | Entities and value objects (`Lead`, `Stage`, `Temperature`, `Phone`, `BudgetLakh`, `FollowUp`, `Meeting`), pure rules, domain errors. No framework code. | nothing |
| Application | `src/server/application` | One use case per action (`moveLeadStage`, `markVisitDone`, `completeFollowUp`, `bookMeeting`, …), and port interfaces (`LeadRepository`, `Clock`, `Notifier`). | domain |
| Infrastructure | `src/server/infrastructure` | Supabase repositories that implement the ports, the auth adapter, web push, the clock, generated database types. | application, domain |
| Read side | `src/server/queries` | Read-only queries for screens (lead list with filters, dashboard summary, follow-up buckets, week calendar), backed by Postgres views. | infrastructure (DB client), domain types |
| Interface | `src/app/**/actions.ts`, `src/app/api/v1/**` | Server actions for the web UI and REST route handlers. Each one parses input with zod, builds the request context, calls one use case, and maps the result to a response. | application, contracts |
| Contracts | `src/contracts` | zod schemas and the types derived from them for every input and output, shared by actions, REST handlers and forms. | nothing |
| UI | `src/features/<area>`, `src/components/flagline` | Feature components and hooks, plus the design-system components. | contracts, design system; never `server/*` except through actions and queries |
| Routes | `src/app/(app)/…/page.tsx` | Thin pages: call a query, render feature components. | queries, features |

Lint enforces these boundaries (`eslint-plugin-boundaries`), so a component importing a repository fails CI.

### 1.3 Folder layout

```
src/
  app/
    (auth)/login/page.tsx
    (app)/layout.tsx                 # AppShell, session guard
    (app)/dashboard/page.tsx
    (app)/leads/page.tsx  leads/[id]/page.tsx  leads/new/page.tsx  leads/[id]/edit/page.tsx
    (app)/follow-ups/page.tsx  (app)/meetings/page.tsx
    (app)/templates/page.tsx   (app)/settings/…
    api/v1/…                         # REST handlers (thin)
    actions/…                        # server actions (thin), grouped by area
  contracts/                         # zod schemas: lead.ts, follow-up.ts, meeting.ts, …
  server/
    domain/  application/  infrastructure/  queries/
    context.ts                       # getContext(): { userId, agencyId, role, now }
  features/                          # leads/, lead-detail/, follow-ups/, meetings/, dashboard/, auth/, settings/
  components/flagline/               # design system (StageTape, DayTape, TempMark, Tabs, UndoToast, …)
  lib/                               # format (lakh/crore, time ago, +92), result type, cn()
supabase/
  migrations/  seed.sql  functions/  # Edge Functions: reminders, (later) meta-webhook
tests/
  unit/  integration/  e2e/
```

### 1.4 Rules that apply everywhere

- **Tenancy, enforced twice.** Every use case receives the request context (`agencyId`, `userId`, `role`) and scopes every query by it. Postgres RLS also enforces it, so a bug in one layer can't leak another agency's data. Integration tests prove one agency can't read another's rows.
- **Product rules live in the domain and the database together.** "Visit done makes the lead hot" is both a domain rule (`displayTemperature`) and a generated column or view in Postgres, so the UI, REST and reports agree. The same goes for overdue, the follow-up buckets and the stage history.
- **Results, not exceptions.** Use cases return `Result<T, DomainError>`. Domain errors (`NotFound`, `Forbidden`, `Validation`, `Conflict`) map to form errors in actions and to HTTP 404, 403, 422 and 409 in REST. One error shape: `{ code, message, fields? }`.
- **Undo is a real operation.** Every undoable action (stage move, visit done, complete follow-up, cancel meeting, bulk move) returns an undo token, and the toast calls an `undo<Action>` use case. There is no client-only rollback.
- **Reads and writes are separate.** Pages read through `queries/` (views tuned for the screen); writes go through use cases. After a write, `revalidatePath` or `revalidateTag` refreshes the affected screens; optimistic UI covers the wait.
- **Time:** stored in UTC, shown in `Asia/Karachi`. An injectable `Clock` keeps tests deterministic.
- **Phones:** stored as `92XXXXXXXXXX` through the `Phone` value object. It's the only place parsing happens, and the same code serves the forms, the duplicate check and `wa.me`/`tel:` links.
- **Money:** budgets stored as numeric lakh. The only formatter is `formatLakh` (lakh and crore).

### 1.5 Backend API

- **Web app:** pages read through Server Components calling `queries/` directly (no HTTP hop); mutations use server actions.
- **REST `/api/v1`:** the same use cases, for the future mobile app, integrations and webhooks. Bearer token is the Supabase JWT; JSON in and out; contracts from `src/contracts`; an OpenAPI document generated from the zod schemas (`zod-to-openapi`) at `/api/v1/openapi.json`.
- **Resource map** (built page by page below):

| Area | Endpoints |
|---|---|
| Auth | Supabase Auth directly; `POST /api/v1/agencies` (create agency + owner, transactional RPC) |
| Leads | `GET /leads?stage&project&source&temp&qualified&q&sort&view`, `POST /leads`, `GET /leads/:id`, `PATCH /leads/:id`, `POST /leads/:id/stage`, `POST /leads/bulk/stage`, `POST /leads/:id/visit-done`, `GET /leads/check-phone?phone=` |
| Notes | `GET /leads/:id/notes`, `POST /leads/:id/notes` |
| Activity | `GET /leads/:id/activity` |
| Follow-ups | `GET /follow-ups?bucket=overdue\|today\|upcoming\|done`, `POST /follow-ups`, `POST /follow-ups/:id/complete`, `POST /follow-ups/:id/reopen` |
| Meetings | `GET /meetings?from&to`, `POST /meetings` (returns overlaps), `POST /meetings/:id/done`, `POST /meetings/:id/cancel`, `POST /meetings/:id/restore` |
| Dashboard | `GET /dashboard/summary` (figures, stage counts, today's follow-ups, recent activity) |
| Templates | `GET/POST/PATCH/DELETE /templates`, `POST /templates/:id/render?lead=` |
| Settings | `GET/PATCH /agency`, `GET/POST/PATCH/DELETE /team`, `/project-categories`, `/projects` (with sub-projects and custom fields) |
| Notifications | `GET /notifications`, `POST /notifications/:id/read`, `POST /push-subscriptions` |

---

## 2. Quality gates (every phase, before moving on)

1. **Unit tests** (Vitest) for every domain rule and use case, using in-memory repositories.
2. **Integration tests** against local Supabase (`supabase start`): repositories, views, triggers and RLS, including the cross-agency read test.
3. **E2E** (Playwright): the page's golden path plus one error state, on phone (390px) and desktop (1440px).
4. **Design parity:** side-by-side screenshots against the prototype in `design/`, light and dark, 390px and 1440px: same order, spacing, copy and states. Then an independent design review, as the prototypes had.
5. **Accessibility:** keyboard path, focus after removals and undo, reduced motion, contrast.
6. **CI green:** typecheck, lint (including layer boundaries), tests, build. A Vercel preview per pull request.
7. **A short report:** what works, what isn't done, what wasn't checked.

---

## 3. Phases

Each page phase follows the same order: **contracts → domain and use cases (with tests) → migration and repository changes → queries/views → server actions and REST handlers → UI → E2E and parity check.**

### Phase 0: Decisions and repository (half a day)
- You settle the five decisions in section 4.
- Git repository, `main` branch protection, Vercel and Supabase projects (staging and production), environment variables.

### Phase 1: Foundation (about 4 days)
- Next.js (App Router, TypeScript strict), ESLint with layer boundaries, Prettier, Vitest, Playwright, GitHub Actions CI.
- **Design system:** tokens generated from DESIGN.md into CSS variables and Tailwind; self-hosted Oswald and IBM Plex Sans; theme cookie with no flash; motion tokens and `useReducedMotion`. Build the components every page shares: AppShell (top bar, phone bottom nav), TempMark, ProjectTag, LeadSummary, StageTape, DayTape, Tabs, Panel, SummaryFigures, Field, ChipGroup, Segmented, WhatsAppButton, CallButton, UndoToast, BulkBar, Fab, Dialog and Sheet. A `/dev/components` page shows them all in both themes for review.
- **Backend skeleton:** `Result` type, domain error map, `getContext()`, `Clock`, zod contract conventions, the REST handler wrapper (auth, parse, map errors), OpenAPI generation.
- **Database:** the full schema migration (all tables from BUILD_PROMPT.md), RLS policies, triggers (updated_at, activity log, stage history), the `display_temperature` rule, seed (Pruvia Properties, its three projects, sample team and leads), and generated TypeScript types.
- **Exit:** CI green; the component page matches DESIGN.md in light and dark; RLS tests pass.

### Phase 2: Sign in and create agency (about 2 days), prototype `design/login.html`
- Use cases: `createAgencyWithOwner` (transactional RPC).
- Supabase Auth: password sign-in, email link, password reset.
- Middleware: session refresh, guards on `(app)`, redirect to `/login`.
- REST: `POST /agencies`.
- UI: tabs, inline errors, busy states, the check-your-email panel.

### Phase 3: Leads list and board (about 4 days), prototype `design/leads.html`
- Use cases: `createLead` (quick add), `moveLeadStage`, `bulkMoveStage`, `markVisitDone`, plus their undo use cases.
- Queries: `listLeads(filters, sort)` and `boardLeads(filters)`, with filters in the URL.
- REST: `/leads` endpoints.
- UI: table and board, filters, sort, bulk bar, drag plus Move select, floating Add lead with the quick dialog.

### Phase 4: Lead detail (about 3 days), prototype `design/lead.html`
- Use cases: `addNote`, `setTemperature` (refused after a visit), `scheduleFollowUp`, and `bookMeeting` (shared with phases 6 and 7).
- Queries: `getLead`, `leadActivity`, `leadFollowUps`, `leadMeetings`, `stageHistory`.
- UI: header with the next follow-up, stage tape with reached dates, tabs, side panel, phone bottom bar and sheet.

### Phase 5: Add and edit lead (about 2 days), prototype `design/lead-form.html`
- Use cases: `createLead` (full) and `updateLead`; `checkPhone` for the duplicate warning.
- Validation shared between client and server through the zod contract. Defaults: Non-qualified and Warm.
- UI: fieldsets, chips that clear on a second tap, the lakh/crore readout, the unsaved-changes guard.

### Phase 6: Follow-ups (about 3 days), prototype `design/followups.html`
- Use cases: `completeFollowUp` (outcome required, optional next follow-up, Visit booked needs a date and also creates a meeting), `reopenFollowUp`.
- Queries: follow-up buckets, today's tape, visited leads with nothing booked.
- UI: day tape, visited panel, tabs, complete dialog, schedule dialog.

### Phase 7: Meetings (about 3 days), prototype `design/meetings.html`
- Use cases: `bookMeeting` (returns overlaps), `markMeetingDone` (a visit makes the lead hot), `cancelMeeting` and `restoreMeeting`.
- Queries: week range, day agenda.
- UI: week calendar with lanes, day agenda with the week strip, slot click to book, details dialog.

### Phase 8: Dashboard (about 2 days), prototype `design/dashboard.html`
- Built last among the designed pages because it aggregates the others.
- Query: `dashboardSummary` (a single view; one round trip).
- UI: figures, stage tape driving the list, follow-ups with quick done and Undo, activity.

### Phase 9: WhatsApp templates (design about 1 day, then build about 2 days)
- Prototype and design review first, as for the other screens.
- Build: template CRUD and `renderTemplate(lead)` with `{{name}}`, `{{project}}` and `{{agent}}`. WhatsAppButton gains a template picker.

### Phase 10: Settings (design about 1 day, then build about 3 days)
- Prototype and design review first.
- Build: agency profile; team (owners add agents by email invite through Supabase Auth admin; roles owner, manager and agent); project categories; projects and sub-projects with custom fields; notification preferences.
- Role checks live in the use cases and in RLS.

### Phase 11: Reminders and notifications (about 2 days)
- An Edge Function every 15 minutes finds follow-ups due within the hour, writes `notifications` and sends web push.
- Push subscriptions, a notifications bell in the top bar, and the phone "More" menu (Templates, Settings, Notifications, Sign out).

### Phase 12: PWA, hardening and launch (about 2 days)
- Manifest and offline shell, a Lighthouse pass (PWA installable, mobile performance 90 or above), an accessibility audit, error monitoring (Sentry or Vercel), and backups.
- Production deploy, then the post-deployment checklist from your original plan.

**Rough total:** about 6 to 7 weeks for one developer working with Claude Code, including the two design rounds.

---

## 4. Decisions for you

1. **REST API now or later?** Recommended: build `/api/v1` alongside each page from the start, since it is thin once the use cases exist and keeps a future mobile app and Meta Ads webhook cheap. The alternative is server actions only for now, adding REST when a second client appears, which saves about 15% of build time.
2. **Agent invites:** email invite links (recommended, via Supabase Auth), or owners set a temporary password?
3. **Who can see which leads:** agents see only their own assigned leads and managers and owners see all (recommended), or everyone in the agency sees everything?
4. **Hosting regions:** Supabase in Singapore or Mumbai (closest to Karachi) and Vercel functions in the same region. Confirm, or name another.
5. **Environments:** staging plus production (recommended), or production only to start?

---

## 5. Not in this plan

These are roadmap items from your original plan and don't block anything above, though the schema leaves room for them:
- CSV import
- reports
- the WhatsApp Business API
- documents
- Urdu
- commissions
- Meta Ads auto-import
- inventory
- payments
- client portal
- AI scoring
- marketplace
