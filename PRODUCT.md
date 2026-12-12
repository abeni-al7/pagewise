# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the owner's brief ("use the default choices"; the owner is away and asked for the work to continue without them); no interview was run. Facts marked (inferred) are open to correction.

## Platform

web

## Stack

delegated: a TypeScript core package (history readers for CSV and Prometheus query_range JSON, windowed burn-rate evaluation, alert episodes, scoring against marked incidents, Prometheus rule generation) that runs in the browser, in the CLI and in tests. React + Vite frontend, static. A small Go API stores shared scenarios for 30 days in Neon Postgres. Gemini is called from the browser with the user's own key.

## Users

SREs and platform engineers rolling out SLO alerting for a service, and the backend engineers who will carry the pager for it. They know what an SLO is and have read that burn-rate alerts are better than threshold alerts, but have never seen how a given policy would have behaved on their own traffic. Engineering managers checking why on-call is noisy. (inferred)

## Product Purpose

Pagewise backtests SLO alert policies against a recorded error-rate history and shows, for each policy, which incidents it caught, how fast, how much error budget was gone before the page, which pages were noise, and how long the alert kept firing after recovery. Success: within a minute an engineer can say which policy to ship and what it costs.

## Positioning

Sloth, Pyrra and the cloud SLO products generate burn-rate rules or alert live, but none replays a policy over past traffic with the incidents marked. Pagewise is the dry run before the rules reach Prometheus.

## Operating Context

A browser tab on a laptop or large monitor while writing or reviewing alert rules, often next to a Prometheus or Grafana tab and a pull request for the rules file. The result goes into that pull request, an on-call review, or a postmortem action item. In CI it runs as a command against a stored history.

## Capabilities and Constraints

- Minute-resolution histories of good and total counts, up to 90 days (about 130k points) in the browser.
- The history stays in the browser unless the user shares it. Shared scenarios expire after 30 days and can be deleted by their creator.
- AI is optional and uses the user's own Gemini key; Gemini sees the scorecard and incident labels, never the series.

## Evidence on Hand

No users or testimonials. Built-in histories are synthetic, generated from a fixed seed, and must be labelled synthetic wherever they appear.

## Product Principles

1. Missed incidents come first, then noise, then speed.
2. Every number traces back to a moment on the timeline.
3. Budget is the unit: delays are shown as budget spent, not only minutes.
4. The rules you export are the rules you tested.

## Accessibility & Inclusion

WCAG 2.2 AA. Firing, missed, noisy and quiet are never colour-only: each has a word or a mark. Timeline marks and episodes are reachable and adjustable by keyboard. Reduced motion respected.
