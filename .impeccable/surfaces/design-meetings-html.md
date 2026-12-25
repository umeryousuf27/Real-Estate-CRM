---
version: 1
slug: "design-meetings-html"
primary_target: "design/meetings.html"
related_targets: []
---

# Meetings surface brief

Scope: Pruvia CRM Meetings screen, design-phase prototype at design/meetings.html, inside the Flag Line world (DESIGN.md). Mode: operate.
Audience: agents planning site visits and office meetings; managers seeing the week.
Job: see the week's site visits and office meetings, open one to call, message, mark the visit done (lead turns hot) or cancel, and book a new one without clashing.
Constraints: light and dark; every lead shows temperature, project, qualification; site visits from Follow-ups share this calendar (user's answer); places are the Pruvia office or the project site (user's answer); a confirmed visit makes a lead hot.
Open decisions: agent-specific calendars; reminders; rescheduling by drag.

## Direction contract

THESIS: The week hangs on a measured tape: hours run down a ruled vertical tape, days across, the lime pin and an ink line mark now. Refuses the generic coloured-block calendar where colour means category.

OWN-WORLD: Flag Line, inherited unchanged from DESIGN.md (seed:06409c8f19910b28). Blocks are chalk with a control-edge border, dashed once done; colour only in the temperature flag.

STORY: The agent scans the week, opens today's site visit, calls or WhatsApps the lead, marks the visit done after it happens (the lead turns hot), and books the next visit, warned if it overlaps another.

FIRST VIEWPORT: Title; Today, previous and next week, the date range; Week/Day switch; the week grid with the vertical hour tape. Phones open on the Day agenda with a week strip whose lime pin sits over the chosen day.

FORM: world inherited, seed:06409c8f19910b28; layout seed: none (pinned) — the user's plan: "Meeting scheduler — calendar view (week/day), meeting cards, create meeting modal with lead + project + location".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
