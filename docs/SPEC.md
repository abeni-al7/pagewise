# Pagewise spec

## The problem

Teams that adopt SLOs are told to alert on error budget burn rate instead of raw error rate. The usual recipe is the multiwindow, multi-burn-rate policy from the Google SRE workbook: page when the last hour burned budget 14.4 times faster than sustainable and the last five minutes agree, page at 6 times over six hours, open a ticket at 1 times over three days. Tools like Sloth and Pyrra will write those Prometheus rules for you.

What none of them do is tell you how the rules would have behaved on your own traffic. Would the 14.4x rule have caught last month's eight-minute outage, or would it have stayed quiet until a fifth of the monthly budget was gone? Would a two-minute blip during a deploy have woken someone at 3am? How long does the page keep firing after the fix, because the one-hour window still remembers the outage? People find out in production.

## What Pagewise does

Pagewise replays an error-rate history against several alerting policies at once and scores each one.

1. Load a history: one minute per row, with good and total request counts (CSV, or the JSON a Prometheus `query_range` call returns for two series). Or open one of the built-in synthetic histories.
2. Set the SLO target (for example 99.9%) and the budget period (30 days).
3. Mark incidents on the timeline by dragging across them, or keep the marks a built-in history ships with. Each mark says whether the event should page, should open a ticket, or should stay quiet.
4. Pagewise evaluates every policy minute by minute, exactly as Prometheus would, and shows when each one fired.
5. A scorecard compares the policies:
   - incidents caught, out of incidents that should page
   - time to page for each incident
   - budget spent before the page, as a percent of the period's budget
   - noisy pages: firing that does not overlap any marked incident, or overlaps one marked "stay quiet"
   - reset time: how long the alert keeps firing after the incident ends
6. Edit a policy (burn-rate factor, long window, short window, page or ticket) and the scorecard updates.
7. Export the chosen policy as Prometheus recording and alerting rules.

## Policies built in

- Error ratio above 1% for 5 minutes. The common first attempt.
- Single window: one-hour burn rate above 14.4.
- Workbook: the multiwindow, multi-burn-rate policy (14.4x over 1h and 5m, page; 6x over 6h and 30m, page; 1x over 3d and 6h, ticket).
- A custom policy that starts as a copy of the workbook and can be edited.

## Built-in histories

All synthetic, generated from a fixed seed, and labelled as synthetic in the interface. Fourteen days of a request rate with a daily cycle, a background error ratio near 0.02%, and Poisson noise. Each has incidents already marked:

- Checkout outage: a hard 100% failure for 9 minutes (should page).
- Slow leak: 0.4% errors for 30 hours after a bad config (should open a ticket).
- Dependency brownout: 3% errors for 4 hours (should page).
- Deploy blips: three 90-second spikes to 8% during rolling deploys (should stay quiet).
- Flapping: an upstream that fails for 2 minutes every 15 minutes for 3 hours (should page).

## Explain

With the user's own Gemini key, Pagewise can write a short note comparing the policies on this history: which one it would pick and why, citing incidents and policy rows by number. Only the scorecard numbers and the incident labels are sent, never the raw series. The key stays in the browser.

## Sharing

A tuned scenario can be shared as a link: the history (downsampled to one point per minute, at most 30 days), marks, SLO and policies. Links expire after 30 days and can be deleted by the person who made them. The share server is the only backend; everything else runs in the browser.

## CLI

`pagewise backtest history.csv --slo 99.9 --policy workbook` prints the scorecard. `pagewise rules --slo 99.9 --policy workbook --job checkout` prints Prometheus rules. With `--marks marks.json`, the backtest can fail a CI job when a policy misses an incident that should page.

## Out of scope

- Connecting to a live Prometheus. The server would have to reach arbitrary internal URLs, which is a request-forgery risk, and the browser usually cannot reach Prometheus either. Users export with `query_range` and load the file.
- Latency SLOs. The first version is about request success ratio.
- PromQL parsing of existing rules. Policies are described as factor and windows, which covers how burn-rate alerts are written in practice.

## Done means

A senior engineer loads the checkout history and, within a minute, can say which policy misses the slow leak, which one pages on deploy blips, and what the workbook policy's cost is in budget spent before the outage pages.
