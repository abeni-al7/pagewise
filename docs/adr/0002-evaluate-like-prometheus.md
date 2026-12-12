# 0002: Policies are evaluated minute by minute, the way Prometheus would run them

## Context

The point of a backtest is to predict what the real alerting system would have done. If the simulation smooths, interpolates or looks ahead, its numbers flatter the policy.

## Decision

- Every minute, each rule computes the error ratio over its long window and, if it has one, its short window, from prefix sums of failed and total requests. Both must be above the threshold.
- The threshold is `burn x (1 - SLO)`, or a raw error ratio for policies that ignore the SLO.
- A rule with a hold (Prometheus `for`) fires only after its condition has been true for that many consecutive minutes.
- An alert lit in minute i counts as sent at the end of minute i, so time to page and budget spent include that minute.
- Windows at the start of a history use the data available, as `rate()` does over a short range.
- Consecutive firing minutes form one episode; a gap starts a new one. A flapping alert therefore counts as several pages, as it would in Alertmanager without extra grouping.

## Consequences

- A one-hour window stays above threshold for up to an hour after an outage, and the scorecard shows that as reset time. This is the behaviour people are usually surprised by in production.
- Evaluation is O(minutes x rules), with no dependence on window length.
- Alertmanager grouping and inhibition are not modelled; the page counts what Prometheus would fire.
