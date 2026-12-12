-- Run once as the Neon project owner (docs/adr/0008). The API's role,
-- pagewise_api, has read_write access to tables in public and cannot run DDL.
create table if not exists pw_scenarios (
  id text primary key,
  doc jsonb not null,
  delete_hash bytea not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists pw_scenarios_expires on pw_scenarios (expires_at);
