# 0001: The backtest runs in the browser, in the same package the CLI uses

## Context

An error-rate history is operational data a team may not want on someone else's server: traffic levels, outage times, which service fell over when. The backtest itself is arithmetic over two arrays. Fourteen days at one point per minute is 20,160 rows; even 90 days is under 130,000.

## Decision

Reading, evaluating, scoring and rule generation live in `@pagewise/core`, plain TypeScript with no runtime dependencies. The page imports it directly and recomputes on every change; the CLI runs the same files with Node, which strips the types itself. The server never computes anything.

## Consequences

- A loaded file stays in the tab unless the user makes a share link.
- Editing a threshold updates the scorecard at once: a full backtest of three policies over 14 days takes a few milliseconds, so there is no worker and no loading state.
- The CLI in CI and the page cannot disagree, because there is only one implementation.
- Histories are capped at 90 days so the arrays stay small on any laptop.
