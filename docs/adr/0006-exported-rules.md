# 0006: Exported rules are one alert per rule, built from the tested policy

## Context

The promise is that the rules you export are the rules you tested. The workbook usually writes a policy as one alert per severity joined with `or`, but that cannot give each rule its own `for`.

## Decision

- One recording rule per distinct window, named `slo:sli_error:ratio_rate<window>` with an `slo` label.
- One alert per policy rule, all with the same alert name and distinguished by `severity` and `window` labels, each with its own `for` when it has a hold.
- Thresholds are written as `(burn * (1 - SLO))`, so a reviewer can read the factor.
- The service name must match `[a-z][a-z0-9_-]*`, and selectors must be one line without backticks. Both are checked before any YAML is written, so user text cannot add keys or rules.

## Consequences

- The output drops into a Prometheus rules file or a PrometheusRule resource without edits.
- Separate alerts per rule mean a burst can fire more than one alert at once; Alertmanager grouping by `slo` handles that.
