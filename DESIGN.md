---
name: Provia CRM
description: "Midnight & Gilt: a black-and-gold luxury CRM from the Provia brand card, where gold marks what you can do and flag colours say how hot a lead is. Dark is the default theme; an optional daytime light theme follows."
colors:
  ground: "#0D0D0D"
  surface: "#1A1A1A"
  elevated: "#242424"
  ink: "#F5F1E6"
  muted: "#9A917F"
  line: "#2B2A26"
  control-edge: "#534C3B"
  gold-action: "#D4AF37"
  on-action: "#0D0D0D"
  whatsapp-green: "#4CAF6A"
  hot: "#FF6B81"
  warm: "#E8933F"
  cold: "#6AA6E0"
  gold-pin: "#D4AF37"
  light-ground: "#FAF8F3"
  light-surface: "#FFFFFF"
  light-ink: "#1A1A1A"
  light-muted: "#6B6456"
  light-line: "#E4DCC8"
  light-action: "#8A6D1A"
  light-hot: "#C62F52"
  light-warm: "#B4651A"
  light-cold: "#2F5A86"
typography:
  stage-numeral:
    fontFamily: "Oswald, sans-serif"
    fontSize: "40px"
    fontWeight: 600
    lineHeight: 1.1
  headline:
    fontFamily: "Oswald, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.15
  figure:
    fontFamily: "Oswald, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
  wordmark:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "23px"
    fontWeight: 600
    letterSpacing: "0.14em"
  title:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  meta:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  tag: "5px"
  tick: "6px"
  control: "8px"
  panel: "12px"
  dialog: "14px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "24px"
  page-end: "48px"
components:
  button:
    textColor: "{colors.survey-ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  button-whatsapp:
    textColor: "{colors.action-blue}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  input:
    backgroundColor: "{colors.concrete-ground}"
    textColor: "{colors.survey-ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  panel:
    backgroundColor: "{colors.chalk-surface}"
    rounded: "{rounded.panel}"
    padding: "20px"
  project-tag:
    textColor: "{colors.survey-ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.tag}"
    padding: "0 6px"
  stage-tick:
    typography: "{typography.stage-numeral}"
    rounded: "{rounded.tick}"
    padding: "14px 0 8px"
  stage-tick-selected:
    backgroundColor: "{colors.concrete-ground}"
  dialog:
    backgroundColor: "{colors.chalk-surface}"
    textColor: "{colors.survey-ink}"
    rounded: "{rounded.dialog}"
    padding: "20px"
    width: "400px"
---

# Design System: Pruvia CRM

## Overview

**Creative North Star: "Midnight & Gilt"**

The interface reads like a staked-out building plot: concrete ground by day, floodlit charcoal by night, with flagging tape marking what matters. The pipeline is a measured tape, not a chart. Stage counts are large condensed numerals standing on tick marks and ruled baselines, so totals read in under a second.

It is built to be operated, by agents on phones in the field and managers at a desk. It is flat, dense enough to scan, and every control is at least 44px tall. It refuses the white-card SaaS dashboard.

The world is seed `06409c8f19910b28` (site-boundary flagging tape and tape measure). The reference builds are `design/dashboard.html`, `design/leads.html`, `design/followups.html`, `design/meetings.html`, `design/lead.html`, `design/lead-form.html` and `design/login.html`; the remaining screens follow these rules. The prototypes share one sample lead list and must stay in step.

**Key Characteristics:**
- Warm concrete and chalk neutrals, with a charcoal night theme of equal standing
- Pink, orange and blue flags that only ever mean lead temperature
- Condensed Oswald numerals over IBM Plex Sans, tabular figures everywhere
- Flat surfaces separated by tone and 1px rules
- Every lead row carries temperature, project and qualification

## Colors

Warm mineral neutrals carry the page; saturated colour is reserved for meaning and action. Light tokens are unprefixed, their dark counterparts are prefixed `night-`, and both themes ship.

### Primary
- **Action Blue** (`action-blue`, `night-action-blue`): primary buttons, WhatsApp buttons, focus ring, input caret and the current-page line in the nav. Night uses the brand blue as committed; day darkens it for contrast on the light neutrals.

