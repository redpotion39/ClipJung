# ClipJung — 100% Clean-Room Architecture & Design Blueprint (Clone Spec of Cutpang v0.5.11)

> เอกสารและสเปก Clean-Room สำหรับสร้าง **ClipJung** เพื่อทดแทนความสามารถทั้งหมดของ Cutpang (`PD Clip Poster` v0.5.11) ด้วยสถาปัตยกรรม Hybrid Electron + Next.js/Postgres + Official APIs, Design System ผ่านเกณฑ์ WCAG AA 26/26, ความปลอดภัย Electron Fuses 7/7 และผลทดสอบจริง `T1`–`T13`

---

## 1. สารบัญเอกสารและสเปกทั้งหมด

### A. `replica-architect` & `replica-design` Package (`replica/`)
| ไฟล์ | หน้าที่หลัก |
| --- | --- |
| [replica/recon.md](./replica/recon.md) | แผนที่หน้าจอ `S-01`–`S-10`, Entities, User Flows และ Constraints จากการวิศวกรรมย้อนกลับ |
| [replica/features.csv](./replica/features.csv) | ตารางฟีเจอร์ 21 กลุ่มแยก `must-have`, `should-have`, `could-have`, `omit-unsafe` |
| [replica/architecture.md](./replica/architecture.md) | สถาปัตยกรรม Hybrid Stack, Flow APIs (Official APIs Only), Webhooks/Cron, Risk Mitigation & Build Order 4 ขั้น |
| [replica/schema.sql](./replica/schema.sql) | Postgres DDL 14 ตาราง (`uuid` PK, `timestamptz`, `*_cents` integer money, `CHECK` constraints, unique slot/path constraints, RLS policies) |
| [replica/design/tokens.json](./replica/design/tokens.json) | Design Tokens เชิงบทบาท (`bg`, `surface`, `border-input`, `accent` placeholder, typography, space, radius, shadows) |
| [replica/design/tokens.css](./replica/design/tokens.css) | CSS Custom Properties (`--color-*`, `--font-*`, `--type-*`, `.tabular-nums`, `:focus-visible`, reduced motion) |
| [replica/design/tailwind.config.ts](./replica/design/tailwind.config.ts) | Tailwind CSS Theme mapping จาก tokens (`bg-surface`, `text-text-muted`, `border-border-input`) |
| [replica/design/contrast-report.txt](./replica/design/contrast-report.txt) | ผลตรวจสอบ WCAG 2.2 AA (`contrast.py`: **26 pairs, 0 failing AA**) |
| [replica/design/components.md](./replica/design/components.md) | สเปก **18 Components** ครบทุก state (`default/hover/active/focus/disabled/loading/error/empty`) & A11y |
| [replica/design/showcase.html](./replica/design/showcase.html) | หน้า `/design` แสดง tokens, type scale และ UI primitives แบบแยกเดี่ยว |
| [replica/design/primitives/index.ts](./replica/design/primitives/index.ts) | React + TypeScript UI Primitives 13 ไฟล์ (ใช้ Lucide MIT, ไร้ raw hex, WAI-ARIA/Radix pattern) |
| [replica/build-log.md](./replica/build-log.md) | บันทึกการสร้างหน้าจอ `S-01`–`S-10` ครบทุกสถานะและจุดรอเชื่อมต่อ `/replica-backend` |
| [replica/backend.md](./replica/backend.md) | คู่มือหลังบ้าน Auth/SQLite/Postgres RLS, Official APIs, Stripe Test Mode, Privacy & Security Checklist |
| [src/App.tsx](./src/App.tsx) | React + Vite + TypeScript frontend application (ครบทั้ง 10 หน้าจอ + `/design` + Live API Hydration) |
| [server/app.ts](./server/app.ts) | Node 24 Backend API (Auth, SQLite WAL, FFmpeg/ffprobe, Stripe Webhooks, Loopback MCP, Official Adapters) |
| [db/migrations/0001_local_sqlite.sql](./db/migrations/0001_local_sqlite.sql) | SQLite + Postgres RLS checked-in migrations (`db/migrations/*.sql`) และ `.env.example` |
| [replica/clone-screens/S-01.png](./replica/clone-screens/S-01.png) | ภาพหน้าจอจริงจากการทดสอบ E2E (`S-01.png`–`S-10.png`) บน Chrome Headless ที่ 1440×900 |

