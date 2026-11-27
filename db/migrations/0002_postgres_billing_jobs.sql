-- ClipJung Billing, Encrypted Credentials, OAuth2, and Background Jobs Migration (Postgres)

alter table workspaces
  add column if not exists subscription_status text not null default 'inactive'
  check (subscription_status in ('inactive', 'trialing', 'active', 'past_due', 'canceled'));

create table if not exists stripe_webhook_events (
  stripe_event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  label text not null,
  encrypted_secret text not null,
  iv text not null,
  auth_tag text not null,
  last4 text not null,
  configured boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint api_keys_workspace_provider_uniq unique (workspace_id, provider)
);

create table if not exists oauth_connections (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  platform text not null check (platform in ('tiktok', 'youtube', 'facebook', 'instagram', 'x')),
  handle text not null default '',
  encrypted_access_token text not null default '',
  iv text not null default '',
  auth_tag text not null default '',
  encrypted_refresh_token text not null default '',
  refresh_iv text not null default '',
  refresh_tag text not null default '',
  scopes text not null default '',
  connected boolean not null default false,
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (space_id, platform)
);

create table if not exists background_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete cascade,
  kind text not null,
  payload_json jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'done', 'dead')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  run_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists background_jobs_due_idx on background_jobs (status, run_at);

create table if not exists dead_letter_jobs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null,
  workspace_id uuid,
  kind text not null,
  payload_json jsonb not null,
  error_message text not null,
  failed_at timestamptz not null default now()
);

alter table api_keys enable row level security;
alter table oauth_connections enable row level security;
alter table background_jobs enable row level security;
alter table dead_letter_jobs enable row level security;

create policy api_keys_tenant_isolation on api_keys for all using (
  exists (select 1 from workspace_members m where m.workspace_id = api_keys.workspace_id and m.user_id = auth.uid() and m.role in ('owner', 'admin'))
);

create policy oauth_conn_tenant_isolation on oauth_connections for all using (
  exists (select 1 from workspace_members m where m.workspace_id = oauth_connections.workspace_id and m.user_id = auth.uid())
);

create policy bg_jobs_tenant_isolation on background_jobs for all using (
  workspace_id is not null and exists (select 1 from workspace_members m where m.workspace_id = background_jobs.workspace_id and m.user_id = auth.uid())
);

create policy dlq_tenant_isolation on dead_letter_jobs for all using (
  workspace_id is not null and exists (select 1 from workspace_members m where m.workspace_id = dead_letter_jobs.workspace_id and m.user_id = auth.uid())
);