### Secondary
- **Gold Pin** (`gold-pin`): the gold pin over the focus stage. It also tints the text selection. The brand mark is a solid-gold house.

### Tertiary
- **Tape Pink** (`tape-pink-hot`, `night-hot`): hot lead.
- **Tape Orange** (`tape-orange-warm`, `night-warm`): warm lead.
- **Tape Blue** (`tape-blue-cold`, `night-cold`): cold lead. It is a slate blue, separate from Action Blue.

### Neutral
- **Concrete Ground** (`concrete-ground`): page, input fill, selected and hovered stage tick.
- **Chalk Surface** (`chalk-surface`): panels, dialog, phone bottom nav.
- **Survey Ink** (`survey-ink`): text, tick marks, baselines, overdue time.
- **Dust Muted** (`dust-muted`): secondary text, metadata, inactive nav.
- **Ruled Line** (`ruled-line`): row dividers, tag and dialog borders.
- **Control Edge** (`control-edge`): button and input borders.

### Named Rules

### Error
- **Error Red** (`error` #B3261E, `night-error` #FF5449): field errors and the sign-in error alert only, always with an icon and words. It is kept clear of the temperature colours.

**The Tape Colour Rule.** Pink, orange and blue flag colours mean lead temperature and nothing else: never status, urgency, category, chart series or decoration.

**The Ink Overdue Rule.** Overdue is shown by ink weight (600) plus the clock icon, never by a colour. On an overdue row the WhatsApp button also becomes filled Action Blue, because it is the action to take.

**The Gold Acts Rule.** Action Gold marks what the user can do, plus focus and current location. It never describes a lead. WhatsApp stays green.

**The Focus Pin Rule.** The lime pin sits over exactly one stage, the one whose leads are listed. On the Follow-ups day tape and the Meetings calendar it marks now; on the Meetings week strip it marks the day being listed.

## Typography

**Display Font:** Oswald (with sans-serif), weight 600
**Body Font:** IBM Plex Sans (with system-ui, sans-serif), weights 400, 500, 600

**Character:** A condensed survey-stake numeral over a plain, legible working sans. Figures are tabular across the whole page.

### Hierarchy
- **Stage numeral** (600, 40px, 1.1; 30px at 760px and below): stage counts on the rail.
- **Headline** (600, 28px, 1.15): page title, one per screen.
- **Figure** (600, 24px, 1.2; 22px on phone): summary counts.
- **Wordmark** (600, 22px, +0.02em): PRUVIA.
- **Title** (Plex 600, 15px): panel and dialog headings.
- **Body** (400, 14px, 1.45): rows and controls. Buttons are 500, primary and WhatsApp 600, lead names 600.
- **Meta** (400, 13px): row metadata and panel hints; the temperature word is 600.
- **Label** (400, 12px, 1.3): stage names and notes; the selected stage name is ink at 600.

### Named Rules

**The Numeral Rule.** Oswald is for counts and the page title; the wordmark is Cormorant Garamond serif. Everything read as a sentence or pressed as a control is IBM Plex Sans.

## Layout

A centred column, 1200px at most, with 24px side padding (14px on phone). Sections stack with a 20px gap and 48px below the last one. Signed-in pages sit beside a left sidebar (232px on desktop, a 72px icon rail from 761 to 1023px); the content column is 1200px at most with 32px side padding (24px on tablets, 14px on phone). The dashboard order is title and date, summary figures, full-width pipeline rail, then content panels.

Panels pair into two equal columns with a 20px gap (leads and activity left, follow-ups right) and collapse to one column at 900px in the order leads, follow-ups, activity. Figures are a wrapping inline row, not cards. The rail is six equal columns, three at 480px and below.

At 760px and below the nav moves to a fixed five-column bottom bar with safe-area padding, a "More" item appears and main bottom padding grows to 90px. The primary add action stays in the header on the dashboard; on Leads it is the floating Add lead button (the user's plan), which sits above the bottom bar on phones.

## Elevation & Depth

No drop shadows. Depth is one tonal step (ground under surface) plus 1px rules. The only `box-shadow` is the 2px inset Action Blue line on top of the current phone bottom-bar item; in the sidebar the current item is a ground tile instead. The dialog is lifted by its backdrop, `rgba(10,9,7,.6)`.

### Named Rules

**The Flat Ground Rule.** Separate with tone or a ruled line, never with a cast shadow.

## Shapes

Gently rounded corners that grow with container size: tag 5px, stage tick 6px, buttons and inputs 8px, panel 12px, dialog 14px. Borders are 1px. The recurring forms are measuring marks and flags: a 2px ink baseline with 1px ticks at every tenth and a 2px centre stroke under each stage numeral, a pole-and-pennant flag for temperature and wordmark, and a downward triangle pin. Icons are inline SVG.

## Components

### Buttons
Plain, outlined and tappable.
- **Shape:** 8px radius, 44px minimum height, 0 14px padding, 8px icon gap.
- **Default:** transparent with a 1px Control Edge border and ink text, weight 500.
- **Primary:** Action Blue fill and border, on-action text, weight 600.
- **WhatsApp:** Action Blue border and text, weight 600, an anchor opening a pre-filled `wa.me` link in a new tab. Filled like primary on overdue rows.
- **Hover:** border turns ink. **Focus:** 2px Action Blue outline, 2px offset.

### Temperature mark
A 14 by 18px flag plus the word Hot, Warm or Cold, both in the temperature colour, 13px at 600, beside the lead name. A confirmed site visit makes the lead Hot.

### Project tag
1px Ruled Line border, 5px radius, 0 6px padding, ink text at meta size.

### Lead row
The signature list unit. Line one is the name (600) and temperature mark; line two is the project tag, "Qualified" or "Non-qualified", and "Visit done" when true. Follow-up rows add a line with the time and the task. The action sits in a second column. Rows have 12px vertical padding and a 1px top rule. An empty list shows one muted sentence that says what to do.

### Stage tick
The pipeline rail unit: numeral, ruled tick strip, stage name, all one button. Hover and selected use Concrete Ground; selected also gets the lime pin, an ink 600 name and `aria-pressed="true"`.

### Summary figure
Optional icon, Oswald count, muted label, inline. No box.

### Panel
Chalk Surface, 12px radius, 20px padding (14px 12px on phone). The header holds a title and a muted hint on one baseline, 12px above the content.

### Inputs and dialog
Labels sit above fields (500, 4px gap). Fields are 44px with Concrete Ground fill, 1px Control Edge border, 8px radius. The dialog is 400px at most, 12px field gap, actions right-aligned with Cancel before the primary.

### Navigation
A left sidebar on the surface tone: brand flag and wordmark, agency name, then Dashboard, Leads, Follow-ups (with the overdue count and clock) and Meetings as 44px rows with an 18px icon. The current item is a ground tile, ink 600, with its icon in Action Blue; others are muted and get the ground tile on hover. The signed-in user, the theme switch and Sign out sit at the foot. From 761 to 1023px it collapses to an icon rail; at 760px and below it becomes the fixed bottom bar plus More (theme, account, sign out in a sheet) and a slim top bar with the wordmark.

### Stage mark
In tables a stage is a 2px ink tick plus the stage name, never a coloured pill.

### Board column
A column per stage. The head is the stage name (Plex 600, 13px) and an Oswald count (30px) standing on a tape strip; the strips run on across the column gaps so the six heads read as one tape. Cards are Chalk Surface, 1px Ruled Line border, 12px radius, 12px padding, carrying the lead-row content plus a footer of WhatsApp and a "Move to" select (the touch and keyboard way to change stage). Cards under Visit scheduled add "Mark visit done". A drop target shows a 2px dashed ink outline. On desktop the first column sits on the content edge and the board scrolls to the right edge of the window; on phones each column is the screen width less 56px, snapping, with the next one peeking in.

### Floating Add lead
Primary button, 48px tall, 8px radius, plus icon, fixed bottom right (24px; above the bottom bar on phones). Hidden while the bulk bar is up.

### Bulk bar and Undo toast
Both are an inverted strip, Survey Ink fill with Chalk text, 12px radius, centred at the bottom. The bulk bar shows the count, a stage select, Move and Cancel; the only bulk action is Move to stage. Every move, done and visit change shows an Undo toast for 6 seconds. They fade and rise 8 to 12px; with reduced motion they only fade.

### Day tape
The Follow-ups signature: the working day, 9 am to 9 pm, as a ruled tape with hour ticks and half-hour minor ticks. Every open follow-up today is a temperature flag staked at its time, a button that jumps to its row. Flags closer than 30px alternate between two heights. The past is shaded (Concrete Ground by day, Ruled Line by night) and the lime pin, outlined in ink, stands at now.

### Tabs
Text tabs on a 1px rule, each with an Oswald count (20px). The selected tab is ink 600 over a 2px Action Blue line that slides to it. Arrow keys move between tabs. On phones the labels shorten so every tab shows.

### Contact actions
WhatsApp opens `wa.me/92…` with the lead's number and a pre-filled greeting. Rows whose follow-up is a call also get a plain Call button (`tel:+92…`). Overdue rows fill the WhatsApp button.

### Complete dialog
Outcome chips (Interested / Call back, No answer, Visit booked) are required; a note is optional; the next follow-up is optional with "In 2 days" chosen by default, plus Tomorrow, Pick a date and None. Visit booked sets the next type to Site visit and turns None off, so a booked visit is always on the calendar.

### Calendar
Meetings hang on a vertical tape: hours from 9 am to 9 pm run down a 2px ink rule with hour and half-hour ticks, and days run across, with hour gridlines in Ruled Line. Past days are lightly shaded. Today's head is ink 600 with the lime pin, and an ink line with the pin marks now. A meeting block is Chalk Surface with a 1px Control Edge border and 8px radius; it shows the time with the temperature flag and word, then the type icon and lead name, then the project. Done blocks are dashed. Overlapping meetings split the column into lanes. Clicking a day head opens that day; clicking an empty slot books at that time. Site visits and office meetings share the one calendar.

### Day agenda
A week strip of seven day buttons (weekday, Oswald date, meeting count) with the lime pin over the chosen day. Below it, meeting rows hang off one continuous vertical ink tape, with a tick at each time and, on today, a now rule. Actions sit in fixed slots: Call, WhatsApp, Details. Phones open here.

### Lead page
The lead's name and TempMark sit on the ground with their meta line, then the next open follow-up in ink (overdue with the clock). A stage tape shows the six stages with the date each was reached, the lime pin on the current one and a dashed future; tapping a stage moves the lead, with Undo. History sits in tabs (Activity, Follow-ups, Meetings, Notes), the activity hanging off a vertical ink tape. Wide screens add a right column with Contact, Actions, Temperature and Requirements; narrower screens get a bottom bar (Call, WhatsApp, Actions) whose Actions open a sheet. After a site visit the temperature is locked: the current value keeps full ink with a lock icon, the others dim.

### Lead form
Chalk fieldsets on the ground (Contact, Project and pipeline, Requirements), labels above, chips for single choices. Only name, mobile and project are required; new leads default to Non-qualified and Warm. Optional choices clear when tapped again. Budget is a min–max in lakh with a live Oswald readout in lakh and crore. A mobile already on another lead shows a link to that lead. Errors are inline and counted in a top alert; Cancel and Save sit in a sticky bar.

### Motion
One ease, `cubic-bezier(.16,1,.3,1)`. The focus pin glides 420ms between stages; lists and cards that reorder glide 320 to 340ms from their old place; counts roll for 320 to 360ms; new items fade and rise 6px. Hover and press are colour changes and a .97 press. Theme and List/Board switches crossfade. With reduced motion, positions jump and only short fades remain.

## Do's and Don'ts

### Do:
- **Do** show temperature, project and qualification on every lead row, on every screen.
- **Do** pair each temperature colour with its flag and word.
- **Do** mark overdue with the clock icon and 600 ink text.
- **Do** keep touch targets at 44px or more.
- **Do** design and check both light and dark.

### Don't:
- **Don't** use pink, orange or blue flag colours for anything but lead temperature.
- **Don't** colour overdue text.
- **Don't** build white-card SaaS dashboard grids; figures sit on the ground and the pipeline is a tape, not a chart.
- **Don't** add drop shadows.
- **Don't** use gold for temperature or as a decorative fill; gold is for actions, focus and current location.