### B. Technical Documentation (`docs/`)
| ไฟล์ | เนื้อหา |
| --- | --- |
| [docs/cutpang-craft-anything-report.md](./docs/cutpang-craft-anything-report.md) | รายงาน Craft Anything ฉบับสมบูรณ์พร้อม `ev_*`, สมมติฐาน `hyp_1`–`hyp_4`, ข้อค้นพบ `fnd_1`–`fnd_9` และ `unk_*` |
| [docs/cutpang-clone-architecture.md](./docs/cutpang-clone-architecture.md) | สถาปัตยกรรม Electron 4 Process Boundaries, 97 IPC, `pdmedia://`, SQLite 12 ตาราง และตารางปิดช่องโหว่ 0/7 Fuses |
| [docs/cutpang-skills-and-mcp.md](./docs/cutpang-skills-and-mcp.md) | Agent Chat, Ephemeral HTTP Bridge (`127.0.0.1:0`), Stdio MCP JSON-RPC `2025-06-18`, 14 Tools & 5 Confirmation Gates |
| [docs/cutpang-video-studio-pipeline.md](./docs/cutpang-video-studio-pipeline.md) | Pipeline `1080x1920`, `accLook()` FNV-1a, Offscreen PNG, Thai ASS + `libass` fix, Beat Ducking/Loudnorm, AI Contact Sheet QC & LAN QR |
| [docs/cutpang-webgen-shop-social.md](./docs/cutpang-webgen-shop-social.md) | 14 Webgen Sites, `hfext.js` Bridge, 5 Text + 2 TTS Providers, Affiliate Shop (TikTok/Shopee), Autopilot & Social 5 แพลตฟอร์ม |
| [docs/cutpang-ui-ux-blueprint.md](./docs/cutpang-ui-ux-blueprint.md) | 9 มุมมองหลัก UI, 11 Style Presets, 11 Looks, 32 UI Fonts, 14 Grading Sliders + 17 Presets, Marquee และ Mascot |
| [docs/clean-room-prompt-specs.md](./docs/clean-room-prompt-specs.md) | สัญญา Prompt & JSON Schema ที่เขียนขึ้นใหม่แบบ Clean-Room สำหรับ Agent, Shot Planner/QC และ Copywriter |
| [docs/cutpang-live-test-report.md](./docs/cutpang-live-test-report.md) | ผลการทดสอบจริง `T1`–`T13` (+ `T6_exact`), 2 บั๊กที่เจอจริง (`T5` `-inf`, `T6` Windows `libass`) และ Matrix ขอบเขตการตรวจ |

### C. Machine-Readable Data Catalogs (`data/`)
| ไฟล์ | ข้อมูล |
| --- | --- |
| [data/sqlite-schema.sql](./data/sqlite-schema.sql) | SQLite DDL 12 ตาราง + 2 indexes สำหรับ Local Offline Cache (`node:sqlite` WAL + FK) |
| [data/ipc-and-mcp-contracts.json](./data/ipc-and-mcp-contracts.json) | `window.pd`, `pdmedia://`, ทั้ง `97` IPC channels และทั้ง `14` MCP tools |
| [data/studio-styles-presets.json](./data/studio-styles-presets.json) | `11` Presets, `11` Looks, `32` UI Fonts, `14` Sub TTFs, `6` ASS Styles, 17 Color Presets |
| [data/media-assets-spec.json](./data/media-assets-spec.json) | สเปกทดแทนแบบ Clean-Room: 14 SIL OFL Thai TTFs (พร้อม internal family name), 9 BGM, 27 SFX, 6 Mascot States |
| [data/platforms-and-providers.json](./data/platforms-and-providers.json) | ทั้ง `14` เว็บพอร์ทัล, 5 AI Text, 2 TTS, 2 Affiliate Sources, 5 Social Publishers + Official API Roadmap |
| [data/module-inventory.json](./data/module-inventory.json) | บัญชีโมดูลครบ **57/57** ไฟล์ (`55` ASAR JS + `ui/index.html` + unpacked `src/mcp/server.js`) |
| [data/live-test-results.json](./data/live-test-results.json) | ข้อมูลผลทดสอบ `T1`–`T13` (`13` ชุด) และตัวเลข benchmark ที่วัดได้จริง |

### D. Modular Agent Skill Blueprints (`skills/`)
- [clipjung-agent-mcp](./skills/clipjung-agent-mcp/SKILL.md) — Local MCP HTTP bridge + stdio JSON-RPC `2025-06-18` + 5 confirmation gates
- [clipjung-claude-runtime](./skills/clipjung-claude-runtime/SKILL.md) — Claude Code CLI env scrubbing, 5h/7d quota probe, SQLite `jobs` accounting
- [clipjung-auto-cut-editor](./skills/clipjung-auto-cut-editor/SKILL.md) — `raw`/`remix`/`merge`/`talk`, `-90dB` silence clamp, `accLook()` FNV-1a, AI Contact Sheet QC
- [clipjung-studio-overlays](./skills/clipjung-studio-overlays/SKILL.md) — `1080x1920` studio canvas, offscreen PNG, `Intl.Segmenter('th')`, Windows `libass` exact TTF names
- [clipjung-voice-audio](./skills/clipjung-voice-audio/SKILL.md) — Beat detection (`70–180 BPM`), sidechain ducking, `-14 LUFS`, BYOK TTS, QR Phone-In (`8791–8795`)
- [clipjung-webgen-providers](./skills/clipjung-webgen-providers/SKILL.md) — Official BYOK SDKs & user-operated CDP companion (zero CAPTCHA bypass)
- [clipjung-affiliate-shop](./skills/clipjung-affiliate-shop/SKILL.md) — Shopee/TikTok Shop Open API intake + integer `*_cents` storage
- [clipjung-social-autopost](./skills/clipjung-social-autopost/SKILL.md) — Timezone slot allocator, `clips_space_slot_uniq`, Official OAuth2 publishing (YT/Meta/TT/X)

