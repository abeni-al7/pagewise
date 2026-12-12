# 0005: Explain uses the user's own Gemini key, and sees only the scorecard

## Context

A short written comparison helps someone who reads the scorecard for the first time. The project rule is that AI features use a key the user supplies, never one the server holds.

## Decision

- The browser calls Gemini directly with the key the user pastes. The key lives in sessionStorage, or localStorage only when they tick "remember".
- The prompt holds the SLO, each policy's rules, each incident's name and expected response, and the scorecard numbers. It never holds the series.
- Policies are cited as [P1] and incidents as [I1]. The page turns known citations into links to the policy or incident, and strikes through any citation that points at nothing.

## Consequences

- The server never sees a key or a prompt.
- A test checks that the prompt holds no long numbers, so a change that leaks per-minute counts fails.
- Answers can still be wrong in judgement; they cannot cite a policy or incident that does not exist without the page showing it.
