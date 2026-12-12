# Pagewise

**Backtest SLO alerts before they page anyone.** Load an error-rate history, mark the incidents that mattered, and Pagewise replays every alert policy over it, minute by minute, the way Prometheus would. For each policy it shows:

- which incidents it caught
- how fast it paged, and how much of the error budget was already gone
- which pages were noise
- how long the page kept firing after recovery

Then it exports the policy you chose as Prometheus rules.

Live: [pagewise-slo.vercel.app](https://pagewise-slo.vercel.app)

![Pagewise demo](docs/media/pagewise-demo.gif)

## Why

The SRE workbook's multiwindow, multi-burn-rate policy is the standard advice for SLO alerting, and tools like Sloth and Pyrra generate the rules. None of them tells you how those rules would have behaved on your own traffic. Pagewise does that before the rules go live, and in budget terms.

On the built-in history:
- The one-hour burn rule never notices a 30-hour slow leak.
- A plain "error ratio over 1% for 5 minutes" rule pages three times on routine deploy blips, and lets 24% of the month's budget go during a nine-minute outage.
- The workbook policy catches everything but pages four separate times while an upstream flaps.

The history is synthetic, generated from a fixed seed, and labelled as such in the app.

## What it does

- **Histories:** CSV with `timestamp` plus `good,total`, `errors,total` or `error_ratio`; or Prometheus `query_range` JSON. Up to 90 days at one point per minute. It stays in the browser.
- **Incidents:** drag across the chart (or type times) and say whether the incident should page, open a ticket or stay quiet.
- **Policies:** three built in (raw threshold, one-hour burn, the workbook's multiwindow policy). Tune a copy: change factors, windows, holds, add or remove rules. Up to six side by side.
- **Scorecard:** caught, noisy pages, pages for ticket-level incidents, time to page, budget before the page, reset, totals. Ranked by misses, then noise, then speed.
- **Export:** recording and alerting rules for the selected policy, with your own selectors.
- **Share:** a link to the scenario that expires after 30 days. The browser that made it can delete it.
- **Explain:** with your own Gemini key, a short comparison citing policies and incidents by row. Gemini sees the scorecard, never the history.

## Getting a history out of Prometheus

```sh
curl -sG "$PROM/api/v1/query_range" \
  --data-urlencode 'query=sum(rate(http_requests_total{job="checkout",code=~"5.."}[1m])) / sum(rate(http_requests_total{job="checkout"}[1m]))' \
  --data-urlencode "start=$(date -d '-14 days' +%s)" --data-urlencode "end=$(date +%s)" \
  --data-urlencode 'step=60' > history.json
```

A ratio weighs every minute the same. For traffic-weighted budgets, save the errors and total rates as `{"errors": <response>, "total": <response>}`.

## CLI

```sh
cd projects/pagewise && npm install
node core/src/cli.ts backtest --scenario checkout
node core/src/cli.ts backtest history.csv --slo 99.9 --marks incidents.json --policy workbook --fail-on missed
node core/src/cli.ts rules --service checkout --policy workbook --slo 99.9 > slo-rules.yaml
```

`--fail-on missed` exits 1 when the policy misses an incident marked "page", so a rules change can be checked in CI against a stored history.

## Running locally

```sh
cd projects/pagewise
npm install
npm test                            # core and web
(cd server && go test ./... && go run ./cmd/pagewise-api)   # share server on :8794, in memory
(cd web && npm run dev)             # http://localhost:5184
```

## Layout

| Path | What |
| --- | --- |
| `core/` | History readers, evaluation, scoring, rule export, CLI. No runtime dependencies. |
| `web/` | React page: chart, lanes, scorecard, panels. |
| `server/` | Go share server (standard library and pgx). |
| `docs/` | [Spec](docs/SPEC.md), [architecture](docs/ARCHITECTURE.md), [decisions](docs/adr), [deploying](docs/DEPLOY.md), [schema](docs/schema.sql). |

## Security notes

- Histories never leave the browser unless shared. Explain sends only summary numbers and names.
- The share server accepts writes only from the site's origin and only as JSON. It validates into fixed structs, rejecting unknown fields, and limits size, rate and lifetime. It stores only a hash of each delete key.
- The database login the server uses can read and write rows, not change the schema.
- No feature fetches from a URL a user supplies ([ADR 0007](docs/adr/0007-no-live-prometheus.md)).
