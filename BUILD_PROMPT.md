# Build prompt: Pruvia CRM frontend

Paste everything below the line into Claude Code, opened in this folder. Build one phase at a time and check each one before starting the next (phases are at the end).

---

You are building **Pruvia CRM**, a multi-tenant real-estate CRM for Pakistani agencies, as a production Next.js app. The design is finished and approved. Your job is to rebuild it faithfully as a real app, not to redesign it.

## Read these first, in this order

1. `PRODUCT.md`: who uses it, what it does, the product rules. It is the source of product truth.
2. `DESIGN.md`: the visual system ("Flag Line"). Its YAML front matter holds every token; its prose holds the named rules. Treat both as law.
3. The approved prototypes in `design/`. Open each one in a browser, in light and dark, at 390px and 1440px wide:
   - `design/login.html`: sign in, email link, forgot password, create agency (`#create`)
   - `design/dashboard.html`: today's figures, pipeline tape, stage list, follow-ups, activity
   - `design/leads.html`: list (table) and board (Kanban), filters, bulk move, add lead
   - `design/followups.html`: day tape, visited-with-nothing-booked panel, four tabs, complete dialog
   - `design/meetings.html`: week calendar on an hour tape, day agenda with week strip, book meeting
   - `design/lead.html`: lead detail (`?id=`), stage tape with reached dates, tabs, actions, notes
   - `design/lead-form.html`: add and edit lead (`?id=` to edit), requirements, budget in lakh, duplicate check

The prototypes are the pixel and behaviour reference: layout, spacing, copy, states, keyboard behaviour and motion. Lift their markup and CSS where it fits, but rebuild it as React components on real data. Their sample data, fixed clock ("1:30 pm, Friday 25 December 2026") and "Sample data" notes are prototype-only: do not ship them.

## Stack (decided; do not substitute)

- Next.js 14+ App Router, TypeScript (strict), React Server Components by default, Client Components only where there is interaction.
- Tailwind CSS. Use shadcn/ui only as unstyled behaviour (Dialog, Select, Tabs, Toast, Checkbox), restyled entirely to DESIGN.md. No default shadcn look may survive: no shadows, no zinc and slate greys, no pill buttons.
- Supabase: Postgres, Auth, Row Level Security for multi-tenancy, Realtime optional. Use `@supabase/ssr` for server and browser clients.
- Fonts through `next/font/google`, self-hosted: Oswald (500, 600) and IBM Plex Sans (400, 500, 600).
- PWA: manifest named "Pruvia CRM", theme colour `#0c93e7`, installable, offline shell only (no offline data). Use `@serwist/next` or next-pwa.
- Hosting: Vercel. Environment: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never commit keys.
- Icons: inline SVG components, copied from the prototypes (flag, clock, check, phone, chat, building, people, pin, chevrons). No icon font, no emoji.

## Design system implementation

