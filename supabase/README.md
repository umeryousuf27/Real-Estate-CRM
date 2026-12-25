# Pruvia CRM database (Supabase)

The schema, row-level security, sign-up function, demo seed and RLS tests for Supabase Postgres. The app doesn't use it yet: it still runs on `MemoryStore`. Nothing here talks to a remote project.

| File | What it holds |
|---|---|
| `migrations/0001_init.sql` | Enums, tables, foreign keys, indexes, the `updated_at` trigger |
| `migrations/0002_rls.sql` | Grants, helper functions, RLS policies |
| `migrations/0003_functions.sql` | `create_agency_with_owner` (sign-up RPC) |
| `seed.sql` | The demo agency from `src/server/infrastructure/seed.ts` |
| `tests/rls.sql` | pgTAP checks of tenancy and the agent rule |

## Run it locally

Needs Docker and the Supabase CLI (`npx supabase ...` works without installing it).

```sh
npx supabase init        # once: adds supabase/config.toml; existing files stay
npx supabase start       # local Postgres, Auth and Studio
npx supabase db reset    # applies migrations/ in order, then seed.sql
npx supabase test db     # runs tests/*.sql
```

### Demo users

`profiles.id` references `auth.users`, so `seed.sql` adds the five demo emails to `auth.users` with no password: `owner@`, `kamran@`, `zainab@`, `usman@` and `mehwish@pruvia.test`. To sign in as one of them, set a password, using either of these:

- **Admin API** (any environment, with the service-role key): `supabase.auth.admin.updateUserById(id, { password })`. The ids are in the header of `seed.sql`.
- **Local only**, in Studio's SQL editor:
  `update auth.users set encrypted_password = extensions.crypt('<DEMO_PASSWORD from seed.ts>', extensions.gen_salt('bf')) where email like '%@pruvia.test';`

### Seed ids

The domain's string ids map to fixed UUIDs, `<prefix>0000000-0000-4000-8000-<number>`:

| Prefix | Domain id |
|---|---|
| `a` | `agency-pruvia` (1) |
| `b` | users: owner (1), Kamran (2), Zainab (3), Usman (4), Mehwish (5) |
| `c` | projects: Chapal Courtyard 3 (1), Arabian Park View (2), Double A Avenue (3) |
| `d` | `lead-N` (N) |
| `e` | follow-ups, in the order seed.ts creates them (1–15) |
| `f` | meetings, in the order seed.ts creates them (1–9) |
| `1` | the note on lead 4 |

For example, `lead-7` is `d0000000-0000-4000-8000-000000000007`. Activities get random ids.

## Mapping from `src/server/domain/types.ts`

Field names change from camelCase to snake_case (`agencyId` → `agency_id`, `budgetMinLakh` → `budget_min_lakh`). Optional fields become nullable columns (`undefined` ↔ `null`), `Date` becomes `timestamptz`, and ids become `uuid`. Every value list is a Postgres enum with the same values in the same order.

| `Tables` key | Table | Differences |
|---|---|---|
| `agencies` | `agencies` | — |
| `users` | `profiles` (id = `auth.users.id`) | `passwordHash` lives in Supabase Auth only. `email` is a copy of `auth.users.email`. |
| `projects` | `projects` | `parent_id` is a sub-project's parent, in the same agency |
| `leads` | `leads` | `stageReachedAt` → `stage_reached_at jsonb` (`{"new": "<ISO time>", ...}`). `createdAt` → `created_at`. Adds `display_temperature`, a generated column that is read-only. |
| `followUps` | `follow_ups` | — |
| `meetings` | `meetings` | — |
| `activities` | `activities` | `at` → `created_at`, `byUserId` → `by_user_id` |
| `notes` | `notes` | `at` → `created_at`, `byUserId` → `by_user_id` |

Every table also has `updated_at`, which a trigger sets. Writers must never send `display_temperature` or `updated_at`.

What the database enforces on its own:
- Phones match `^92[0-9]{10}$`, and a phone is unique per agency.
- `budget_max_lakh >= budget_min_lakh`.
- A site visit is at the site.
- `stage_reached_at` holds only real stages and includes the current one.
- A follow-up and its meeting point at each other. The foreign keys are deferred, so write both in one transaction.
- No row can reference a row of another agency, because of composite `(agency_id, …)` foreign keys.

**Why a `stage_reached_at` column, not a `lead_stage_history` table:** in the domain it is current state on the lead, and moving back clears the stages ahead. A history table would have to model that clearing. With a column, an undo snapshot is just the row. The activities table already records every move.

## What a `SupabaseStore` must do to replace `MemoryStore`

