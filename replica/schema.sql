-- ClipJung Clean-Room Postgres Schema (Designed per replica-architect rules)
-- Target: Supabase / Neon Postgres 16+ managed via Drizzle ORM
-- Companion Offline Cache: ../data/sqlite-schema.sql (node:sqlite WAL parity)

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- 0. Multi-tenant root: Workspaces & Membership (maps to auth.users)
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  plan text not null default 'free'
    check (plan in ('free', 'pro', 'team', 'lifetime')),
  stripe_customer_id text unique,
  stripe_subscription_id text,
  timezone text not null default 'Asia/Bangkok',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workspaces_owner_idx on workspaces (owner_id);

create table workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'owner'
    check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on workspace_members (user_id);

-- 1. Spaces (Channel Brand Configurations — parity with Cutpang `spaces`)
create table spaces (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  group_name text not null default '',
  platforms jsonb not null default '[]'::jsonb,
  niche text not null default '',
  template text not null default 'sale'
    check (template in ('beauty','home','gadget','noface','talk','influ','food','pet','fashion','edu','sale','map')),
  goal_kind text not null default 'followers'
    check (goal_kind in ('followers', 'views', 'orders', 'clips')),
  goal_target integer not null default 1000 check (goal_target >= 0),
  start_followers integer not null default 0 check (start_followers >= 0),
  clips_per_day integer not null default 3 check (clips_per_day between 0 and 100),
  post_times jsonb not null default '[]'::jsonb,
  status text not null default 'active'
    check (status in ('active', 'paused', 'archived')),
  paused_at timestamptz,
  require_approval boolean not null default true,
  ai_label boolean not null default false,
  persona text not null default '',
  voice_provider text not null default 'elevenlabs',
  voice_id text,
  image_provider text not null default 'gemini',
  look jsonb not null default '{}'::jsonb,
  autopilot jsonb not null default '{}'::jsonb,
  routes jsonb not null default '{}'::jsonb,
  channels jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index spaces_workspace_sort_idx on spaces (workspace_id, sort_order);

-- 2. Footage (Raw source media library — parity with Cutpang `footage`)
create table footage (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  source_path text not null,
  r2_object_key text,
  folder text not null default 'default',
  duration_sec real check (duration_sec is null or duration_sec >= 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  source_mtime_ms double precision,
  transcript_text text not null default '',
  uses integer not null default 0 check (uses >= 0),
  last_used_at timestamptz,
  status text not null default 'new'
    check (status in ('new', 'ready', 'used', 'trashed', 'error')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint footage_space_path_uniq unique (space_id, source_path)
);
create index footage_space_status_idx on footage (space_id, status, uses);
create index footage_title_trgm_idx on footage using gin (source_path gin_trgm_ops);

-- 3. Affiliate Products (Synced SKU catalog — parity with Cutpang `products`, integer cents money)
create table products (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  external_id text not null,
  source_platform text not null default 'manual'
    check (source_platform in ('tiktok_shop', 'shopee', 'manual')),
  title text not null default '',
  shop_name text,
  category text,
  basket_label text,
  affiliate_url text,
  source_url text,
  primary_image_url text,
  gallery_urls jsonb not null default '[]'::jsonb,
  price_cents integer check (price_cents is null or price_cents >= 0),
  original_price_cents integer check (original_price_cents is null or original_price_cents >= 0),
  currency text not null default 'THB',
  commission_bps integer check (commission_bps is null or commission_bps between 0 and 10000),
  commission_cents integer check (commission_cents is null or commission_cents >= 0),
  stock_count integer check (stock_count is null or stock_count >= 0),
  sold_count integer,
  orders_count integer,
  gmv_cents bigint,
  is_manual boolean not null default false,
  is_gone boolean not null default false,
  learn_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_space_ext_uniq unique (space_id, source_platform, external_id)
);
create index products_space_idx on products (space_id, is_gone);
create index products_title_trgm_idx on products using gin (title gin_trgm_ops);

-- 4. Clips (Produced vertical renders & social lifecycle — parity with Cutpang `clips`)
create table clips (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  title text not null,
  stage text not null default 'plan'
    check (stage in ('plan', 'producing', 'review', 'scheduled', 'posted', 'dropped')),
  note text not null default '',
  notes_json jsonb,
  progress integer not null default 0 check (progress between 0 and 100),
  priority integer not null default 0,
  duration_sec integer check (duration_sec is null or duration_sec >= 0),
  cover_key text,
  video_key text,
  local_video_path text,
  caption text not null default '',
  selling_angle text,
  basket_name text,
  platforms jsonb not null default '[]'::jsonb,
  posts jsonb not null default '{}'::jsonb,
  platform_post_ids jsonb not null default '{}'::jsonb,
  post_url text,
  post_error text,
  fact_check text,
  views_count integer,
  completion_rate real,
  idempotency_key text unique,
  scheduled_at timestamptz,
  produced_at timestamptz,
  posted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clips_space_stage_idx on clips (space_id, stage, scheduled_at);
create index clips_scheduled_due_idx on clips (stage, scheduled_at) where stage = 'scheduled';
-- Prevent double-booking exact minute slots within the same channel space
create unique index clips_space_slot_uniq on clips (space_id, scheduled_at)
  where stage in ('scheduled', 'posted') and scheduled_at is not null;

-- 5. Jobs & 6. Job Steps (Render / Agent execution & LLM token/cost accounting)
create table jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid references spaces(id) on delete set null,
  clip_id uuid references clips(id) on delete set null,
  title text not null,
  kind text,
  source text,
  template text,
  status text not null default 'running'
    check (status in ('running', 'done', 'error', 'stopped')),
  session_id text,
  api_provider text,
  models jsonb,
  gens jsonb,
  tok_in integer default 0,
  tok_out integer default 0,
  cache_read integer default 0,
  cache_write integer default 0,
  cost_cents integer default 0 check (cost_cents is null or cost_cents >= 0),
  currency text not null default 'USD',
  turns integer default 0,
  util_d real,
  eco integer,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_workspace_status_idx on jobs (workspace_id, status, started_at desc);

create table job_steps (
  job_id uuid not null references jobs(id) on delete cascade,
  idx integer not null check (idx >= 0),
  step text not null,
  status text not null default 'wait'
    check (status in ('wait', 'act', 'done', 'error')),
  detail text not null default '',
  progress real,
  meta jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  primary key (job_id, idx)
);

-- 7. Messages (Per-space AI / system conversation history)
create table messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid references spaces(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  body text not null,
  meta jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index messages_space_idx on messages (space_id, created_at desc);

-- 8. Agent Chat (Global Claude Code MCP conversation & interactive confirm card state)
create table agent_chat (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  chat_session_id text not null,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  body text not null default '',
  meta jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agent_chat_session_idx on agent_chat (workspace_id, chat_session_id, created_at);

-- 9. Events (Audit timeline & notifications)
create table events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid references spaces(id) on delete set null,
  kind text not null check (kind in ('posted', 'insight', 'review', 'idea', 'error', 'system')),
  summary text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_workspace_idx on events (workspace_id, created_at desc);

-- 10. Stats Snapshots (Periodic KPI captures per channel)
create table stats_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  captured_at timestamptz not null default now(),
  followers integer,
  views_day integer,
  views_7d integer,
  watch_avg_sec integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index snaps_space_time_idx on stats_snapshots (space_id, captured_at desc);

-- 11. Page Videos (Synced external post performance)
create table page_videos (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  platform text not null default 'facebook'
    check (platform in ('facebook', 'tiktok', 'youtube', 'instagram', 'x')),
  external_video_id text not null,
  title text,
  published_at timestamptz,
  duration_sec integer,
  views integer default 0,
  avg_watch_sec integer,
  url text,
  thumbnail_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (space_id, platform, external_video_id)
);
create index page_videos_views_idx on page_videos (workspace_id, views desc);

-- 12. Key-Value Settings + Webhook Idempotency Ledger
create table kv (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  key text not null,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, key)
);

-- Helper function & Row Level Security (Supabase auth.uid() isolation)
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table spaces enable row level security;
alter table footage enable row level security;
alter table products enable row level security;
alter table clips enable row level security;
alter table jobs enable row level security;
alter table job_steps enable row level security;
alter table messages enable row level security;
alter table agent_chat enable row level security;
alter table events enable row level security;
alter table stats_snapshots enable row level security;
alter table page_videos enable row level security;
alter table kv enable row level security;

create policy workspaces_member_access on workspaces
  for all using (
    owner_id = auth.uid() or exists (
      select 1 from workspace_members m where m.workspace_id = workspaces.id and m.user_id = auth.uid()
    )
  );

create policy members_self_access on workspace_members
  for select using (user_id = auth.uid());

-- Tenant isolation policy applied uniformly to every workspace-owned table
create policy spaces_tenant_isolation on spaces for all using (exists (select 1 from workspace_members m where m.workspace_id = spaces.workspace_id and m.user_id = auth.uid()));
create policy footage_tenant_isolation on footage for all using (exists (select 1 from workspace_members m where m.workspace_id = footage.workspace_id and m.user_id = auth.uid()));
create policy products_tenant_isolation on products for all using (exists (select 1 from workspace_members m where m.workspace_id = products.workspace_id and m.user_id = auth.uid()));
create policy clips_tenant_isolation on clips for all using (exists (select 1 from workspace_members m where m.workspace_id = clips.workspace_id and m.user_id = auth.uid()));
create policy jobs_tenant_isolation on jobs for all using (exists (select 1 from workspace_members m where m.workspace_id = jobs.workspace_id and m.user_id = auth.uid()));
create policy job_steps_tenant_isolation on job_steps for all using (exists (select 1 from jobs j join workspace_members m on m.workspace_id = j.workspace_id where j.id = job_steps.job_id and m.user_id = auth.uid()));
create policy messages_tenant_isolation on messages for all using (exists (select 1 from workspace_members m where m.workspace_id = messages.workspace_id and m.user_id = auth.uid()));
create policy agent_chat_tenant_isolation on agent_chat for all using (exists (select 1 from workspace_members m where m.workspace_id = agent_chat.workspace_id and m.user_id = auth.uid()));
create policy events_tenant_isolation on events for all using (exists (select 1 from workspace_members m where m.workspace_id = events.workspace_id and m.user_id = auth.uid()));
create policy stats_tenant_isolation on stats_snapshots for all using (exists (select 1 from workspace_members m where m.workspace_id = stats_snapshots.workspace_id and m.user_id = auth.uid()));
create policy page_videos_tenant_isolation on page_videos for all using (exists (select 1 from workspace_members m where m.workspace_id = page_videos.workspace_id and m.user_id = auth.uid()));
create policy kv_tenant_isolation on kv for all using (exists (select 1 from workspace_members m where m.workspace_id = kv.workspace_id and m.user_id = auth.uid()));