- **Tokens:** generate CSS variables from DESIGN.md's front matter into `app/globals.css`. Light values sit on `:root` and dark values on `:root[data-theme=dark]`, using exactly the names the prototypes use (`--ground --surface --ink --muted --line --control --action --onaction --hot --warm --cold --pin --error --ease`). Map them in `tailwind.config.ts` (`bg-ground`, `text-ink`, `border-line` and so on). Do not use raw hex in components.
- **Theme:** a "Dark / Light" button in the top bar, as in the prototypes. Default to `prefers-color-scheme`, persist the choice in a cookie so server rendering doesn't flash, and switch with a View Transition crossfade (skipped under reduced motion).
- **Named rules you must enforce:** Tape Colour (pink, orange and blue only ever mean lead temperature, always as flag plus word), Ink Overdue (overdue is ink weight 600 plus the clock icon, never a colour; the overdue row's WhatsApp button is filled), Blue Acts (Action Blue only for actions, focus and current location), Focus Pin (the lime pin marks one thing: the listed stage, the chosen day, or now), Flat Ground (no shadows; depth comes from tone and 1px rules), Numeral (Oswald only for counts, page titles and the wordmark).
- **Every lead shown anywhere** carries temperature (flag plus word), project tag, and Qualified or Non-qualified, plus "Visit done" when true.
- Controls are at least 44px, with a visible 2px Action Blue focus ring, sentence case, and no trailing periods on labels.
- **Motion:** one ease `cubic-bezier(.16,1,.3,1)`. Durations as DESIGN.md "Motion" says: pin glide 420ms, FLIP reorders 320–340ms, count roll 320–360ms (clamp progress to 0..1), entrances fade and rise 6px with a 40ms stagger capped at 6, using a `backwards` fill. Paging moves only what changes (the hour tape and gridlines stay still). A moving card is raised above its neighbours. Under `prefers-reduced-motion`: positions jump, no stagger, opacity-only 120ms fades, no press scale, and toasts fade without rising. Animate only transform, opacity and colour.

### Shared components to build first (`components/flagline/`)

`AppShell` (top bar with wordmark, nav, theme button and page action; on phones under 760px a fixed 5-item bottom nav: Dashboard, Leads, Follow-ups, Meetings, More), `TempMark`, `ProjectTag`, `LeadSummary` (name, temperature, project, qualification, visit done), `StageTape` (six stage ticks with Oswald counts, a ruled tick strip and the gliding lime pin; roving tabindex with arrow keys, Home and End), `DayTape` (9 am–9 pm ruler, temperature flags staked at times, alternating two heights when closer than 30px, 44px hit areas, past shaded, pin at now), `Tabs` (sliding Action Blue indicator, Oswald counts, short labels on phones), `Panel`, `SummaryFigures`, `WhatsAppButton` (`https://wa.me/92XXXXXXXXXX?text=…` built from the lead's phone, falling back to no number; filled when urgent), `CallButton` (`tel:+92…`), `UndoToast` (6s, one at a time, with Undo), `BulkBar`, `Fab`, a `Dialog` style, `Field` (label above, error below with icon, `aria-invalid`, `aria-describedby`), `ChipGroup` (radio chips), `Segmented` (List/Board, Week/Day), `useFlip`, `useCountRoll` and `useReducedMotion` hooks.

## Data model (Supabase migrations in `supabase/migrations/`)

Every table except `agencies` has `agency_id uuid not null references agencies` and RLS: users can only see and change rows of the agency in their profile. Add `created_at` and `updated_at` triggers.

- `agencies`: id, name, phone, created_at.
- `profiles`: id (= auth.users.id), agency_id, full_name, phone, role (`owner | manager | agent`).
- `project_categories` and `projects`: id, agency_id, category_id, parent_id (sub-projects), name, `custom_fields jsonb` (per-user custom data is set in Settings, per PRODUCT.md). Seed Pruvia's three: Chapal Courtyard 3, Arabian Park View, Double A Avenue.
- `leads`: id, agency_id, name, phone (stored as 92XXXXXXXXXX, unique per agency, used for the duplicate check), email, project_id, property_type (`plot | house | apartment | commercial`, nullable), size_value, size_unit (`sq_yd | marla`), purpose (`living | investment`, nullable), budget_min_lakh, budget_max_lakh (numeric, max ≥ min), other_requirements, notes kept in a `lead_notes` table (lead_id, author, body, created_at), stage (`new | contacted | interested | visit_scheduled | negotiation | closed`), temperature (`hot | warm | cold`), qualified boolean, visited boolean, source (`meta_ad | whatsapp | referral | walk_in`), assigned_to (profile), last_activity_at.
- `follow_ups`: id, agency_id, lead_id, type (`call | whatsapp | visit | meeting`), note, due_at, done_at, outcome (`interested_call_back | no_answer | visit_booked`), done_note, created_by.
- `meetings`: id, agency_id, lead_id, type (`visit | meeting`), place (`office | site`), project_id, starts_at, duration_min, done_at, cancelled_at. A site visit is always at the project site.
- `activities`: id, agency_id, lead_id, kind, text, created_at (written by triggers on stage change, visit done, follow-up done, lead created).
- `whatsapp_templates`: id, agency_id, name, body with `{{name}}`, `{{project}}`, `{{agent}}` placeholders.
- `notifications`: id, agency_id, user_id, kind, payload, read_at.

### Product rules to implement in the database, not only the UI

- A confirmed site visit (meeting of type `visit` marked done, or "Mark visit done" on the board) sets `leads.visited = true`. The temperature shown is `hot` whenever `visited` is true. Expose it as a generated column or a view (`display_temperature`) so every screen agrees.
- Visited leads not in `closed` with no open follow-up appear in "Visited, no follow-up booked".
- Completing a follow-up requires an outcome. The next follow-up is optional, defaulting to "In 2 days" at 11:00. Choosing "Visit booked" turns off "None" and requires a date, and the next item becomes a site visit (shown in both Follow-ups and Meetings).
- Sign-up creates the agency and the owner profile in one transaction: a Postgres function called after `auth.signUp`, or an Edge Function. Agents never sign up; owners add them in Settings.

## Routes

- `/login` (sign in, email link, forgot password), `/login#create` or `/signup` (create agency: agency name, mobile with +92, email, password of at least 8 characters). Use `supabase.auth.signInWithPassword`, `signInWithOtp` (email link), `resetPasswordForEmail`, and `signUp`. Copy, errors, busy states and the check-your-email panel come from `design/login.html`. Middleware protects every other route and redirects to `/login`.
- `/dashboard`: figures (overdue follow-ups, hot leads, site visits today), `StageTape` driving the stage list, today's follow-ups with WhatsApp and quick done (with Undo), recent activity.
- `/leads`: List (desktop default) and Board (phone default), with view and filters in the URL search params (`?view=board&stage=…&temp=hot&q=…`). Server-side filtering and sorting (lead, stage, last activity), bulk "Move to stage", drag between board columns plus a "Move" select for touch and keyboard, "Mark visit done" in Visit scheduled, and a floating Add lead.
- `/leads/[id]`: lead detail, as `design/lead.html`. `/leads/new` and `/leads/[id]/edit`: the full form, as `design/lead-form.html`. The quick Add lead dialog stays on the dashboard and leads screens, with a "Full form" link. Lead names everywhere link to `/leads/[id]`.
- `/follow-ups`: `DayTape`, the visited panel, tabs Overdue / Later today / Upcoming (grouped by day) / Done today, Call on call-type rows, the Complete dialog and Schedule follow-up.
- `/meetings`: Week (desktop default) and Day (phones always). The hour tape runs 9 am–9 pm. Blocks show the time with the temperature, then the name, then the project; done blocks are dashed. Overlaps use lanes (first free lane per cluster). Clicking a day head opens that day; clicking an empty slot books at that time. Includes a details dialog (Call, WhatsApp, Mark visit done, Cancel with Undo) and Book meeting with an overlap warning.
- `/templates` and `/settings`: not designed yet; see below.

Use server actions for mutations with optimistic UI and the Undo toast (the undo calls a reverse action). Revalidate the affected routes. Keep times in `Asia/Karachi`.

## Screens without a prototype

WhatsApp templates and Settings have no prototype yet. Build them from DESIGN.md's components and rules, in the same shell, matching the density and copy style of the designed screens:

- **WhatsApp templates:** a list, an editor with placeholder chips, and a live preview rendered with a real lead. Quick-send uses `WhatsAppButton`.
- **Settings:** agency profile, team members (add or remove agents, set roles), project categories, projects, sub-projects with custom fields, and notification preferences.

When you finish one of these, show it to me before building the next, so it can go through the same design review as the others.

## Quality bar (check every phase)

- It matches its prototype side by side in light and dark at 390px and 1440px: the same order, spacing, copy and states.
- Every state exists: loading (skeletons in the layout's shape, not spinners on the page), empty (the prototypes' one-line messages), error (field errors plus a top alert), offline.
- Text contrast is at least 4.5:1. The temperature words sit on the chalk surface, not the concrete ground, as the prototypes do.
- Keyboard: tabs and the stage tape use arrow keys, dialogs trap focus and return it, focus moves to the next sensible control after a removal, and undo restores focus.
- `prefers-reduced-motion` follows the rules above.
- No layout shift when switching tabs or views. Nothing overflows at 360px.
- Lighthouse PWA installable, performance at least 90 on mobile for `/dashboard`.
- Type-check, lint, and add Playwright smoke tests per route (golden path plus one error state).

## Phases

1. Foundation: project setup, tokens, fonts, theme, `AppShell`, the shared components, Supabase clients, middleware, migrations with RLS, and seed data (Pruvia Properties and its three projects).
2. Auth: `/login` and create agency, end to end against Supabase.
3. Leads: `/leads` list and board, add lead, bulk move, drag, visit done.
4. Follow-ups: `/follow-ups` plus the dashboard's follow-ups panel, with the complete flow and the visit rule.
5. Meetings: `/meetings` week and day, booking, overlaps, visit done.
6. Dashboard: `/dashboard` wired to live counts, the stage tape and activity.
7. Lead detail and add/edit lead (both designed), then the undesigned templates and settings (show each before moving on).
8. PWA, push reminders (an Edge Function every 15 minutes for follow-ups due within the hour, writing `notifications` and sending web push), Vercel deploy.

At the end of each phase, tell me what works, what isn't done, and what you couldn't check.
