# Architecture: ClipJung (a rebuild of Cutpang's core features)

> **Architectural Summary:** Hybrid Electron Desktop Studio (for zero-latency local FFmpeg 6.1+ / Chromium PNG rendering and Claude Code MCP execution) backed by **Next.js App Router + Supabase/Neon Postgres (Drizzle ORM) + Inngest + Cloudflare R2** for multi-device sync, official social OAuth token custody, Stripe subscriptions, and scheduled publishing.

## Stack

| layer | choice | why |
| --- | --- | --- |
| desktop & studio | Electron 35+ (all 7 fuses enabled) + React + TypeScript + Vite | Runs bundled `ffmpeg.exe`, transparent offscreen PNG capture, local folder scan, LAN QR upload, and local Claude CLI + stdio MCP without cloud video upload egress. |
| web companion | Next.js (App Router) + TypeScript | Hosts OAuth callbacks (TikTok/YouTube/Meta/X/Shopee), remote clip review queue, and Stripe billing portal with shared Zod contracts. |
| styling | Tailwind CSS + Studio design tokens | Fast dark-theme UI matching the 9-view Studio workspace and responsive queue/inspector panels. |
| database | Postgres on Supabase or Neon + Local SQLite (`node:sqlite` WAL) cache | Single Postgres source of truth with RLS for accounts/billing/schedules/analytics, mirrored to local SQLite (`data/sqlite-schema.sql`) for offline editing. |
| ORM | Drizzle ORM | Shared type-safe schema across Next.js route handlers, Inngest workers, and Electron sync client. |
| auth | Supabase Auth (Email + Google OAuth) | Zero custom auth crypto; native JWT integration with Postgres Row Level Security (`auth.uid()`). |
| payments | Stripe Checkout + Billing | Replaces proprietary license-worker checks with standard webhook-driven plan entitlements. |
| email | Resend | Transactional render alerts, OAuth expiry warnings, and workspace invites with SPF/DKIM/DMARC. |
| jobs | Inngest (cloud crons/webhooks) + Local Worker Queue (FFmpeg/Agent) | Durable retries/idempotency for official social uploads & analytics sync in cloud; local CPU/GPU pool for FFmpeg rendering. |
| files | Local Workspace Disk + Cloudflare R2 (presigned URLs) | Keeps raw 4K footage local by default and uploads only finalized MP4s (`<250 MB`) to R2 when queued for cloud social publishing or cross-device review. |
| hosting | Vercel (Next.js + API/webhooks) + GitHub Releases (`electron-updater`) | Zero-ops web scaling plus signed desktop installers with differential auto-updates. |

## Schema

Tables: **14 Postgres tables** (`workspaces`, `workspace_members` multi-tenant root + 12 domain tables: `spaces`, `footage`, `products`, `clips`, `jobs`, `job_steps`, `messages`, `events`, `stats_snapshots`, `page_videos`, `agent_chat`, `kv`) in [schema.sql](./schema.sql). Plus local offline SQLite parity mirror in [sqlite-schema.sql](../data/sqlite-schema.sql).

Access rules: **Postgres Row Level Security (RLS)** enabled on every tenant table (`workspace_id` / `user_id` ownership check via `auth.uid()`) **plus** explicit workspace authorization filters in the Drizzle data layer and Electron IPC Zod handlers. Money values stored strictly as integer `*_cents` + `currency` (`THB` default); timestamps stored strictly as UTC `timestamptz`.

```sql
-- Full normalized Postgres DDL with RLS policies, CHECK enums, indexes, and unique slot constraints:
-- see replica/schema.sql
```

## API

