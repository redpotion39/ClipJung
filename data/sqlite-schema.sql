-- ClipJung Clean-Room Local SQLite Schema (Parity Reference for Cutpang v0.5.11)
-- Driver: Node built-in `node:sqlite` (DatabaseSync)
-- Source distribution in reference app:
--   - Core + migrations (10 tables, 2 indexes): spaces, clips, jobs, job_steps, messages, events, stats_snapshots, kv, page_videos, products
--   - Media library module (1 table): footage
--   - Agent Chat module (1 table): agent_chat
-- ClipJung Hardening Recommendations:
--   - Pair local SQLite offline cache with cloud Postgres (see ../replica/schema.sql)
--   - Enforce Zod schema validation at IPC boundary and strict foreign-key cascades

PRAGMA journal_mode = WAL;

PRAGMA foreign_keys = ON;



CREATE TABLE agent_chat(id INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', meta TEXT, at TEXT NOT NULL);

CREATE TABLE clips(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id TEXT NOT NULL,
  title TEXT NOT NULL,
  stage TEXT NOT NULL,             -- plan | producing | review | scheduled | posted | dropped
  note TEXT NOT NULL DEFAULT '',
  progress INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER,
  cover TEXT,
  video TEXT,
  caption TEXT NOT NULL DEFAULT '',
  platforms TEXT NOT NULL DEFAULT '[]',
  scheduled_at TEXT,
  produced_at TEXT,
  posted_at TEXT,
  views INTEGER,
  completion REAL,
  fact_check TEXT,
  created_at TEXT NOT NULL
, fb_video_id TEXT, post_url TEXT, post_error TEXT, notes TEXT, posts TEXT, product_id TEXT, angle TEXT, basket TEXT, tt_id TEXT, tt_stats TEXT, prio INTEGER NOT NULL DEFAULT 0);

CREATE TABLE events(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id TEXT,
  kind TEXT NOT NULL,              -- posted | insight | review | idea | error
  text TEXT NOT NULL,              -- **ตัวหนา** ได้
  detail TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);

CREATE TABLE footage(id INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT NOT NULL, path TEXT NOT NULL, folder TEXT NOT NULL DEFAULT '',
    seconds REAL, width INTEGER, height INTEGER, uses INTEGER NOT NULL DEFAULT 0, last_used TEXT, status TEXT NOT NULL DEFAULT 'new', error TEXT, size INTEGER, mtime REAL, added_at TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '',
    UNIQUE(space_id, path));

CREATE TABLE job_steps(
  job_id INTEGER NOT NULL,
  idx INTEGER NOT NULL,
  step TEXT NOT NULL,
  status TEXT NOT NULL,            -- wait | act | done | error
  detail TEXT NOT NULL DEFAULT '',
  progress REAL,
  meta TEXT,
  started_at TEXT,
  finished_at TEXT,
  PRIMARY KEY(job_id, idx)
);

CREATE TABLE jobs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id TEXT,
  clip_id INTEGER,
  title TEXT NOT NULL,
  status TEXT NOT NULL,            -- running | done | error | stopped
  session_id TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT
, kind TEXT, source TEXT, template TEXT, tok_in INTEGER, tok_out INTEGER, cache_read INTEGER, cache_write INTEGER, cost REAL, turns INTEGER, util_d REAL, eco INTEGER, models TEXT, gens TEXT, api TEXT);

CREATE TABLE kv(key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id TEXT,
  role TEXT NOT NULL,              -- user | assistant
  text TEXT NOT NULL,
  meta TEXT,
  at TEXT NOT NULL
);

CREATE TABLE page_videos(space_id TEXT NOT NULL, fb_id TEXT NOT NULL, title TEXT, created_at TEXT, seconds INTEGER, views INTEGER, avg_watch INTEGER, url TEXT, picture TEXT, PRIMARY KEY(space_id, fb_id));

CREATE TABLE products(space_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', basket TEXT, image TEXT, images TEXT, price REAL, price_text TEXT,
    commission REAL, comm_amount TEXT, stock INTEGER, shop TEXT, category TEXT, sold INTEGER, orders INTEGER, gmv REAL, manual TEXT, learn TEXT, gone INTEGER NOT NULL DEFAULT 0,
    added_at TEXT, updated_at TEXT, src TEXT, link TEXT, url TEXT, acc TEXT, PRIMARY KEY(space_id, id));

CREATE TABLE spaces(
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  platforms TEXT NOT NULL DEFAULT '[]',
  niche TEXT NOT NULL DEFAULT '',
  template TEXT NOT NULL DEFAULT 'map',
  goal INTEGER NOT NULL DEFAULT 1000,
  start_followers INTEGER NOT NULL DEFAULT 0,
  clips_per_day INTEGER NOT NULL DEFAULT 3,
  post_times TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active',
  paused_at TEXT,
  require_approval INTEGER NOT NULL DEFAULT 1,
  persona TEXT NOT NULL DEFAULT '',
  voice TEXT NOT NULL DEFAULT 'pdclone',
  image_provider TEXT NOT NULL DEFAULT 'higgsfield',
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
, voice_id TEXT, ai_label INTEGER NOT NULL DEFAULT 0, autopilot TEXT NOT NULL DEFAULT '{}', channels TEXT NOT NULL DEFAULT '{}', routes TEXT NOT NULL DEFAULT '{}', grp TEXT NOT NULL DEFAULT '', goal_kind TEXT NOT NULL DEFAULT 'followers', look TEXT NOT NULL DEFAULT '{}');

CREATE TABLE stats_snapshots(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id TEXT NOT NULL,
  at TEXT NOT NULL,
  followers INTEGER,
  views_7d INTEGER,
  watch_avg_sec INTEGER
, views_day INTEGER);

CREATE INDEX clips_space ON clips(space_id, stage);

CREATE INDEX snaps_space ON stats_snapshots(space_id, at);
