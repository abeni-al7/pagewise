# 0004: Sharing stores the scenario, nothing else, for 30 days

## Context

A tuned policy is most useful in a pull request or an on-call review, where the reviewer should see the same scorecard. That needs a link, which needs a server. The server should hold as little as possible and be easy to reason about.

## Decision

- The page sends a scenario: SLO, budget period, policies, incident marks, and either the name of a built-in history or the uploaded history as per-minute counts (at most 30 days).
- The Go server decodes it into fixed structs, rejects unknown fields, checks every limit, and stores the re-encoded struct. What is stored can only contain the known fields.
- The id is 16 random bytes. The response carries a 32-byte delete key; the server keeps only its SHA-256 and compares it in constant time.
- Links expire after 30 days; an hourly sweep deletes expired rows, and reads ignore them before the sweep runs.
- Write requests must come from an allowed origin, as JSON (a form post is refused). Each address may make 20 links an hour, counting refused attempts, and read 120 times a minute.
- The page validates a loaded scenario again with the core's own checks before using it.

## Consequences

- A link is unguessable, and the only way to remove it early is the key held by the browser that made it.
- The server has no accounts and nothing to log in to.
- An uploaded history becomes readable by anyone with the link. The share panel says so before the link is made.
