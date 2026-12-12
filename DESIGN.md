---
name: Pagewise
description: A scorer's form for SLO alert policies, ruled in printed green with red and blue scorer's ink.
colors:
  form: "#ffffff"
  form-2: "#f5f9f6"
  rule: "#d5e4da"
  rule-2: "#a9c8b4"
  rule-3: "#6f9a80"
  cover: "#1d4a37"
  cover-2: "#255c45"
  cover-3: "#2f6e53"
  cover-ink: "#eef5f0"
  cover-ink-2: "#b9d2c3"
  cover-line: "#3b7a5f"
  print: "#23573f"
  ink: "#1f2427"
  ink-2: "#4b5459"
  ink-3: "#69737a"
  red: "#c0122c"
  red-wash: "#fbe8eb"
  red-wash-2: "#f4c9d0"
  blue: "#1e4fae"
  blue-wash: "#e7eefa"
  blue-wash-2: "#b9c9ea"
  quiet-wash: "#eceeec"
  red-on-cover: "#ff8f86"
  focus: "#1d4a37"
  select: "#d3e8db"
typography:
  display:
    fontFamily: "Sofia Sans Condensed Variable, Sofia Sans Condensed, Sofia Sans Variable, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 720
    lineHeight: 1.15
  title:
    fontFamily: "Sofia Sans Condensed Variable, Sofia Sans Condensed, Sofia Sans Variable, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 720
    lineHeight: 1.2
  label:
    fontFamily: "Sofia Sans Condensed Variable, Sofia Sans Condensed, Sofia Sans Variable, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 650
    lineHeight: 1.15
  body:
    fontFamily: "Sofia Sans Variable, Sofia Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  body-sm:
    fontFamily: "Sofia Sans Variable, Sofia Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  tick:
    fontFamily: "Sofia Sans Variable, Sofia Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    fontFeature: "tnum"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    lineHeight: 1.5
rounded:
  sm: "2px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
components:
  button:
    backgroundColor: "{colors.form}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "38px"
  button-hover:
    backgroundColor: "{colors.form-2}"
    textColor: "{colors.ink}"
  button-primary:
    backgroundColor: "{colors.cover}"
    textColor: "{colors.cover-ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.cover-3}"
    textColor: "{colors.cover-ink}"
  button-danger:
    backgroundColor: "{colors.form}"
    textColor: "{colors.red}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "38px"
  button-danger-hover:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.red}"
  button-small:
    typography: "{typography.body-sm}"
    height: "32px"
  rail-button:
    backgroundColor: "transparent"
    textColor: "{colors.cover-ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "6px 8px"
    height: "36px"
  rail-button-hover:
    backgroundColor: "{colors.cover-2}"
  rail-input:
    backgroundColor: "{colors.cover-2}"
    textColor: "{colors.cover-ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "36px"
  field-input:
    backgroundColor: "{colors.form}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "38px"
  tag:
    backgroundColor: "transparent"
    textColor: "{colors.print}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "24px"
  segmented-option-on:
    backgroundColor: "{colors.select}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "32px"
  table-head:
    backgroundColor: "{colors.form-2}"
    textColor: "{colors.print}"
    typography: "{typography.label}"
    padding: "0 10px"
    height: "44px"
  table-row:
    backgroundColor: "{colors.form}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "0 10px"
    height: "42px"
  table-row-hover:
    backgroundColor: "{colors.form-2}"
  table-row-selected:
    backgroundColor: "{colors.select}"
---

# Design System: Pagewise

## Overview

**Creative North Star: "The Scorer's Form"**

Pagewise is a cricket scorebook turned to alert policies. The ground is a white scoring form ruled in pale printed green. The scorebook's green cloth cover wraps the left rail and the header band above the work, so the form always sits inside its binding. Figures are written in graphite, and two scorer's inks carry meaning: red for pages and misses, blue for tickets. Every policy bats through the same recorded history, and the page reads like a filled-in innings: a worm of budget spent, a ball-by-ball lane per policy, and a ruled scorecard.

The density is that of a working form, not a dashboard of tiles. Structure comes from rules and ruled rows, never from floating cards. Corners are nearly square (2px). Numbers sit in fixed cells with tabular figures so a column never shifts when a value changes. The one confirmed visual rejection is the category's dark wall of line charts with red and green threshold bands: Pagewise stays on light paper, and green is the colour of the printing, never a verdict.

