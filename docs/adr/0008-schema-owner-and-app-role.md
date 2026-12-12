# 0008: The database owner creates the table; the API's role only reads and writes rows

## Context

The API needs one table. If its login could create or drop tables, a bug or a leaked connection string could do the same.

## Decision

The table in `docs/schema.sql` is created once with the Neon project owner. The API connects as `pagewise_api`, a role with SELECT, INSERT, UPDATE and DELETE on tables in `public` and nothing else. The server never runs DDL.

## Consequences

- A leaked API connection string can read or delete shared scenarios, but cannot change the schema or reach other databases.
- Schema changes are a deliberate step by the owner, written into `docs/schema.sql`.
