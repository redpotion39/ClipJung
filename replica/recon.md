# Recon Map: ClipJung (Clean-Room Feature Inventory of Cutpang v0.5.11)

## App Identity
- **Target Rebuilt:** Cutpang (`PD Clip Poster` v0.5.11), an Electron desktop short-video studio, AI Agent orchestrator, affiliate commerce cataloger, and multi-platform social autoposter.
- **Core Job:** Turn raw phone/desktop clips + affiliate product metadata into vertical `1080x1920` branded short videos (headlines, price badges, FOMO pills, Thai ASS subtitles, TTS voiceovers, beat-ducked BGM, color grading) and publish on a daily automated cadence.

## Screens (`S-01` to `S-10`)

| ID | Reference View / Component | Screen Name | Primary Purpose & Controls |
| --- | --- | --- | --- |
| S-01 | `v-dash` (`ui/app.js`) | Dashboard & KPIs | Workspace health cards, followers/7-day views snapshots, daily clip throughput, recent event stream |
| S-02 | `v-accounts` (`ui/app.js`) | Spaces / Accounts Grid | Multi-channel workspace cards (niche preset, platforms, status active/paused, quick cut trigger, group filter) |
| S-03 | `v-acc` (`ui/app.js`) | Account Detail & Autopilot | Per-space posting schedule (`perDay`, `from`/`to` hours, `ahead` days), look/font overrides, platform connections, affiliate product sync |
| S-04 | `v-studio` (`ui/studio.js`) | Vertical Video Studio | Interactive `1080x1920` preview canvas, 11 `STYLE_PRESETS`, 11 `OVL.LOOKS`, 32 Thai UI fonts, headline/price/FOMO layers, 14 color sliders & 17 `FX_PRESETS`, 6 overlay FX, deco drawer (`cpDeco`), marquee selector |
| S-05 | `v-clips` (`ui/library.js`, `ui/cut.js`) | Footage Library & Quick-Cut Wizard | Folder scanner (`pdmedia://` preview), usage counters/rotation, LAN Phone-In QR upload drawer, Google Drive intake, 4 edit modes (`raw`, `remix`, `merge`, `talk`), voice/BGM picker |
| S-06 | `v-made` (`ui/revise.js`, `ui/tpl.js`) | Produced Clips & Templates | Stage gallery (`producing`, `review`, `scheduled`, `posted`, `dropped`), approve/revise modal, custom user template gallery |
| S-07 | `v-queue` (`ui/queue.js`) | Publishing Queue & Calendar | Scheduled slot board across FB/TT/YT/IG/X, manual `postNow`, retry, cancel, post URLs and error inspector |
| S-08 | `v-texts` (`ui/app.js`) | Copy Banks & AI Text Router | Niche copy packs (10 categories), BYOK LLM provider selector (`Claude CLI`, `Gemini`, `OpenAI`, `Anthropic`, gateway), headline/caption/CTA generators |
| S-09 | `v-settings` (`ui/claude.js`, `ui/whatsnew.js`) | Settings, Claude CLI & Voice | Claude CLI installer/auth + 5h/7d quota bars, TTS provider/keys, parallel worker count, auto-updater, mascot toggle (`pdMascot`), tour reset |
| S-10 | `ui/agentchat.js`, `ui/ask.js` | Agent Chat Drawer & Confirmation Card | Streaming Claude Code + 14-tool MCP panel, tool progress pills, interactive 30-min approval card for the 5 risky mutations |

## Core Entities
- **Workspace / Space** (`spaces`): Logical brand/channel configuration owning niche preset, platforms, daily quota, voice/image provider, visual look overrides, and autopilot rules.
- **Footage Asset** (`footage`): Source vertical/horizontal raw clips, duration/dimensions, folder grouping, optional transcript (`sub`), usage count for anti-spam rotation.
- **Affiliate Product** (`products`): SKU metadata (title, images, price/sale price in currency units, commission metrics, basket/offer URL, category).
- **Clip** (`clips`): Render artifact and lifecycle unit (`plan -> producing -> review -> scheduled -> posted | dropped`), target platforms, caption, scheduled/posted timestamps, post IDs/URLs.
- **Job & Job Steps** (`jobs`, `job_steps`): Execution unit tracking FFmpeg/Agent runs, per-step progress, session ID, LLM token/cache/cost telemetry (`tok_in`, `tok_out`, `cache_read`, `cache_write`, `cost`).
- **Agent Chat & Messages** (`agent_chat`, `messages`, `events`, `stats_snapshots`, `page_videos`, `kv`): Conversation transcripts + confirmation card state, workspace event log, analytics snapshots, synced page video metrics, and key-value app settings.

## Key User Flows
1. **Desktop Onboarding & Workspace Setup (`S-02`, `S-03`, `S-09`):** Create Space -> pick preset (`beauty`, `home`, `gadget`, etc.) -> configure BYOK AI/TTS keys & connect official social OAuth channels.
2. **Footage & Product Intake (`S-05`, `S-03`):** Scan local folders OR scan LAN QR code (`phonein` HTTP upload) OR sync approved affiliate products via official Shop APIs.
3. **Studio Design & Video Render (`S-04`, `S-05`, `S-06`):** Compose `1080x1920` layout -> run AI contact-sheet shot plan -> trim silence / detect beats -> render PNG overlays + Thai ASS subtitles (using internal TTF family names for Windows `libass`) + FFmpeg filtergraph -> AI/human review (`S-06`).
4. **Autopilot & Publishing (`S-03`, `S-07`):** Allocate non-overlapping daily publishing slots inside active hours -> gate on approval if enabled -> publish via official platform APIs -> capture post analytics snapshots (`S-01`).
5. **Agent Chat Orchestration (`S-10`):** Natural-language command -> Claude Code CLI invokes stdio MCP -> calls authenticated localhost bridge (`127.0.0.1:0`, `x-pdclip-token`) -> pauses on UI confirmation card before any queue/post/autopilot write.

## Hard Constraints & External Dependencies
- **Clean-Room / Safe-API Boundary:** Cutpang's reference uses unlicensed Electron fuses (`0/7`), hardcoded worker gateways (`pd-space-license`, `pd-auto-ai-gateway`, `pd-voiceclone`), and headless/extension web automation over consumer portals. ClipJung replaces all proprietary backend calls and fragile web-portal scrapers with official public APIs + user BYOK keys, and enables all 7 Electron fuses + strict Zod IPC validation.
- **Media Engine Realities Verified Live (`T4`–`T10`):**
  - `speechRanges` silence trimmer drops pure digital `-inf dB` silence if filtered with `db > -90`; must clamp `-inf` to `-90 dB` or run FFmpeg `silencedetect` fallback.
  - Windows `libass` requires exact TTF internal family name (e.g., `Kanit ExtraBold` instead of `Kanit`) matching bundled SIL OFL font files in `fontsdir`.
- **Single-Booking / Duplicate Guard:** Scheduled social slots `(workspace_id, platform, scheduled_at)` and workspace footage paths `(workspace_id, source_path)` must be enforced via unique database constraints, not only UI checks.
