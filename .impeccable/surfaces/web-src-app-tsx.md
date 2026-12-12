---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: []
---

# Pagewise web app

Mode: Operate. Audience: SREs and backend engineers tuning SLO burn-rate alerts. Task: load a history, compare policies, pick one, export rules.

## Direction contract

THESIS: Every alert policy bats through the same recorded history and gets a scorecard. The page is a scorer's form for alert policies, not the category's dark wall of line charts with red and green threshold bands.

OWN-WORLD: White scoring-form ground ruled in pale printed green; scorebook-cover green owns the left rail and the header band; figures in graphite; scorer's red ink for pages and misses, scorer's blue for tickets. Sofia Sans for text, Sofia Sans Condensed for column heads and lane labels, tabular figures in fixed cells. Rules and ruled rows, not cards; corners 2px.

STORY: The engineer sees budget burning over the history with incidents marked, sees where each policy paged, reads the scorecard (caught, time to page, budget before page, noisy pages, reset), edits a policy, and exports the rules they just tested.

FIRST VIEWPORT: Green rail at left: history, SLO target, budget period, policy list with show/hide. Main column: the worm chart full width, about 280px tall, cumulative budget burned against the period budget with incident bands labelled; beneath it one ball-by-ball lane per policy on the same time axis; beneath that the scorecard table, policies as rows, with Export rules at its top right. Selecting an incident opens an inspector at right.

FORM: Cricket scorebook (worm chart, wickets, scorecard), candidate 6 of 7; seed:bf857b92c23785b0. Signature move: the worm with wickets, each policy's pages falling on the budget curve as wicket marks, the selected policy in full ink while the others recede.
Raise from the transit diagram: the chosen line burns brightest, the rest recede.
Raise from the cassette j-card: the budget is a fixed tape; 100% is drawn as the end of the tape and burn past it is drawn as overflow.
Raise from the split-flap board: every figure sits in a fixed cell; columns never shift as numbers change.
Raise from the labanotation score: durations are drawn true to time on one shared axis.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
