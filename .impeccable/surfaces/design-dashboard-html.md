---
version: 1
slug: "design-dashboard-html"
primary_target: "design/dashboard.html"
related_targets: []
---

# Dashboard surface brief

Scope: Pruvia CRM Dashboard, design-phase prototype at design/dashboard.html. Mode: operate.
Audience: agents on phones in the field; owners and managers at a desk.
Job: read pipeline totals by stage in under a second, then act on overdue follow-ups.
Constraints: light and dark both ship; brand blue #0c93e7 for actions; project and qualification label on every lead; confirmed visit makes a lead hot.
Open decisions: project categories, sub-projects and custom fields (Settings screen).

## Direction contract

THESIS: The pipeline is a measured tape, not a chart. Refuses the white-card SaaS dashboard.

OWN-WORLD: Flag Line. Concrete ground by day, floodlit charcoal by night; flag-tape pink, orange and blue for lead temperature; a lime pin for the focus stage; condensed Oswald numerals over IBM Plex Sans; tick marks and ruled baselines.

STORY: The agent sees how many leads sit in each stage, taps a stage to list them, then messages whoever is overdue on WhatsApp.

FIRST VIEWPORT: Top bar; three figures (overdue, hot, visits today); full-width tape rail with a tick per stage; lead list beginning below. Phone: same order, bottom nav, Add lead in the header.

FORM: Site-boundary flagging tape and tape-measure, list position 6, seed:06409c8f19910b28.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
