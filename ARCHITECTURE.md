# Pruvia CRM — architecture and conventions

Read this before adding a screen. It also covers the rules for the build agents. Product rules live in PRODUCT.md, visual rules in DESIGN.md, and each screen's approved design is the matching HTML prototype in `design/`.

**Next.js 16 differs from older versions.** Check `node_modules/next/dist/docs/` before using an API you are unsure of:
- `proxy.ts` replaces middleware.
- `cookies()`, `headers()` and `params` are Promises, so await them.
- Cache Components is off.

## Layers

```
src/
  contracts/            zod input schemas shared by server actions and REST (the API contract)
  server/
    domain/             pure types, labels, rules, Karachi-time formatting. No I/O.
    application/        use cases: (deps, ctx, input) -> Result<T>. Depend only on ports.ts.
    infrastructure/     adapters: MemoryStore (now), Supabase (later), hashing, sessions, seed, container
    queries/            read models for screens (rows, boards, summaries)
    context.ts          getViewer()/requireViewer(): the signed-in user, agency and Ctx
    actions.ts          helpers for server actions (withViewer, parseInput, toAction)
    http.ts             helpers for REST routes (route, parseBody, errorResponse)
  components/flagline/  the design system in React (see below)
  components/shell/     AppShell: left sidebar, tablet icon rail, phone bottom bar
  features/<screen>/    a screen's client components, server actions ("use server") and CSS modules
  app/(auth)/…          signed-out pages
  app/(app)/…           signed-in pages; the (app) layout wraps them in AppShell and requires a session
  app/api/v1/…          REST routes, thin: auth -> parse contract -> one use case -> JSON
```

Import direction:
- `app` and `features` → `server/queries`, `server/actions` or `http`, `contracts`, `components`.
- `application` → `domain` and `ports` only.
- `domain` imports nothing.

Client components never import `src/server/**`, except types (`import type`) and the pure `server/domain/*` helpers.

## Reads and writes

- **Pages** are server components. They call `requireViewer()`, then a query from `server/queries` (e.g. `leadRows(deps(), v.ctx, filters)`), and pass plain props to client components.
- **Writes from the UI** go through server actions in `features/<screen>/actions.ts`:
  ```ts
  "use server";
  export async function moveStageAction(id: string, stage: Stage) {
    const p = parseInput(moveStageInput, { stage });
    if (!p.ok) return p.result;
    const res = await withViewer((ctx, d) => moveLeadStage(d, ctx, id, p.data.stage));
    if (res.ok) revalidatePath("/leads");
    return res;
  }
  ```
  Follow these steps in order:
  1. Render `ActionResult`: on `{ok:false}` show `error.message` and the per-field `error.fields`.
  2. On success with `undoId`, call `useToast()(text, undoId)` so the toast offers a server-side Undo.
  3. Revalidate the paths the change shows on. The shared undo already revalidates everything.
- **REST** `/api/v1/...` mirrors the same use cases for API clients. It authenticates with `Authorization: Bearer <token>`, where the token comes from `POST /api/v1/auth/sign-in`; the session cookie also works.
  - Success returns `{ data, undoId? }`.
  - Failure returns `{ error: { code, message, fields? } }`.
  - Error codes map to status: 401 unauthorized, 403 forbidden, 404 not_found, 409 conflict, 422 validation.
  - Use `route()` and `parseBody()` from `server/http.ts`.
- **Undo:**
  - Every mutating use case returns `{ value, undoId }`.
  - `undoAction(undoId)` and `POST /api/v1/undo/:id` restore the snapshot. A change can be undone within 2 minutes.

## Rules the use cases already enforce (don't duplicate them in UI code)

- **Agents see and change only their own leads.** Owners and managers see the whole agency. A hidden lead is reported as `not_found`, never `forbidden`.
- **A done visit makes the lead hot.** Its temperature then can't be changed.
- **Stage moves stamp `stageReachedAt`.** Moving back clears the stages ahead.
- **A follow-up of type visit or meeting is paired with a calendar meeting.** Completing, cancelling and undoing keep both in step.
- **"Visit booked" needs a next follow-up, which becomes a visit.**
- **Phone numbers:**
  - Stored as `92XXXXXXXXXX`.
  - Shown with `displayPhone`.
  - Unique per agency; a duplicate returns `conflict`.