The signature is the worm with wickets. Each policy's pages fall on the budget curve as wicket marks; the selected policy is drawn in full ink while the others recede to washes, in the chart, in the lanes and in the scorecard's selected row.

**Key Characteristics:**
- White form, pale green rules, green cloth cover on the rail and header band.
- Graphite figures; red ink means page or miss, blue ink means ticket.
- Sofia Sans for prose and figures, Sofia Sans Condensed for every printed head.
- Rules and ruled rows instead of cards; 2px corners throughout.
- Tabular figures everywhere, right-aligned in fixed-width columns.
- The selected policy in full ink, the rest receding.

## Colors

A printed-green stationery palette: one cloth green family, a graphite ink family, and two scorer's inks with their washes.

### Primary
- **Scorebook Cover Green** (cover): the cloth of the rail, the header band over the work column, the primary button, and the focus ring. Its lighter steps (cover-2, cover-3) are the rail's raised field backgrounds, rail hover, the selected policy row in the rail, and primary hover. Cover line marks rules inside the cloth.
- **Cover Ink** (cover-ink, cover-ink-2): pale green-white type on the cloth; the second step is secondary text and field labels in the rail.
- **Printed Green** (print): the colour of the form's own printing. Column heads, field labels, axis titles, the end-of-budget line, the 2px rule under block and panel heads, rank numbers, and good outcomes.

### Secondary
- **Scorer's Red** (red): pages, misses, noisy pages, invalid input, and destructive actions. Red-wash and red-wash-2 are its washes: incident bands that should have paged, the budget overflow region, receded wickets of unselected policies, and the danger button hover.
- **Bail Red on Cover** (red-on-cover): a lighter red that survives on the green cloth; used for the bail in the logo and the border of the rail's error note.

### Tertiary
- **Scorer's Blue** (blue): tickets. Ticket threshold lines, open ticket marks on the worm, ticket episodes in the lanes, and the ticket expectation key. Blue-wash and blue-wash-2 are the ticket incident band and receded ticket episodes.

### Neutral
- **Form White** (form): the page ground, inspector, inputs and secondary buttons.
- **Printed Tint** (form-2): the faint green behind table heads, the YAML block and citations; also hover on rows and secondary buttons.
- **Rule Green** (rule, rule-2, rule-3): three weights of printed rule. Rule for row lines and grid; rule-2 for heavier section rules, table head bottoms, and input borders; rule-3 for secondary button borders, tag borders and the chart baseline.
- **Graphite** (ink, ink-2, ink-3): figures and text in three strengths. Ink for figures and the worm line; ink-2 for secondary text and burn bars; ink-3 for ticks, hints and receded lane names.
- **Quiet Wash** (quiet-wash): the grey behind incidents that should stay quiet, under a graphite hatch.
- **Selection Green** (select): selected rows, the segmented control's chosen option, text selection, and the chart's drag brush.

### Named Rules
**The Two Inks Rule.** Red means a page or a miss; blue means a ticket. Neither is used for decoration, branding or emphasis. Errors and destructive actions borrow red because they are misses of their own kind.

**The Printing Is Green Rule.** Green on the form is printing, not a verdict. Good outcomes are written in printed green type, never in a traffic-light success green, and there is no green fill for "passing".

**The Cloth Binds The Form Rule.** Cover green owns the rail, the header band, and the single primary action in a block. The work area itself stays white.

## Typography

**Display Font:** Sofia Sans Condensed (variable, with Sofia Sans and system-ui fallback)
**Body Font:** Sofia Sans (variable, with system-ui fallback)
**Label/Mono Font:** Sofia Sans Condensed for printed heads; the platform monospace stack for YAML and pasted keys.

**Character:** A plain humanist sans for figures and sentences, with its condensed cut doing the work of a scorebook's printed column heads. The pairing reads as one family set in two widths, the way a printed form looks.

### Hierarchy
- **Display** (720, 1.5rem, 1.15): the history name in the header band. The brand name in the rail uses the same size at 700 with a line height of 1.
- **Title** (720, 1.125rem, 1.2): block heads (Scorecard, Incidents) and the inspector panel head, each sitting on a 2px printed-green rule.
- **Label** (650, 0.8125rem, 1.15): table column heads, field labels, fact terms, rule window labels, citations. Always condensed, always printed green on the form.
- **Body** (400, 0.9375rem, 1.45): table cells and running text. Tabular figures are on for the whole document. Notes cap at 60ch.
- **Body small** (400 to 600, 0.8125rem): secondary meta, legend, readout, rail buttons and policy names, tags, block notes.
- **Tick** (400, 0.75rem): chart axis ticks and axis sub-labels in ink-3; day ticks step up to 650 in ink-2.
- **Code** (0.75rem, 1.5): the exported YAML block on the printed tint.

