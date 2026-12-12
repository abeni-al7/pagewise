# Architecture

Pagewise is a static page with a small share server beside it. Everything that computes runs in the browser or the CLI.

```
            browser tab                                   Render (Frankfurt)            Neon
  ┌──────────────────────────────────┐              ┌───────────────────────┐      ┌──────────────┐
  │ web (React)                      │   POST/GET   │ pagewise-api (Go)     │ SQL  │ pw_scenarios │
  │   chart, lanes, scorecard        │ ───────────► │  origin check, limits │ ───► │  (jsonb)     │
  │   panels: incident, policy,      │  /api/...    │  validate, store      │      └──────────────┘
  │   export, share, explain         │              └───────────────────────┘
  │        │                         │
  │        ▼                         │   streamGenerateContent (user's key)
  │ @pagewise/core ─────────────────────────────────────────────► Gemini
  └──────────────────────────────────┘
  pagewise backtest / rules  (Node, same core)
```

## Core (`core/src`)

| File | Job |
| --- | --- |
| `history.ts` | Reads CSV (good+total, errors+total, or a ratio column) and Prometheus `query_range` JSON into two per-minute arrays. Gaps become zero traffic. |
| `policy.ts` | Rules as threshold plus long window, optional short window, optional hold. The three built-in policies. Duration parsing. |
| `evaluate.ts` | Prefix sums and minute-by-minute evaluation into alert episodes (docs/adr/0002). |
| `score.ts` | Period budget, cumulative budget spent, scoring against marked incidents, ranking (docs/adr/0003). |
| `scenario.ts` | The seeded synthetic checkout history and its five marks. |
| `rules.ts` | Prometheus recording and alerting rules (docs/adr/0006). |
| `share.ts` | The shared scenario format and its checks. |
| `cli.ts` | `pagewise backtest` and `pagewise rules`. |

## Web (`web/src`)

`App.tsx` holds the state: history, SLO, budget period, policies, marks, the selected policy, the zoomed view and the open panel. The backtest is a `useMemo` over those, so any edit recomputes the whole scorecard.

- `Chart.tsx` draws the cumulative budget (the worm) and burn per bucket on a log scale (the Manhattan) on one time axis, with incident bands, the selected policy's pages as wickets and its thresholds as guides. Dragging selects a span.
- `Lanes.tsx` draws each policy's firing on the same axis.
- `Scorecard.tsx` and `Incidents.tsx` are the two ruled tables.
- `Inspector.tsx` holds the right-hand panels; `SharePanel.tsx` and `ExplainPanel.tsx` talk to the share server and Gemini.

## Server (`server`)

Go standard library plus pgx. `internal/api` has the handlers, the origin check, the limiter and the scenario validation; `internal/store` has the Postgres and in-memory stores. Configuration is by environment variable (docs/DEPLOY.md).

## Trust boundaries

- File contents: parsed by the core with explicit checks; never sent anywhere unless shared.
- Shared scenarios: validated by the server into fixed structs, then validated again by the page on load.
- Gemini answers: rendered as text; citations become buttons only when they name a real policy or incident.
- Export: the service name and selectors are checked before they reach the YAML.
