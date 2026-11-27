# Craft Anything Investigation Report: Cutpang (PD Clip Poster v0.5.11)

> **Scope:** Clean-room architectural & functional analysis of `D:\Cutpang` (`Cutpang.exe` / `resources\app.asar` / `resources\app.asar.unpacked`) for building **ClipJung** (`D:\project\clipjung`), paired with safe live execution verification (`T1`–`T13` + `T6_exact`). Zero proprietary source code, obfuscated identifiers, license-bypass mechanisms, secrets, or copyrighted media binaries are reproduced.

## 1. Targets & Verification Evidence

- **Targets Inspected:**
  - `D:\Cutpang\resources\app.asar` (`t_0da40a85f0b1`, `11,578,540` bytes, SHA-256 `0da40a85f0b1cf8b6a2e7b5e94307b0733cb635b14c57c1327a52240b071c1d3`)
  - `D:\Cutpang\Cutpang.exe` (PE64 Electron binary, offset `0xbe312e8` fuse inspection)
  - `D:\Cutpang\resources\app.asar.unpacked` (`51` extracted entries under `src/` + `node_modules/ffmpeg-static/ffmpeg.exe` 6.1.1)
- **Ledger Evidence IDs:**
  - `ev_e279b12f8e28cfa26dc2011580609b9536c5c689b996e5acf92d4fba1aefa104` / `ev_48ce757ec21ce58da1fb7678d34f533213a66dd7bca5d7b7bd5434307bb87481`: Archive inventory (`1,021` total entries: `962` inside ASAR, `59` unpacked including `ffmpeg.exe`, `src/mcp/server.js`, `14` Thai TTF fonts, `9` BGM MP3s, `27` SFX MP3s).
  - `ev_d19622ce74485f3ad173ebfb289d63f37658ed129b287e4c180122b062353f40`: JS application graph (`57` core mapped entries: `55` ASAR JS modules + `ui/index.html` + unpacked `src/mcp/server.js`, `10` window definitions, `73` HTTP/RPC patterns, `147` side-effects).
  - `ev_ba83bf93afe1e604b7a18289bfbc7aead2e85d72d4d4d9192a10e90b36f6c341`: Electron Fuses inspection (`0/7` security-relevant fuses hardened on `Cutpang.exe`).
  - `ev_14ac6e36bf902d2fdd7e2f0e137836adf857fceb86f3c274775128f8c58a4d8b`: Archive extraction verification (`821` extracted files, `116,568,907` bytes analyzed cleanly).

---

## 2. Hypotheses Resolution (`hyp_1` – `hyp_4`)

| ID | Status | Summary & Nuance Confirmed |
| --- | --- | --- |
| `hyp_1` | **supported** | Agent Chat spawns `claude.exe` (`-p --output-format stream-json --strict-mcp-config`) with unpacked `src/mcp/server.js` via `ELECTRON_RUN_AS_NODE=1`. **Port Clarification:** `127.0.0.1:47321–47325` is owned by `hfext.js` (Chrome extension long-poll bridge, `x-pd-hfx: 1`), whereas `agentchat.js` binds an **ephemeral** `127.0.0.1:0` HTTP MCP bridge gated by `x-pdclip-token` (routes `GET /tools`, `POST /call`, 1 MB body limit) covering 14 tools and 5 UI-confirmed mutations. |
| `hyp_2` | **supported** | `editor.js` + `media.js` + `fx.js` + `subs.js` + `aiedit.js` + `voice.js` drive `1080x1920` composition across 4 modes (`raw`, `remix`, `merge`, `talk`), FNV-1a `accLook()` anti-dup variation, transparent offscreen `BrowserWindow` PNG overlay capture, UTF-8 BOM ASS subtitles (6 styles, 14 TTFs, `Intl.Segmenter('th')`), sidechain audio ducking + `-14 LUFS` `loudnorm`, and 6–12 frame AI contact-sheet QC. |
| `hyp_3` | **supported** | `webgen.js` manages 14 `SITES` across dual Electron `BrowserWindow` + Chrome CDP WebSocket backends (paired with `hfext.js` for Chrome-only/extension sites), `shop.js` + `shopee-engine.js` ingest affiliate catalogs from TikTok Shop & Shopee GQL, and `autopost.js` + `social.js` + `facebook.js` + `webkit/*-page.js` schedule and publish to FB, TikTok, YouTube, Instagram, and X. |
| `hyp_4` | **supported** | `Cutpang.exe` ships with `0/7` hardened Electron fuses (`RunAsNode=enabled`, `EnableCookieEncryption=disabled`, `EnableNodeOptionsEnvironmentVariable=enabled`, `EnableNodeCliInspectArguments=enabled`, `EnableEmbeddedAsarIntegrityValidation=disabled`, `OnlyLoadAppFromAsar=disabled`, `GrantFileProtocolExtraPrivileges=enabled`); main window uses `sandbox: false` while IPC and local HTTP bridges rely on ad-hoc token/path checks. ClipJung must harden all 7 fuses, enable sandbox + Zod IPC schemas, and allowlist `pdmedia://` roots. |

