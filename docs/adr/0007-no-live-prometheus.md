# 0007: No live connection to Prometheus

## Context

Pulling a history straight from Prometheus would save a step. Either the server would fetch from a URL the user gives, or the browser would.

## Decision

Neither. Users export with `query_range` (or any tool that writes CSV) and load the file.

## Consequences

- The server never makes requests to addresses a user chose, which removes a whole class of request forgery against internal networks.
- Most Prometheus servers are not reachable from a browser on another origin anyway (CORS, VPNs, auth proxies), so a browser fetch would fail for most teams.
- The README gives the exact `query_range` call, so the export is one command.