- **Budgets are in lakh.** Show them with `formatBudget` / `formatLakh`.
- **Times are Asia/Karachi.** Format with `server/domain/time.ts`, never with `toLocaleString` defaults.

## Design system (`src/components/flagline`)

**Global classes** (`app/globals.css`):

| Purpose | Classes |
|---|---|
| Buttons | `.btn` with `.primary`, `.wa`, `.quiet`, `.link`, `.icon` or `.small` |
| Surfaces and labels | `.panel`, `.panel-head`, `.tag`, `.meta`, `.temp` with `.hot` / `.warm` / `.cold`, `.late`, `.lname`, `.empty` |
| Forms | `.field` (label + input/select/textarea), `.hint`, `.err`, `.alert`, `.chips` (radio/checkbox labels), `.seg` (aria-pressed buttons) |
| Dialogs and toast | `.dlg-form`, `.dlg-actions`, `dialog.dlg` / `dialog.dlg.sheet`, `.toast` |
| Text and motion | `.h1`, `.h2`, `.numeral`, `.muted`, `.note`, `.sr-only`, `.enter` (entrance; stagger with `style={{animationDelay}}`, 40ms steps, capped at 6) |

**Tokens.** Colours are CSS variables: `var(--ground|surface|ink|muted|line|control|action|onaction|hot|warm|cold|pin|error)`. Tailwind utilities also work: `bg-surface`, `text-muted`, `font-display`.

**Components:**
- `icons.tsx`: FlagIcon, Pin, ClockIcon, CheckIcon, PhoneIcon, ChatIcon, SiteIcon, PeopleIcon, CalendarIcon, StageIcon, PlusIcon, EditIcon, NoteIcon, LockIcon, Chevron*, SortIcon, AlertIcon.
- `lead.tsx`: `TempMark`, `ProjectTag`, `LeadSummary` (the lead signature on every screen), `WhatsAppButton` (filled when urgent), `CallButton`, `whatsappHref`.
- `stage-tape.tsx`: `StageTape`, the measured ruler with the lime pin. It has counts on the dashboard and reached dates on the lead page.
- `tabs.tsx`: `Tabs`, with a sliding Action Blue line, rolling counts and arrow keys.
- `toast.tsx`: `useToast()(text, undoId?, onUndone?)`.
- `field.tsx`: `FieldError`, `FormAlert`.
- `motion.ts`: `useCountRoll`, `useFlip` (FLIP reorders), `ghostOut` (animated removal), `withViewTransition`, `useReducedMotion`.
- `theme-toggle.tsx`.

**Design rules:**
- Screen-specific CSS goes in a CSS module in the feature folder. Port it from the prototype, keep its values, and replace hard-coded colours with variables.
- No shadows (Flat Ground).
- Blue only for actions and the current item (Blue Acts).
- Temperature is always a flag plus a word.
- Overdue items are ink, with a clock icon.
- Every animation needs a reduced-motion fallback: no movement, a 120ms fade.

## Demo data and testing

- The memory store is seeded on server start (`infrastructure/seed.ts`): the Pruvia agency, three projects, an owner and four agents, the 24 sample leads, and follow-ups and meetings placed around the current time. The demo password and emails are in that file. `SEED_DEMO=0` starts empty.
- Unit tests: `npm test` (Vitest, `tests/unit`).
- E2E:
  - Run with `npm run test:e2e` (Playwright, `tests/e2e`, desktop 1360×900 and Pixel 7).
  - It starts `next dev` on `E2E_PORT` (default 3100).
  - `signInAs(page, "owner" | "kamran" | …)` from `tests/e2e/helpers.ts` signs in without the form.
  - The server's data persists for the whole run, so restore what a spec changes (Undo works) and don't depend on exact counts another spec could move.
- Data is in memory until the Supabase adapter replaces `MemoryStore` in `infrastructure/container.ts`. Restarting the server resets it.