---

## 3. Settled Findings (`fnd_1` – `fnd_9`)

1. **`fnd_1` (Shell & Packaging):** Electron app (`productName: Cutpang`, `v0.5.11`) spanning 57 mapped modules ([module-inventory.json](../data/module-inventory.json)), `0/7` hardened fuses, `mainWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`).
2. **`fnd_2` (Persistence & IPC):** Built-in `node:sqlite` (`DatabaseSync` with `WAL` + `foreign_keys=ON`) across **12 tables** (`10` in `db.js` + `footage` in `footage.js` + `agent_chat` in `agentchat.js`) plus `2` indexes (`clips_space`, `snaps_space`), **97** IPC channels over `window.pd`, and `pdmedia://local/...` HTTP 206 streaming ([sqlite-schema.sql](../data/sqlite-schema.sql), [ipc-and-mcp-contracts.json](../data/ipc-and-mcp-contracts.json)).
3. **`fnd_3` (Agent Chat & MCP):** Ephemeral `127.0.0.1:0` bridge + unpacked `src/mcp/server.js` (JSON-RPC `2025-06-18`) exposing **14 MCP tools**, **5 confirmation-gated mutations** (30m timeout), env scrubbing (`ANTHROPIC_API_KEY`, `CLAUDECODE`, `ELECTRON_RUN_AS_NODE`), and `jobs` token/cache/cost tracking.
4. **`fnd_4` (Video / Audio / AI QC Engine):** `editor.js`, `media.js`, `aiedit.js`, `fx.js`, `subs.js`, `voice.js`, `phonein.js` handle full `1080x1920` composition, beat flux + autocorrelation (`70–180 BPM` normalized `85–160`), `sidechaincompress` ducking, `loudnorm`, AI contact-sheet QC, `pdclone`/`eleven_v3` TTS, and port `8791–8795` LAN QR uploads.
5. **`fnd_5` (Webgen & AI Copy Providers):** 14 `SITES` (`flow`, `gemini`, `chatgpt`, `youtube`, `tiktok`, `instagram`, `x`, `suno`, `shopee`, `vids`, `metaai`, `hfweb`, `grok`, `facebook`), dual Electron/Chrome CDP engines, `hfext.js` loopback bridge, and 5 `texts.js` providers (`cc`, `pd`, `gemini`, `openai`, `claude`).
6. **`fnd_6` (Affiliate Commerce):** `shop.js` & `shopee-engine.js` sync TikTok Shop Showcase lists and Shopee Affiliate v3 GraphQL offers (`productOfferLinks`, `batchCustomLink`) into `products`.
7. **`fnd_7` (Autopilot & Multi-Platform Publishing):** `autopost.js` schedules default `4 clips/day` between `10:00–22:00` up to `3 days` ahead with approval gates; `social.js` + platform modules target FB Graph/Page, TikTok Studio + Product Basket, YouTube Studio, IG Reels, and X.
8. **`fnd_8` (UI / Presets / Assets):** 9 views (`v-studio`, `v-dash`, `v-accounts`, `v-acc`, `v-clips`, `v-made`, `v-queue`, `v-texts`, `v-settings`), 11 `STYLE_PRESETS` + matched `SFX_BY_STYLE`/`TRANS_BY_STYLE`, 11 `OVL.LOOKS`, 32 UI WOFF2 fonts (`74` slices), 12 `EMO_CATS`, 6 OVL FX, 14 grading sliders + 17 `FX_PRESETS`, marquee drag-select, and 6-state floating mascot.
9. **`fnd_9` (Live Execution Results `T1`–`T13`):** Safe local subsystems verified live across 13 test suites (`T1`–`T13` + `T6_exact`) and surfaced 2 real implementation defects fixed in ClipJung specs (see [cutpang-live-test-report.md](./cutpang-live-test-report.md)).

---

## 4. Open Unknowns (Explicit External/Runtime Boundaries)

- `unk_c192c8e511c0c99d` (*medium*, `platform-automation`): Live post-login DOM responses and anti-bot challenges on logged-in social/webgen/affiliate portals (requires user accounts).
- `unk_4779c3cb90352e1d` (*medium*, `external-services`): Proprietary worker payloads & rate limits on `pd-space-license`, `pd-auto-ai-gateway`, `pd-voiceclone`, and paid third-party TTS/LLM keys.
- `unk_3526a4baccf5b80d` (*low*, `browser-extension`): Unbundled companion Chrome Extension (`ibdklehljjccibbkfpekffiijfdceekf`) internal script payloads polling `hfext.js`.
- `unk_90bbdb8e34d2aae6` (*low*, `desktop-runtime`): Full multi-turn interactive click-through of a live paid Agent Chat job inside Cutpang UI.

---

## 5. ClipJung Clean-Room & Security Blueprint Summary

See [cutpang-clone-architecture.md](./cutpang-clone-architecture.md) and the `replica-architect` design package ([architecture.md](../replica/architecture.md), [schema.sql](../replica/schema.sql)) for the hardened Electron + Next.js/Postgres + Official API implementation plan.
