-- ClipJung Local SQLite Schema (Node 24 built-in node:sqlite WAL mode)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  email_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('verify_email', 'password_reset', 'magic_link')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'team', 'lifetime')),
  subscription_status TEXT NOT NULL DEFAULT 'inactive' CHECK (subscription_status IN ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Bangkok',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members (user_id);

CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_name TEXT NOT NULL DEFAULT 'General',
  platforms_json TEXT NOT NULL DEFAULT '[]',
  niche TEXT NOT NULL DEFAULT '',
  template TEXT NOT NULL DEFAULT 'home',
  goal_target INTEGER NOT NULL DEFAULT 10000 CHECK (goal_target >= 0),
  start_followers INTEGER NOT NULL DEFAULT 0 CHECK (start_followers >= 0),
  current_followers INTEGER NOT NULL DEFAULT 0 CHECK (current_followers >= 0),
  clips_per_day INTEGER NOT NULL DEFAULT 3 CHECK (clips_per_day BETWEEN 0 AND 100),
  post_times_json TEXT NOT NULL DEFAULT '[]',
  window_from TEXT NOT NULL DEFAULT '10:00',
  window_to TEXT NOT NULL DEFAULT '22:00',
  ahead_days INTEGER NOT NULL DEFAULT 3 CHECK (ahead_days BETWEEN 1 AND 30),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  require_approval INTEGER NOT NULL DEFAULT 1,
  autopilot_enabled INTEGER NOT NULL DEFAULT 0,
  voice_provider TEXT NOT NULL DEFAULT 'elevenlabs',
  voice_id TEXT NOT NULL DEFAULT 'th-narration-clean',
  image_provider TEXT NOT NULL DEFAULT 'gemini',
  connected_platforms_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS spaces_workspace_idx ON spaces (workspace_id);

CREATE TABLE IF NOT EXISTS footage (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  source_path TEXT NOT NULL,
  folder TEXT NOT NULL DEFAULT 'intake',
  duration_sec REAL NOT NULL DEFAULT 0,
  width INTEGER NOT NULL DEFAULT 1080,
  height INTEGER NOT NULL DEFAULT 1920,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0 CHECK (uses >= 0),
  max_uses INTEGER NOT NULL DEFAULT 3 CHECK (max_uses >= 1),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'ready', 'used', 'trashed')),
  transcript_preview TEXT NOT NULL DEFAULT '',
  added_at TEXT NOT NULL,
  UNIQUE (space_id, source_path)
);
CREATE INDEX IF NOT EXISTS footage_space_idx ON footage (space_id, status);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  source_platform TEXT NOT NULL DEFAULT 'manual' CHECK (source_platform IN ('tiktok_shop', 'shopee', 'manual')),
  title TEXT NOT NULL,
  shop_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  basket_label TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  original_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (original_price_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'THB',
  commission_bps INTEGER NOT NULL DEFAULT 0 CHECK (commission_bps BETWEEN 0 AND 10000),
  commission_cents INTEGER NOT NULL DEFAULT 0 CHECK (commission_cents >= 0),
  stock_count INTEGER NOT NULL DEFAULT 0 CHECK (stock_count >= 0),
  sold_count INTEGER NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  selling_angle TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (space_id, source_platform, external_id)
);

CREATE TABLE IF NOT EXISTS clips (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  headline TEXT NOT NULL DEFAULT '',
  fomo_text TEXT NOT NULL DEFAULT '',
  subtitle_preview TEXT NOT NULL DEFAULT '',
  style_preset TEXT NOT NULL DEFAULT 'home',
  edit_mode TEXT NOT NULL DEFAULT 'remix' CHECK (edit_mode IN ('raw', 'remix', 'merge', 'talk')),
  stage TEXT NOT NULL DEFAULT 'review' CHECK (stage IN ('plan', 'producing', 'review', 'scheduled', 'posted', 'dropped')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  duration_sec INTEGER NOT NULL DEFAULT 15,
  caption TEXT NOT NULL DEFAULT '',
  platforms_json TEXT NOT NULL DEFAULT '[]',
  local_video_path TEXT,
  idempotency_key TEXT UNIQUE,
  scheduled_at TEXT,
  posted_at TEXT,
  post_url TEXT,
  post_error TEXT,
  views_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS clips_space_stage_idx ON clips (space_id, stage, scheduled_at);
CREATE UNIQUE INDEX IF NOT EXISTS clips_space_slot_uniq
  ON clips (space_id, scheduled_at)
  WHERE stage IN ('scheduled', 'posted') AND scheduled_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS studio_templates (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  style_preset TEXT NOT NULL,
  look TEXT NOT NULL,
  subtitle_font TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT REFERENCES spaces(id) ON DELETE SET NULL,
  clip_id TEXT REFERENCES clips(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'done', 'error', 'stopped')),
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS job_steps (
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  step TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('wait', 'act', 'done', 'error')),
  detail TEXT NOT NULL DEFAULT '',
  progress REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (job_id, idx)
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT REFERENCES spaces(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('posted', 'review', 'idea', 'error', 'system')),
  summary TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stats_snapshots (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  day_label TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  followers INTEGER NOT NULL DEFAULT 0,
  clips_posted INTEGER NOT NULL DEFAULT 0,
  captured_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS page_videos (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  external_video_id TEXT NOT NULL,
  title TEXT,
  views INTEGER NOT NULL DEFAULT 0,
  url TEXT,
  published_at TEXT,
  PRIMARY KEY (space_id, platform, external_video_id)
);

CREATE TABLE IF NOT EXISTS agent_chat (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  body TEXT NOT NULL,
  confirmation_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kv (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, key)
);

CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  label TEXT NOT NULL,
  encrypted_secret TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  last4 TEXT NOT NULL,
  configured INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, provider)
);

CREATE TABLE IF NOT EXISTS oauth_connections (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'youtube', 'facebook', 'instagram', 'x')),
  handle TEXT NOT NULL DEFAULT '',
  encrypted_access_token TEXT NOT NULL DEFAULT '',
  iv TEXT NOT NULL DEFAULT '',
  auth_tag TEXT NOT NULL DEFAULT '',
  encrypted_refresh_token TEXT NOT NULL DEFAULT '',
  refresh_iv TEXT NOT NULL DEFAULT '',
  refresh_tag TEXT NOT NULL DEFAULT '',
  scopes TEXT NOT NULL DEFAULT '',
  connected INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (space_id, platform)
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state_nonce TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  space_id TEXT REFERENCES spaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  stripe_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS background_jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  run_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS background_jobs_due_idx ON background_jobs (status, run_at);

CREATE TABLE IF NOT EXISTS dead_letter_jobs (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  workspace_id TEXT,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  error_message TEXT NOT NULL,
  failed_at TEXT NOT NULL
);