1. **Make the port async.** `DataStore` is synchronous today: `get`, `list` and `transaction` return values directly. A network database can't work that way. Every method returns a `Promise`, the `transaction` callback becomes `async`, and the use cases `await`. This is the main app-side change.
2. **Act as the signed-in user.** Use the `@supabase/ssr` server client with the user's session so RLS applies. Keep the service-role key for admin work only, such as invites.
3. **`get` / `list`** map rows using the table above. Agents now get only their visible rows back, and the use cases' own checks still hold. Later, move the screens in `server/queries` to SQL filters and views instead of loading a whole agency.
4. **`transaction`:** supabase-js can't hold a transaction open across requests. Pick one of these:
   - **(Recommended)** Buffer `tx.put` and `tx.remove`, then send them as one RPC, `apply_changes(ops jsonb)`. Make it `security invoker` so RLS still applies. In one transaction, it saves each row's before-image to the undo log, then upserts or deletes the rows (`jsonb_populate_record(null::public.<table>, row)`, whitelisting tables and skipping generated columns). It returns the undo id.
   - Or open a direct Postgres connection through the Supavisor transaction pooler and run `begin; set local role authenticated; set local request.jwt.claims = '<claims>'; ...; commit;`.

   With buffering, a read inside the callback sees committed data, not the buffered writes. No use case at this commit reads back a row it wrote in the same transaction, so this is safe today. `put` is a whole-row upsert, so the last writer wins.
5. **Undo (2 minutes):** replace the in-process map with a table, for example `private.undo_log (id, agency_id, user_id default auth.uid(), expires_at default now() + interval '2 minutes', before jsonb)`. Add a `security definer` function, `undo_change(undo_id) returns boolean`. It checks that the caller wrote the row, that the row belongs to their agency and that it hasn't expired. It then restores the snapshot in reverse order: a null row means delete, anything else means upsert. Finally it deletes the log row. It runs as definer because undoing an insert means deleting activities, notes or meetings, which agents can't delete directly. A `pg_cron` job, or the next write, clears expired rows.
6. **Tokens:** Supabase Auth replaces `issueToken`/`consumeToken`. Email links use `signInWithOtp`, and password resets use `resetPasswordForEmail` then `updateUser({ password })`. `findUserByEmail`, `PasswordHasher` and `Mailer` also leave the port. If a custom one-time token is still needed, store only its hash, in a small table with `expires_at`.
7. **Sign-up:** `createAgencyWithOwner` becomes `auth.signUp(...)`, then `rpc('create_agency_with_owner', { agency_name, phone })`. That RPC creates the agency and the owner profile in one transaction.
8. **Errors:** map Postgres errors to the domain's `Result`:
   - `23505` on `leads_agency_id_phone_key` → `conflict`. This also closes the race in the duplicate check.
   - `42501` (RLS) → `not_found`, because a hidden lead must look missing.
   - `23514` (check) → `validation`.
9. `newId()` can stay `crypto.randomUUID()`.

## Decisions I made (change any of them)

- **Enums, not check constraints,** for value lists. Adding a value is easy (`alter type ... add value`); removing one means rebuilding the type.
- **`display_temperature` is a generated column**, not a function, so screens and reports can filter and index on it.
- **No activity-log trigger.** The use cases already write each activity in the same transaction, with the domain's Karachi-time wording. A trigger would log everything twice. See the comment in `0003`.
- **The helper is named `current_user_role()`, not `current_role()`.** `CURRENT_ROLE` is a reserved SQL word. The helpers live in a `private` schema that the API doesn't expose.
- **Profiles:** users may edit only their own `name` and `phone`. Role, agency and new members change through service-role code or the sign-up RPC.
- **Agents:**
  - They can read the whole team list (names and emails). The lead form and the "Assigned to" labels need it.
  - Only owners and managers can delete leads.
  - Meetings are never deleted, only cancelled. Notes and activities are append-only.
- **Managers** have the same data access as owners and can manage projects. Only owners can edit the agency.
- **Seed auth users** have no password, so no credential sits in SQL.

## Open questions for you

1. **Email confirmation.** `create_agency_with_owner` needs a session. If confirmation is on, `signUp` returns none. You can turn confirmation off for sign-up, or call the RPC after the confirmation link, keeping the agency name and phone in the user's metadata until then. A third option is a trigger on `auth.users`.
2. **Undo:** the `apply_changes` RPC or a direct Postgres connection? And should only the person who made a change be able to undo it (proposed), or anyone in the agency, as `MemoryStore` allows today?
3. **Concurrent edits:** is last-write-wins acceptable? The alternative is rejecting a save when `updated_at` changed since the row was read.
4. **`profiles.email`:** is a copy acceptable, or should it be dropped and read from `auth.users`? If you keep the copy, add a small trigger that syncs it when a user changes their email.
5. **Not built yet,** because the domain doesn't have them: `project_categories`, `projects.custom_fields`, `whatsapp_templates` and `notifications`. Each belongs to its own phase in DEV_PLAN.md.
6. **Lead deletion:** there is no app flow yet. Should agents ever delete their own leads?