Weights are drawn from a variable axis and lean heavy for heads (650 to 760). Selection is shown by stepping weight up, not by changing family or colour alone: a selected policy name goes from 650 to 760 in the scorecard and from 560 to 720 in the rail.

### Named Rules
**The Condensed Heads Rule.** Every printed head on the form (column heads, lane labels, axis titles, field labels, panel and block titles) is set in Sofia Sans Condensed. Prose and figures are never condensed.

**The Fixed Cell Rule.** Every figure uses tabular numerals, numeric columns are right-aligned with fixed widths (64px, 54px under 1240px), and columns never shift as values change.

**The No Caps Rule.** Heads are sentence case with no added tracking. The form's hierarchy comes from width, weight and the green rule, not from uppercase labels.

## Layout

A three-column shell: the green rail (248px), the work column (fluid), and the inspector (328px), the rail and inspector each sticky at full viewport height. The work column opens with the green header band, which bleeds to the column edges, then the legend bar, the chart, the policy lanes, and the blocks below (Scorecard, Incidents), each block separated by 32px.

The chart and the lanes share one label gutter (176px, 92px under 640px wide) and one time axis, so every lane mark sits directly under the moment it scored on the worm. The chart stacks the cumulative budget worm (196px) over a log-scale burn-rate plot (78px), with a 40px band of incident labels on top and a right margin (84px, 46px narrow) for threshold labels. Lanes are 30px rows.

Spacing runs on a 4px base scale (4, 8, 12, 16, 24, 32, 48). Rows are 42px in the scorecard and incidents tables, 34px in the inspector's mini tables, 36 to 38px for controls.

Under 1240px the inspector leaves the grid: it sits below the work column as a ruled section, and opens as a fixed right drawer (328px, full width under 860px) when an incident or policy is picked. Under 860px the rail folds into a green band above the work with a disclosure for its lower sections, and the scorecard table is replaced by stacked ruled score blocks with a three-column fact grid.

**The Shared Axis Rule.** Anything drawn against time uses the chart's gutter and x scale. Durations are drawn true to time on that one axis.

## Elevation & Depth

The form is flat. Depth comes from the cloth: the green cover reads as the binding behind and around the white sheet, and separation inside the sheet is done with rules of three weights and the printed tint behind table heads. There is one shadow in the system, used only when the inspector floats as a drawer over the work under 1240px. Invalid inputs add a 1px red ring as a second border, not as elevation.

### Shadow Vocabulary
- **Drawer lift** (`box-shadow: 0 6px 20px rgb(29 74 55 / 0.16), 0 1px 3px rgb(29 74 55 / 0.12)`): the inspector drawer when it covers content. Tinted with cover green rather than black.

### Named Rules
**The Flat Form Rule.** Nothing on the sheet casts a shadow. A surface gets the drawer lift only when it actually floats over other content.

## Shapes

Corners are 2px on every control, tag, field, citation, segmented option and the YAML block; nothing is pill-shaped or softly rounded. Borders are 1px, with 2px reserved for the printed-green rule under block and panel heads, the inspector's top rule when it docks below the work, and the drop target's dashed outline. Dashed and dotted lines are part of the form's vocabulary: vertical grid lines are dashed 2 3, threshold guides 5 3, pending spans 4 3, and wicket drop lines dotted 1 2.

The chart has its own small set of marks: filled red circles with a white stroke for pages (wickets), open blue circles for tickets, square numbered flags for incidents (filled red for page, open blue for ticket, hatched graphite for quiet), and 10px expectation keys in the legend that repeat the same three treatments.

## Components

### Buttons
Plain ruled buttons, firm and quiet.
- **Shape:** nearly square (2px), 38px tall, 12px side padding, 650 weight, optional 14 to 16px line icon with a 6px gap.
- **Primary:** cover green fill with cover ink text. One per block at most (Export rules, Tune a copy).
- **Default:** white with a rule-3 border; hover moves to the printed tint with a printed-green border.
- **Danger:** white with red border and red text; hover adds the red wash.
- **Small:** 32px tall with small body text, used for in-context actions such as "Show all".
- **Rail button:** transparent on the cloth with a cover-line border, small text at 560, hover lifts to cover-2.
- **Icon button:** 36px square, no border, ink-2; hover fills with the printed tint.
- **Hover / Focus:** background and border transitions at 140ms on the ease-out curve; focus is a 2px cover-green outline offset 2px (cover ink inside the rail). Disabled drops to 50% opacity.

