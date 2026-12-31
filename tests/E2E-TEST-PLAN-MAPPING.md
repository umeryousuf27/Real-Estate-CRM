# E2E Test Plan — mapping to the current app

The supplied plan targets a fuller, Supabase-connected product (routes `/register`, `/inventory`,
`/team`; a `member` role; team invites; rate limiting). The current MVP differs: sign-up is the
**Create agency** tab on `/login`, roles are **owner / manager / agent**, data is **in-memory**
(the Supabase schema exists but the app doesn't use it yet), and emails are logged to the server
console rather than sent.

Status key: **PASS** = covered by an automated Playwright test · **DIFFERS** = works but not as the
plan describes · **NOT BUILT** = feature absent · **N/A** = can't apply (no Supabase/SQL layer).

Automated tests live in `tests/e2e/auth.spec.ts`, `tests/e2e/shell.spec.ts`, `tests/e2e/leads.spec.ts`
and the new `tests/e2e/testplan.spec.ts`. Every test runs on desktop **and** phone.

## Module 1 — Registration (adapted: "Create agency" tab on `/login`)
| Case | Status | Notes |
|---|---|---|
| TC-REG-001 Successful registration | PASS (adapted) | `auth.spec` "creating an agency…". No separate full-name / confirm-password field; no welcome toast; writes to the in-memory store, not Supabase. |
| TC-REG-002 Existing email | PASS | `auth.spec` "…email that has an account". |
| TC-REG-003 Weak password | DIFFERS / PASS | App rule is **min 8 chars only** (not uppercase+number+special). `testplan.spec` "rejects a short password". |
| TC-REG-004 Mismatched passwords | NOT BUILT | Sign-up has no confirm-password field. |
| TC-REG-005 Empty required fields | PASS (partial) | `auth.spec` checks "Enter your agency's name"; mobile/email/password also required. No "full name" field. |
| TC-REG-006 Invalid email | PASS | `testplan.spec` "rejects an invalid email format". |
| TC-REG-007 Invalid phone | NOT BUILT | Sign-up only checks the mobile is non-empty; no format validation there. |
| TC-REG-008 Correct DB records | N/A | In-memory store; no `organizations`/`auth.users` tables in use. |
| TC-REG-009 Slug uniqueness | N/A / DIFFERS | No slugs; uniqueness is on email (and phone per agency), and two agencies may share a name. |
| TC-REG-010 Responsive on mobile | PASS | The whole suite also runs on the 390-px phone project. |
| TC-REG-011 SQL injection / XSS | N/A (SQL) / DIFFERS | No SQL layer to inject; React escapes output, so the literal string is stored/shown. Not separately asserted. |

## Module 2 — Login (`/login`)
| Case | Status | Notes |
|---|---|---|
| TC-LOGIN-001 Successful login | PASS | `auth.spec`. |
| TC-LOGIN-002 Wrong password | PASS | `auth.spec` — generic "That email and password don't match". |
| TC-LOGIN-003 Non-existent email | PASS | `testplan.spec` — same generic error (no enumeration). |
| TC-LOGIN-004 Empty fields | PASS | `auth.spec`. |
| TC-LOGIN-005 Redirect to intended page | NOT BUILT | Protected routes always send to `/login`, then the dashboard — no "return to" memory. |
| TC-LOGIN-006 Session persists after refresh | PASS | `testplan.spec`. |
| TC-LOGIN-007 Session-expiry message | NOT BUILT | An expired/absent cookie redirects to `/login` with no message. |
| TC-LOGIN-008 Logout | PASS | `auth.spec` — account menu → Sign out, and back button can't re-enter. |
| TC-LOGIN-009 Rate limiting / lockout | NOT BUILT | No attempt throttling. |
| TC-LOGIN-010 Login on mobile | PASS | Phone project. |
| TC-LOGIN-011 Password visibility toggle | PASS | `testplan.spec` — the "Show/Hide" button. |
| TC-LOGIN-012 Remember me | NOT BUILT | No "remember me"; the session cookie has a fixed lifetime. |

## Module 3 — Protected routes & role-based access
| Case | Status | Notes |
|---|---|---|
| TC-AUTH-001 Unauth → login | PASS | `testplan.spec` covers `/dashboard /leads /follow-ups /meetings /projects /settings`. |
| TC-AUTH-002 Owner sees team contacts | DIFFERS | Settings → Team shows name, email and role to the owner. There is **no phone column**. |
| TC-AUTH-003 Member can't see others' contacts | NOT BUILT | The Team grid shows every member's email to all viewers, including agents. No per-role contact hiding. |
| TC-AUTH-004 Manager sees contacts | DIFFERS | Same Team grid for everyone (no role gating on viewing contacts). |
| TC-AUTH-005 RLS strips hidden data | N/A | App isn't on Supabase; the contact-hiding RLS lives only in `supabase/` SQL. **The RBAC that IS enforced:** agents see only their own leads (tested in `leads.spec`). |

## Module 4 — Forgot password / reset
| Case | Status | Notes |
|---|---|---|
| TC-RESET-001 Request reset | PASS | `auth.spec` nav + REST returns 200 with a generic "if an account exists" response. Email is console-logged, not sent. |
| TC-RESET-002 Reset via link | PARTIAL | Flow exists; the happy path needs a real token so it isn't e2e-tested. The bad/expired-token path is. |
| TC-RESET-003 Link expiry | PASS | `auth.spec` — expired reset link shows a readable error. |

## Module 5 — Team member invitation
| Case | Status | Notes |
|---|---|---|
| TC-INVITE-001 / 002 / 003 | NOT BUILT | No invite flow yet (Settings → Team says it's coming). |

## Module 6 — Edge cases & security
| Case | Status | Notes |
|---|---|---|
| TC-SEC-001 CSRF | PARTIAL | Next server actions + `SameSite=Lax` session cookie; no dedicated CSRF-token test. |
| TC-SEC-002 Concurrent login | DIFFERS | Stateless HMAC token, so multiple sessions work; no realtime sync (in-memory, single server). |
| TC-SEC-003 Password not plain text | PASS (code) | Passwords are **scrypt**-hashed (not bcrypt/Supabase) and the hash is never returned by any API or the viewer. Enforced in code, not e2e. |
| TC-SEC-004 Token not in URL | PASS | `testplan.spec` — the session lives in an httpOnly cookie; no token in any URL. |

## Summary
- **Automated PASS:** ~18 cases (login, protected routes, create-agency, forgot-password, password toggle, session persistence, no-enumeration, token-not-in-URL), each on desktop and phone.
- **DIFFERS:** password policy, team-contact visibility, slug/DB specifics, concurrent login.
- **NOT BUILT (needs features):** complex password rule, confirm-password, redirect-to-intended-page, session-expiry message, rate limiting, remember-me, per-role contact hiding, team invites.
- **N/A until Supabase is wired:** all direct-DB, RLS and bcrypt checks.
