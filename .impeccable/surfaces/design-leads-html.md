---
version: 1
slug: "design-leads-html"
primary_target: "design/leads.html"
related_targets: []
---

# Leads surface brief

Scope: Pruvia CRM Leads screen, design-phase prototype at design/leads.html, inside the Flag Line world (DESIGN.md). Mode: operate.
Audience: agents on phones in the field (open on the board); managers at a desk (open on the list).
Job: find a lead fast by search or filter, see its temperature, project and qualification, message it on WhatsApp, and move it along the pipeline.
Constraints: light and dark; every lead shows temperature, project, qualification; a confirmed visit makes a lead hot; bulk action is Move to stage only (user's answer).
Open decisions: sub-projects and per-project custom fields (Settings); sort on phone list.

## Direction contract

THESIS: Leads are stakes along the same measured tape as the dashboard: each board column is a tape segment with its count. Refuses the generic CRM table-plus-kanban with coloured stage pills.

OWN-WORLD: Flag Line, inherited unchanged from DESIGN.md: concrete and charcoal grounds, flag colours for temperature only, Oswald counts on ruled ticks, Action Blue for actions.

STORY: The agent filters or searches, opens WhatsApp from the row or card, drags or moves the lead to its next stage, marks a visit done so it turns hot, and can undo any move.

FIRST VIEWPORT: Title with List/Board switch; search and filters; result count; then the table (desktop) or the board with tape-segment column heads (phone); floating Add lead.

FORM: seed: none (pinned) — the user's plan: "List view — table with columns: Name, Phone, Project, Stage (badge), Temperature (color dot), Source, Assigned To, Last Activity. Filters bar at top ... (2) Kanban view — columns for each pipeline stage ... Both views have a floating + button to add a new lead." Temperature is drawn as flag plus word per DESIGN.md, not a dot.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
