---
version: 1
slug: "design-lead-html"
primary_target: "design/lead.html"
related_targets: []
---

# Lead detail surface brief

Scope: Pruvia CRM lead detail, design-phase prototype at design/lead.html (?id=), inside the Flag Line world (DESIGN.md). Mode: operate.
Audience: the assigned agent before a call or visit; managers checking a lead's history.
Job: see who the lead is and where they are, contact them, move their stage, and book the next step.
Constraints: every lead shows temperature, project, qualification; a confirmed visit makes the lead hot and fixes temperature; requirements are property type, size and purpose, budget a min–max in lakh (user's answers).
Open decisions: editing notes; reassigning from this page.

## Direction contract

THESIS: The lead's own place on the measured tape: the six stages as a ruled tape with the date each was reached and the lime pin on the current one; history hangs off a vertical ink tape. Refuses the generic CRM profile with a coloured stage pill and a card grid.

OWN-WORLD: Flag Line, inherited (seed:06409c8f19910b28).

STORY: The agent opens the lead from any list, reads temperature, project, qualification and requirements, calls or WhatsApps, taps the next stage on the tape (with Undo), and schedules a follow-up or books a site visit.

FIRST VIEWPORT: Back to Leads; header with name, TempMark and meta; stage tape; tabs for Activity, Follow-ups, Meetings and Notes. Desktop right column: contact with Call and WhatsApp, actions, temperature, requirements. Narrower screens: one column and a bottom bar with Call, WhatsApp and Actions (a sheet).

FORM: world inherited, seed:06409c8f19910b28; layout seed: none (pinned) — the user's plan: "Lead detail — contact card, stage pipeline bar, activity timeline, follow-up history, WhatsApp quick-send button, notes", and the lead detail wireframe prompt: "Right sidebar (desktop) or bottom sheet (mobile): quick actions".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