All external integrations strictly use **official, public APIs with user-owned BYOK keys / OAuth2 tokens** (never Cutpang's private Cloudflare Workers or fragile portal scrapers). Desktop-only local actions communicate internally via typed IPC (`ipc-and-mcp-contracts.json`) and local MCP HTTP bridge (`127.0.0.1:0` with `x-pdclip-token`).

### Flow 1: Workspaces, Accounts & Settings (`S-01`, `S-02`, `S-03`, `S-09`)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /api/workspaces` | List user workspaces & spaces | authenticated user | `{}` | `{ workspace, spaces[] }` | App bootstrap & `S-02` grid |
| `POST /api/spaces` | Create channel space with preset & daily schedule | workspace member | `{ name, template, niche, platforms, clipsPerDay, postTimes }` | `{ space }` | New channel wizard (`S-02`) |
| `PATCH /api/spaces/:id` | Update autopilot config, visual look overrides, platform toggles | workspace member | `{ status, autopilot, look, postTimes }` | `{ space }` | Space settings & autopilot toggle (`S-03`) |
| `POST /api/keys` | Store encrypted BYOK provider key (Gemini/OpenAI/Anthropic/ElevenLabs) | workspace owner | `{ provider, apiKey }` | `{ ok, keyLast4 }` | Settings vault (`S-09`, desktop `safeStorage` + server KMS) |

### Flow 2: Footage & Affiliate Product Intake (`S-05`, `S-03`)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `POST /api/footage/register` | Register scanned local/R2 footage metadata (`duration`, `width`, `height`) | workspace member | `{ spaceId, folder, path, durationSec, width, height }` | `{ footage }` | Local scan (`S-05`) / LAN Phone-In finish |
| `POST /api/upload/presign` | Issue short-lived R2 PUT URL for finalized render or cloud sync | workspace member | `{ clipId, contentType, sizeBytes }` | `{ uploadUrl, objectKey }` | Prepare video for cloud publish queue |
| `POST /api/products/sync` | Pull affiliate SKUs/links via official Shopee Open API / TikTok Shop Creator API | workspace member | `{ spaceId, source, query }` | `{ syncedCount, products[] }` | Affiliate product catalog sync (`S-03`) |

### Flow 3: Studio Render, Subtitles, TTS & AI QC (`S-04`, `S-05`, `S-06`)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `POST /api/ai/copy` | Generate headline, FOMO pill, caption, hashtags, voice script via user BYOK SDK | workspace member | `{ spaceId, productId?, provider, stylePreset }` | `{ head, fomo, caption, tags, voiceScript }` | AI Copy button (`S-04`, `S-08`) |
| `POST /api/ai/storyboard-qc` | Send 6-12 frame contact sheet to BYOK vision LLM for shot pick & post-render QC | workspace member | `{ spaceId, contactSheetUrl, audioCheck, phase }` | `{ shots[], dropFrames[], adjustments }` | AI Edit Planner / QC loop (`S-05`, `S-06`) |
| `POST /api/voice/synthesize` | Synthesize narration audio via user BYOK ElevenLabs / Azure Neural TTS | workspace member | `{ provider, voiceId, text }` | `{ audioUrl, durationSec }` | Voice track synthesis (`S-05`) |
| `POST /api/clips` | Create clip record in `producing` stage & record job telemetry | workspace member | `{ spaceId, title, template, platforms }` | `{ clip, job }` | Trigger local FFmpeg render (`S-04`, `S-05`) |
| `PATCH /api/clips/:id` | Transition clip (`review -> scheduled -> posted | dropped`), revise caption/metadata | workspace member | `{ stage, scheduledAt, caption, videoUrl }` | `{ clip }` | Clip review approval / revise (`S-06`, `S-07`) |

### Flow 4: Official Social Publishing & Analytics (`S-03`, `S-07`, `S-01`)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET /api/oauth/:platform/start` | Redirect to official OAuth2 consent (YouTube / Meta FB+IG / TikTok / X) | workspace owner | `?workspaceId&platform` | `302 Redirect` | Connect channel (`S-03`) |
| `GET /api/oauth/:platform/callback` | Exchange auth code for encrypted OAuth tokens | OAuth callback | `?code&state` | `302 /settings?connected=1` | Save channel credentials cleanly |
| `POST /api/clips/:id/publish` | Dispatch immediate upload/post to official platform REST APIs (`videos.insert`, Meta `/video_reels`, TikTok v2, X v2) | workspace member / Inngest worker | `{ idempotencyKey, platforms[] }` | `{ postResults[] }` | Manual `postNow` or scheduled slot publish (`S-07`) |
| `DELETE /api/clips/:id/schedule` | Cancel pending scheduled job & revert clip to `review` | workspace member | `{}` | `{ clip }` | Queue cancel (`S-07`) |
| `GET /api/analytics/snapshots` | Query `stats_snapshots` and `page_videos` time-series metrics | workspace member | `?spaceId&days=30` | `{ snapshots[], topVideos[] }` | Dashboard KPI charts (`S-01`) |

### Flow 5: Agent Chat & Local MCP Bridge (`S-10`)

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| `GET http://127.0.0.1:0/tools` | Return all 14 MCP tool definitions (desktop loopback only, `x-pdclip-token`) | local `mcp/server.js` | header `x-pdclip-token` | `{ tools[14] }` | Claude Code CLI tool discovery |
| `POST http://127.0.0.1:0/call` | Execute 1 of 14 MCP tools; block up to 30m on UI confirm card for 5 risky actions | local `mcp/server.js` | `{ name, arguments }` | `{ result }` | Agent Chat automation (`S-10`) |

**Webhooks in:**
- `POST /api/webhooks/stripe` — Verifies `stripe-signature`, updates workspace subscription tier idempotently via `stripe_event_id`.
- `POST /api/webhooks/social-status` — Receives asynchronous Meta/TikTok video processing completion callbacks, updating `clips.stage` & `clips.posts`.

**Webhooks out:**
- Optional per-workspace signed HMAC-SHA256 webhook (`clip.rendered`, `clip.review_ready`, `clip.posted`, `clip.failed`) for external Zapier/n8n workflows.

**Scheduled Jobs (Inngest / Local Cron):**
- `autopilot-daily-planner` (`0 */1 * * *` / hourly per active workspace): Checks `clips_per_day` & `ahead` days; queues `plan`/`producing` clips within `from..to` user window.
- `publish-slot-dispatcher` (`* * * * *`): Claims due `scheduled` clips using Postgres row locks (`FOR UPDATE SKIP LOCKED`) + idempotency key and dispatches official API uploads.
- `analytics-snapshot-sync` (`0 */6 * * *`): Fetches follower counts and video view metrics from connected official APIs into `stats_snapshots` & `page_videos`.
- `stale-job-reaper` (`*/15 * * * *`): Marks orphaned `jobs` stuck in `running` (>45 min) as `error` and emits notification events (matching Cutpang's `closeStaleJobs()` startup recovery).

## The parts that bite

- **time zones:** Store all DB timestamps strictly as UTC `timestamptz`. Autopilot `from`/`to` windows (`"10:00"`–`"22:00"`) and YouTube 12h scheduler inputs MUST evaluate in the user workspace's explicit IANA timezone (default `Asia/Bangkok`, UTC+7) when computing `scheduled_at` UTC timestamps.
- **idempotency:** Require a deterministic `idempotency_key` (`clip_id + platform + slot_epoch`) on every social publish request and track `stripe_event_id` for Stripe webhooks so Inngest retries or webhook redeliveries never double-post a video or double-bill.
- **races:** Two clips claiming the same channel slot or two Autopilot runs picking the same footage are prevented in Postgres (`UNIQUE (space_id, platform, scheduled_at) WHERE stage IN ('scheduled','posted')`, atomic `UPDATE footage SET uses = uses + 1 RETURNING *`, and `FOR UPDATE SKIP LOCKED` queue claims), plus a local semaphore bounding concurrent FFmpeg encodes.
- **rate limits:** Enforce exponential backoff + cooling windows per platform (`TikTok` daily upload cap, `YouTube` quota units, `Meta` hourly graph calls, `ElevenLabs` concurrent streams, `Claude CLI` unified 5h/7d rate windows) instead of blind retry loops.
- **file size limits:** LAN Phone-In server enforces streaming multipart/raw cap (4 GB max) with extension + magic-byte validation (`mp4`/`mov`/`webm`) to avoid buffering large mobile videos in RAM; cloud R2 uploads check platform caps before presigning (X/IG/TikTok max durations & sizes).
- **search:** Postgres GIN trigram indexes (`pg_trgm`) on `clips.title`, `products.title`, and `footage.path` + local SQLite FTS5 mirror on desktop keep multi-thousand asset searches under 20ms.
- **realtime:** Desktop UI receives sub-100ms render progress & Agent Chat token streams directly over Electron IPC (`onChanged`, `onAgent`); web companion subscribes via SSE / Supabase Realtime on `jobs` & `clips`.
- **offline:** Desktop Electron app stays 100% usable offline for local cutting, FFmpeg rendering, ASS subtitles, and LAN Phone-In; SQLite queues mutations in an outbox until cloud connectivity resumes.
- **email deliverability:** Send auth/failure digests via Resend on verified custom domain with SPF, DKIM, DMARC, and one-click unsubscribe headers.
- **multi-tenancy:** Every row scopes cleanly under `workspace_id` + RLS `USING (workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()))`; Electron local credential vault isolates API keys using OS `safeStorage`.
- **GDPR / PDPA deletion:** Deleting a workspace or account cascades (`ON DELETE CASCADE`) across all 12 child tables and triggers an Inngest background sweep purging R2 video objects and local temporary render directories.
- **live-tested media engine gotchas (`T5` & `T6`):**
  1. `speechRanges()` must clamp digital `-inf dB` silence to `-90 dB` (rather than dropping frames with `db > -90`) so synthetically muted sections still split properly.
  2. Windows `libass` subtitle burning requires exact TTF internal family names (`"Kanit ExtraBold"`, `"Sarabun ExtraBold"`) matching `fontsdir` headers; friendly aliases like `"Kanit"` silently fall back to `ArialMT`/`LeelawadeeUI`.

## Build order

1. **Vertical slice:** End-to-end thin tracer bullet proving the hybrid stack: create Workspace/Space -> pick 1 local video -> apply 1 preset (`sale`) -> render `1080x1920` MP4 locally via `ffmpeg.exe` + Thai ASS subtitle (`Kanit ExtraBold`) + offscreen PNG overlay -> save clip in DB -> preview on Timeline & Queue.
   - *Screens:* `S-02`, `S-04`, `S-05`, `S-06`, `S-07`
   - *Tables:* `workspaces`, `spaces`, `footage`, `clips`, `jobs`, `job_steps`
   - *Routes / IPC:* `GET /api/workspaces`, `POST /api/spaces`, `POST /api/footage/register`, `POST /api/clips`, `PATCH /api/clips/:id`, plus desktop `cut:run`, `studio` IPCs.
2. **Must-haves:** Hardened 7-fuse Electron shell + Supabase Auth + full 11 presets / 11 looks / 32 fonts / 14 TTFs + FFmpeg `remix/merge/talk` + silence cut/beat duck/loudnorm + BYOK AI copywriter + Agent Chat (`claude.exe` + stdio MCP 14 tools + 5 confirmation gates) + Official OAuth publishing (`YouTube v3`, `Meta Graph`, `TikTok v2`, `X v2`).
   - *Screens:* All `S-01`..`S-10`
   - *Tables:* Add `messages`, `events`, `agent_chat`, `kv`, `page_videos`
   - *Routes / IPC:* Add `/api/ai/copy`, `/api/oauth/:platform/*`, `/api/clips/:id/publish`, Agent HTTP bridge `/tools` & `/call`.
3. **Should-haves:** Stripe Billing webhooks, Resend alerts, Inngest Autopilot hourly planner + analytics snapshots + stale job reaper, LAN Phone-In QR intake, 14 color-grading sliders / 17 FX presets, BYOK TTS (`ElevenLabs`), AI contact-sheet planner & QC loop, affiliate shop sync (`products`).
   - *Screens:* `S-01`, `S-03`, `S-04`, `S-05`, `S-08`, `S-09`
   - *Tables:* Add `products`, `stats_snapshots`
   - *Routes / IPC:* `/api/webhooks/stripe`, `/api/products/sync`, `/api/voice/synthesize`, `/api/ai/storyboard-qc`, `/api/analytics/snapshots`, `phone:*`.
4. **Could-haves & Fixes from `replica-entrepreneur`:** Companion mascot (`S-10`/floating), drag marquee selector, onboarding spotlight tour, changelog dialog, companion Chrome CDP helper mode (user-operated only), plus production latency/cost tuning discovered during verification.