### Chips (tags and expectation keys)
- **Tag:** 24px tall, 1px rule-3 border, printed-green small text at 600. In the header band it turns to cover ink with a cover-ink-2 border. Used for "Synthetic data" and "Shared".
- **Expectation key:** a word with a 10px key square: filled red for "Should page", open blue square for "Should open a ticket", graphite hatch for "Should stay quiet". The word is always present.

### Cards / Containers
There are no cards. Content blocks are open sections under a title on a 2px printed-green rule. On small screens the scorecard becomes ruled score blocks separated by rule-2 lines, each with a three-column grid of ruled fact cells.
- **Corner Style:** square edges; only controls take the 2px radius.
- **Background:** form white; the printed tint only behind table heads, code and citations.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Internal Padding:** inspector panels pad 16px; heads 12px 8px 12px 16px.

### Inputs / Fields
- **Style:** 38px tall, 1px rule-2 border, 2px radius, white ground, 8px side padding; label above in condensed printed green. Rule editor fields are 32 to 34px with small text.
- **On the cloth:** 36px, cover-2 ground, cover-line border, cover ink text; a suffix (such as %) sits inside the right edge.
- **Hover / Focus:** border steps to rule-3 on hover; the global 2px cover-green focus outline.
- **Error:** border turns red with a 1px red ring and a red message line below; block errors sit in a red-bordered note on the red wash. On the cloth the error note uses the bail red border.
- **Segmented control:** a rule-2 bordered strip with 3px inset; options are 32px, small text at 600 in ink-2; the chosen one fills with selection green in ink.

### Navigation (the rail)
The rail is the scorebook cover: brand mark and name at the top, then ruled sections (History, Objective, Policies) separated by cover-line rules, and the rail actions pinned at the bottom. Section heads are condensed 650 in cover ink. The policy list shows a checkbox and name per policy; the selected policy row fills with cover-3 and steps to 720 weight; hidden policies are struck through in cover-ink-2.

### Scorecard table (signature)
The ruled scorecard: policies as rows ranked by missed incidents, then noisy pages, then budget before the page. Heads are 44px, bottom-aligned, condensed printed green on the printed tint, with sort buttons that wrap to 9ch. Rows are 42px with rule lines and vertical rules between numeric columns. Rank is condensed bold in printed green. Hover tints the row; the selected row fills with selection green and its name steps to 760. Bad counts are written in red ink.

### Worm with wickets (signature)
The cumulative budget line in graphite (2px), drawn against the period budget with the 100% end-of-tape line in printed green (2px) and any overflow above it in red wash. The selected policy's pages fall on the worm as red wickets with dotted drop lines and its tickets as open blue circles; other policies recede to red-wash-2 wickets and blue-wash-2 rings. Incident bands run through both plots in red wash, blue wash or quiet hatch, with numbered flags above.

### Policy lanes
One ball-by-ball strip per policy on the shared axis. Names are right-aligned, condensed, ink-3 at 600; the selected lane's name goes to ink at 760. Page episodes are full-height bars and ticket episodes thin 4px bars: full red and blue in the selected lane, washes in the others. Noisy pages carry a graphite outline.

## Do's and Don'ts

### Do:
- **Do** separate content with rules (rule, rule-2, rule-3) and put a 2px printed-green rule under every block and panel title.
- **Do** keep the green cloth to the rail, the header band and one primary action per block.
- **Do** set every printed head in Sofia Sans Condensed and every figure in tabular numerals, right-aligned in fixed-width columns.
- **Do** draw the selected policy in full ink and let the others recede to their washes.
- **Do** pair every state (page, ticket, quiet, missed, noisy) with a word or a mark, never colour alone.
- **Do** keep corners at 2px on every control.
- **Do** place anything time-based on the chart's shared gutter and axis.

### Don't:
- **Don't** wrap content in cards with shadows or rounded corners; the only shadow is the floating drawer.
- **Don't** use red or blue for anything except pages, misses, tickets, errors and destructive actions.
- **Don't** use a success green or a red and green threshold palette; green is the printing.
- **Don't** move to a dark chart wall; the form stays white.
- **Don't** set heads in uppercase or add letter spacing to labels.
- **Don't** let a numeric column change width as values update.
