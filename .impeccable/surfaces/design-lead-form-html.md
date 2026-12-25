---
version: 1
slug: "design-lead-form-html"
primary_target: "design/lead-form.html"
related_targets: []
---

# Add/Edit lead surface brief

Scope: Pruvia CRM add and edit lead form, design-phase prototype at design/lead-form.html (?id= to edit), inside the Flag Line world (DESIGN.md). Mode: operate.
Audience: agents adding a lead after a call or a Meta ad enquiry; correcting a lead later.
Job: record a lead with the least typing (name, mobile and project required) and fill in requirements and budget when known, without creating duplicates.
Constraints: requirements are property type, size (sq yd or marla) and purpose (living or investment); budget is a min–max in lakh, shown in lakh and crore (user's answers); temperature is fixed to Hot after a site visit.
Open decisions: deleting a lead; custom per-project fields from Settings.

## Direction contract

THESIS: A short working form that speaks the market's units, lakh, crore, marla and sq yd, and catches a number already on another lead. Refuses the endless generic CRM form with every field required.

OWN-WORLD: Flag Line, inherited (seed:06409c8f19910b28). Chalk fieldsets on concrete, radio chips, flag-plus-word temperature, the budget readout in Oswald.

STORY: The agent types the name and number (warned if the number is already on a lead), picks the project, sets qualification and temperature, adds what the lead wants and their budget, and saves; errors are inline and listed at the top.

FIRST VIEWPORT: Back link; title and one line; Contact fieldset; a sticky bar with Cancel and Save.

FORM: world inherited, seed:06409c8f19910b28; layout seed: none (pinned) — the user's plan: "Add/Edit lead form — contact fields, project dropdown, source, budget range, requirements".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
