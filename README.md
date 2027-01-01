# Provia CRM

**Every lead, from first message to booking.** A multi-tenant, mobile-first CRM for Pakistani
real-estate agencies — it replaces scattered WhatsApp threads with one pipeline that tracks every
lead from a Meta ad or WhatsApp message through follow-up, site visit and close.

Built around how these agencies actually work: WhatsApp as the primary channel (free `wa.me` links,
no paid API), agents working from their phones in the field, and a black-and-gold "Midnight & Gilt"
look taken from the Provia Properties brand.

![Dashboard](docs/screenshots/dashboard.png)

---

## Screens

### Leads — list and Kanban board
Every lead with its project, qualification and temperature. Filter by stage, project, source or
temperature (filters live in the URL), move several at once, drag across the board, or quick-add.

![Leads list](docs/screenshots/leads-list.png)
![Leads board](docs/screenshots/leads-board.png)

### Lead detail
Everything in one place: the requirement, a stage timeline, notes and activity, one-tap WhatsApp,
and booking the next follow-up or site visit. Marking a visit done turns the lead Hot and locks it.

![Lead detail](docs/screenshots/lead-detail.png)

### Follow-ups
Today, overdue and upcoming on one day-tape, so nothing slips. Complete a follow-up and log the
outcome (Interested / Call back, No answer, Visit booked — which also books the visit on the calendar).

![Follow-ups](docs/screenshots/follow-ups.png)

### Meetings
Site visits and office meetings share one week calendar, with overlaps side by side and a day agenda
on phones.

![Meetings](docs/screenshots/meetings.png)

### Projects — inventory
Each project tracks units available of total (sold is derived), the team working on it, and its lead
count. Owners and managers can add and edit projects.

![Projects](docs/screenshots/projects.png)

### Settings
Your profile, the agency details (owner only), and the team roster with per-member lead counts.

![Settings](docs/screenshots/settings.png)

### Sign in / Create agency
Password or an emailed sign-in link, plus "Create agency" to start a new tenant (you become its owner).

![Sign in](docs/screenshots/login.png)

---

## Features

- **Pipeline** across six stages (New → Contacted → Interested → Visit scheduled, then the terminal Closed won / Closed lost), with a tap-to-filter ruler on the dashboard.
- **Leads** in a list or Kanban board, URL-based filters, bulk "move to stage", drag-and-drop, quick-add, and a ⋯ menu (Details / Edit / Delete).
- **Temperature** as hot / warm / cold flags; a completed site visit makes a lead Hot and locks the temperature.
- **Follow-ups** bucketed into overdue / today / upcoming / done, with a complete-and-log-outcome dialog.
- **Meetings** calendar shared by site visits and office meetings.
- **Projects / inventory** with units and team assignment.
- **Undo** on every change (2-minute window) via a toast.
- **WhatsApp** one-tap contact with a pre-filled message (free `wa.me` link).
- **Auth**: email + password, emailed sign-in link, forgot/reset password, create-agency sign-up.
- **Roles**: owner, manager, agent (see below).
- **Light + dark themes** (dark is the default), a collapsible sidebar, and a **PWA** manifest for install on a phone.

## Roles & access

| Capability | Owner | Manager | Agent |
|---|---|---|---|
| See all agency leads | ✅ | ✅ | own only |
| Create a lead | ✅ | ✅ | ✅ (self-assigned) |
| Assign / reassign to another agent | ✅ | ✅ | ❌ |
| Edit / move / mark leads | ✅ any | ✅ any | own only |
| Delete a lead | ✅ | ✅ | ❌ |
| Add / edit projects | ✅ | ✅ | ❌ |
| Edit own profile | ✅ | ✅ | ✅ |
| Edit the agency | ✅ | ❌ | ❌ |

Visibility is enforced server-side in one place (`canSeeLead`), so an agent cannot reach another
agent's lead even through the REST API.

## Tech stack

- **Next.js** (App Router) + **React** + **TypeScript** (strict)
- **Tailwind CSS** (`@theme inline` tokens) — the "Midnight & Gilt" design system in `DESIGN.md`
- **zod** for input contracts
- **Vitest** (unit) and **Playwright** (end-to-end, desktop + phone)
- Data layer: an in-memory store today, with a **Supabase** schema (tables, RLS, functions) ready in `supabase/`

The code follows a clean architecture: `domain` (pure types/rules) → `application` (use cases) →
`infrastructure` (store, security, seed) → `queries` (read models) → `contracts` (zod) → `server`
(REST + server actions). See `ARCHITECTURE.md`.

## Getting started

```bash
npm install --legacy-peer-deps   # an eslint peer conflict needs this flag
npm run dev                      # http://localhost:3000
```

**Demo login** (in-memory seed data — resets on restart):

- Owner: `owner@pruvia.test`
- Agents: `kamran@`, `zainab@`, `usman@`, `mehwish@pruvia.test`
- Password (all): `pruvia-demo-2026`

## Testing

```bash
npm run typecheck   # tsc --noEmit
npm run test        # Vitest unit tests
npm run test:e2e    # Playwright, desktop + phone
```

Current status: **48 unit tests** and **134 e2e tests** pass; `next build` succeeds.

## Deployment

Set these in the host before deploying (the app refuses to start in production without a secret):

- `SESSION_SECRET` — a long random string that signs the session cookie.
- `APP_ORIGIN` — the public URL, used to build sign-in / password-reset email links.

> The app currently runs on in-memory demo data and logs emails to the server console. Wiring it to
> the `supabase/` schema activates persistent storage, real auth/email, and the row-level security
> that hides teammates' contact details from agents.

## Database

`supabase/` holds the migrations (`0001_init` tables, `0002_rls` policies, `0003_functions` sign-up
RPC, `0004` fix), a demo `seed.sql`, and pgTAP tenancy tests. See `supabase/README.md` for how to
run them and the open questions before connecting the app to Supabase.