---

## 2. Coverage & Live Verification Summary

- **Static Parity:** `57/57` โมดูล (`100%`), `97/97` IPC channels, `14/14` MCP tools, `12/12` SQLite tables (mirror สู่ Postgres 14 ตารางพร้อม RLS).
- **Live Verification (`13/13 PASS` ในเครื่องภายใน & public feed):**
  - `T1`–`T2`: Local HTTP `403` auth rejection บน `127.0.0.1:47321` + `src/mcp/server.js` stdio JSON-RPC `2025-06-18` (8/8 responses)
  - `T3`–`T4`: ตรวจ `claude.exe 2.1.222`, `git`, Chrome/Edge, Node `v24.18.0`, FFmpeg `6.1.1` ครบ 18 filters
  - `T5`–`T10`: Silence jump-cut (ค้นพบบั๊ก `-inf` -> ยืนยันที่ `-66dB` floor), Thai ASS (ค้นพบ fallback `"Kanit"` -> ยืนยัน `Kanit-ExtraBold` ด้วย `"Kanit ExtraBold"`), Offscreen Badge+Marquee composite, `xfade`+vignette+`1.25x` (`3.67s`), `120->117 BPM` beat+duck+`-13.8 LUFS` loudnorm, Scene cuts+Contact Sheet
  - `T11`–`T13`: LAN QR upload (`65,536B` SHA-256 ตรง 100%), `node:sqlite` 12 ตาราง CRUD + lifecycle `posted`, GitHub `releases.atom` HTTP `200` (`v0.5.11`)
- **Explicit External/Paid Blocks:** การโพสต์โซเชียลจริง, AI webgen พอร์ทัลที่ติดบัญชี/ล็อกอิน, การดึงข้อมูลร้านค้า Shopee/TikTok จริง, และ TTS/LLM แบบเสียค่าใช้จ่ายจริง ต้องทดสอบแยกเมื่อผู้ใช้ใส่บัญชีและ API keys ของตนเอง

## 3. Clean-Room & Security Hardening Checklist

1. **Electron Binary Fuses (7/7):** เปิด `EnableCookieEncryption`, `EnableEmbeddedAsarIntegrityValidation`, `OnlyLoadAppFromAsar`; ปิด `EnableNodeOptionsEnvironmentVariable`, `EnableNodeCliInspectArguments`, `GrantFileProtocolExtraPrivileges` และแยก Node MCP runner ออกนอก main binary
2. **Process Isolation & IPC Validation:** เปิด `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, Validate ทุก argument ของทั้ง 97 IPC channels ด้วย Zod และจำกัดสิทธิ์ `pdmedia://` เฉพาะ workspace directories
3. **Zero Proprietary Carryover:** ไม่มี `_0x` obfuscated source, ไม่มีข้อความประกาศซอร์สปิดของต้นทาง, ไม่มีข้อความ copy-bank ดิบ, ไม่มีการ bypass license/CAPTCHA และไม่มี binary ลิขสิทธิ์ (PNG/JPG/TTF/WOFF2/MP3) ใน `D:\project\clipjung`

## 4. Next Step (`replica-test`)

- **Current Build:** Frontend ครบทั้ง `10/10` หน้าจอ + Backend API (`Auth`, `SQLite WAL`, `Postgres RLS`, `Stripe Test`, `Resend`, `FFmpeg/ffprobe`, `Loopback MCP`, `Official OAuth/BYOK`) พร้อมชุดทดสอบ `npm run test:backend` แล้ว
- **Next Phase:** Run **`/replica-test`** (ทดสอบ end-to-end ครบทุก user flow) และ **`/replica-brand`** ก่อนเปิดตัวเพื่อเปลี่ยน placeholder `accent` จาก [tokens.json](./replica/design/tokens.json) เป็นสีแบรนด์ของ ClipJung เอง แล้วจึง **`/replica-deploy`** ครับ
