---
version: 1
slug: "design-followups-html"
primary_target: "design/followups.html"
related_targets: []
---

# Follow-ups surface brief

Scope: Pruvia CRM Follow-ups screen, design-phase prototype at design/followups.html, inside the Flag Line world (DESIGN.md). Mode: operate.
Audience: agents on phones between calls and site visits; managers checking that nothing is dropped.
Job: see what is late, what is due later today and what is coming, message or call the lead, and complete each follow-up with an outcome and, optionally, the next one.
Constraints: light and dark; every lead shows temperature, project, qualification; a lead who has visited needs a strong follow-up (visited leads with nothing booked are surfaced); outcomes are Interested / Call back, No answer, Visit booked; next follow-up is optional, with "In 2 days" as the default choice (user's answers).
Open decisions: browser push reminders (Sprint 3) are not designed here; outcome capture on the dashboard's quick done.

## Direction contract

THESIS: Today is a measured tape too: the working day from 9 am to 9 pm as a ruled tape, every open follow-up a temperature flag staked at its time, the lime pin at now. Refuses the generic task list with coloured due-date pills.

OWN-WORLD: Flag Line, inherited unchanged from DESIGN.md.

STORY: The agent sees the late flags left of the pin, opens Overdue, sends a WhatsApp or calls, taps Complete, picks the outcome, and books the next follow-up in two days or a chosen date. A visited lead with no next step is listed so it can be booked.

FIRST VIEWPORT: Title and date; Schedule follow-up in the header; the Today tape; the visited-with-nothing-booked panel when not empty; tabs Overdue / Later today / Upcoming / Done today with Oswald counts; the list.

FORM: world inherited from DESIGN.md, seed:06409c8f19910b28; layout seed: none (pinned) — the user's plan: "Follow-ups page — today / upcoming / overdue tabs, cards with lead name + type + time + WhatsApp button" and "Mark complete with outcome + next action".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
