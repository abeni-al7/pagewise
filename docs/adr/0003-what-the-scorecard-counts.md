# 0003: What the scorecard counts, and in what order it ranks

## Context

"Was this alert good?" has no answer without knowing what should have happened. Recorded data carries no labels, so Pagewise asks the user to mark incidents and say for each one whether it should page, open a ticket or stay quiet.

## Decision

- A mark is caught if an alert overlaps it or starts within 60 minutes after it ends (late, but caught).
- For a page mark: a page is caught, a ticket alone is "ticket only", nothing is missed.
- For a ticket mark: a ticket is right; a page is counted as "paged a ticket", not as noise.
- For a quiet mark: any page is noise.
- A page that overlaps no page or ticket mark is noise.
- Time to page and budget before the page are measured from the start of the mark. For a missed incident, the budget is what the whole incident spent.
- Reset is how long the last alert of the same severity kept firing after the mark ended.
- Ranking: fewest missed incidents, then fewest noisy pages, then fewest pages for ticket incidents, then least budget spent before the slowest page.

## Consequences

- The ranking follows how on-call teams weigh failure: a missed outage is worse than a noisy night, which is worse than a slow page.
- Budget is the unit for speed, because "two minutes" means nothing until you know what those two minutes cost.
- The 60-minute allowance is a judgement call, written once in `score.ts` as `LATE`.
