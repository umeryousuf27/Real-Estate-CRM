---
version: 1
slug: "design-login-html"
primary_target: "design/login.html"
related_targets: []
---

# Sign in surface brief

Scope: Pruvia CRM sign in and agency sign-up, design-phase prototype at design/login.html, inside the Flag Line world (DESIGN.md). Mode: operate (the visitor completes a task), with one product moment on wide screens.
Audience: agency owners signing up; owners, managers and agents signing in, often on phones.
Job: sign in with email and password, or get a one-time sign-in link by email, or reset the password; or create an agency, which makes the person its owner.
Constraints: sign-up asks for agency name, mobile number, email and password (user's answer); sign-in is password plus email link (user's answer); Supabase Auth in the real build; light and dark. Agents join when the owner adds them in Settings.
Open decisions: terms and privacy text; owner's name (not collected).

## Direction contract

THESIS: The first thing an agency sees is its pipeline as a measured tape, not a stock photo of a house. Refuses the generic split-screen login with a gradient or a building photo.

OWN-WORLD: Flag Line, inherited from DESIGN.md (seed:06409c8f19910b28): chalk form panel, concrete ground, Oswald, the stage tape with the lime pin, flag-plus-word temperature.

STORY: An owner opens the page, sees what the product does in one line and the tape, chooses Create agency, fills four fields with inline errors, and lands on the dashboard. An agent signs in, or asks for a sign-in link.

FIRST VIEWPORT: Left, the form panel: wordmark, title, Sign in / Create agency tabs, the form. Right (wide screens only), the headline, one sentence, and the sample tape with the temperature key. Phones get the form only.

FORM: world inherited, seed:06409c8f19910b28; layout seed: none (pinned) — the user's plan: "Login / Sign-up — email + password, agency registration flow".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
