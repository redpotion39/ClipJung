# สถาปัตยกรรม Cutpang v0.5.11 และพิมพ์เขียว Clean-Room ของ ClipJung

> สรุปโครงสร้างทั้ง 4 Process Boundary, ฐานข้อมูล SQLite 12 ตาราง, IPC 97 ช่องทาง, โปรโตคอล `pdmedia://`, ช่องโหว่ความปลอดภัย (0/7 Electron Fuses) และแนวทางออกแบบ ClipJung ([ดูข้อมูล IPC/MCP เต็ม](../data/ipc-and-mcp-contracts.json) | [Module Inventory 57/57](../data/module-inventory.json))

## 1. Topology ระดับระบบ

```mermaid
flowchart LR
  UI["Renderer UI (21 files under ui/)"] -->|"window.pd.call (97 IPC channels)"| MAIN["Main Process (Node + Electron)"]
  MAIN -->|"onChanged / onAgent push"| UI
  MAIN -->|"pdmedia://local (HTTP 206)"| UI
  MAIN -->|"node:sqlite WAL (12 tables)"| DB[("app.db / Cloud Postgres")]
  MAIN -->|"ffmpeg.exe 6.1.1 + Offscreen PNG"| MEDIA["Local Media & ASS Pipeline"]
  MAIN -->|"127.0.0.1:0 x-pdclip-token"| BRIDGE["Agent HTTP Bridge"]
  MCP["src/mcp/server.js (stdio 2025-06-18)"] <-->|"GET /tools, POST /call"| BRIDGE
  CLAUDE["claude.exe CLI"] <-->|"MCP stdio + stream-json"| MCP
  MAIN -->|"127.0.0.1:47321-47325 x-pd-hfx"| HFEXT["Chrome Extension Bridge"]
  MAIN -->|"8791-8795 QR Upload"| PHONE["LAN Phone Intake"]
```

## 2. สรุป IPC 97 ช่องทาง & Preload Bridge

`src/preload.js` เปิด API ชื่อ `window.pd` เพียง 4 เมธอด:
- `call(ch, ...args)` -> `ipcRenderer.invoke`
- `onChanged(cb)` -> รับสัญญาณรีเฟรช state (`'changed'`)
- `onAgent(cb)` -> รับ stream event ของ Agent Chat (`'agent'`)
- `pathOf(file)` -> ดึง absolute path ผ่าน `webUtils.getPathForFile`

การกระจาย IPC ทั้ง **97 ช่องทาง** (92 ใน `src/main/main.js` + 5 `agent:*` ใน `main.js`/`agentchat.js`):

| Domain | จำนวน IPC ช่องทาง |
| --- | --- |
| `accounts_and_spaces` | 15 |
| `agent_chat` | 5 |
| `ai_copy_and_models` | 5 |
| `app_core` | 3 |
| `auto_updater` | 2 |
| `claude_cli_runtime` | 6 |
| `clip_pipeline_and_queue` | 10 |
| `google_drive_intake` | 5 |
| `lan_phone_intake` | 4 |
| `licensing` | 6 |
| `products_and_affiliate` | 11 |
| `studio_cut_and_templates` | 16 |
| `voice_and_audio` | 9 |

## 3. โครงสร้างฐานข้อมูล 12 ตาราง (SQLite WAL + FK)

อ้างอิงสคีมาจริงจาก [sqlite-schema.sql](../data/sqlite-schema.sql) (`node:sqlite` `DatabaseSync`):
- **จาก `src/main/db.js` (10 ตาราง, 2 indexes):** `spaces`, `clips` (`clips_space`), `jobs`, `job_steps`, `messages`, `events`, `stats_snapshots` (`snaps_space`), `kv`, `page_videos`, `products` พร้อม incremental `ALTER TABLE` migrations (`spaces`: 8 คอลัมน์, `clips`: 11 คอลัมน์, `jobs`: 14 คอลัมน์ telemetry/token/cost, `stats_snapshots`: `views_day`, `products`: 4 คอลัมน์).
- **จาก `src/main/footage.js` (1 ตาราง):** `footage` (+ `ALTER TABLE ADD COLUMN sub`).
- **จาก `src/main/agentchat.js` (1 ตาราง):** `agent_chat`.

> **สำหรับ ClipJung Clean-Room:** ใช้ Hybrid Postgres (Supabase/Neon + Drizzle ORM ใน [replica/schema.sql](../replica/schema.sql)) เป็นศูนย์กลาง multi-device และคง SQLite 12 ตารางเป็น Offline Local Cache

## 4. สถานะความปลอดภัยและการอุดช่องโหว่ใน ClipJung

ผลการตรวจ `Cutpang.exe` (offset `0xbe312e8`, `ev_ba83bf93...`) พบว่า Electron Fuses ถูกปิดไว้ทั้ง **0 จาก 7** จุดสำคัญ:

| Fuse / Control | สถานะใน Cutpang v0.5.11 | มาตรฐาน ClipJung |
| --- | --- | --- |
| `RunAsNode` | enabled (ใช้รัน `src/mcp/server.js`) | ปิดใน Main App Binary และแยก helper Node runtime หรือ signed utility binary ต่างหาก (หรือตรวจ strict integrity) |
| `EnableCookieEncryption` | disabled | **เปิด (`true`)** เพื่อเข้ารหัส OS cookie store |
| `EnableNodeOptionsEnvironmentVariable` | enabled | **ปิด (`false`)** ป้องกัน `NODE_OPTIONS` injection |
| `EnableNodeCliInspectArguments` | enabled | **ปิด (`false`)** ใน production build |
| `EnableEmbeddedAsarIntegrityValidation` | disabled | **เปิด (`true`)** ตรวจแฮช ASAR ก่อนโหลด |
| `OnlyLoadAppFromAsar` | disabled | **เปิด (`true`)** ห้ามโหลด code นอก ASAR |
| `GrantFileProtocolExtraPrivileges` | enabled | **ปิด (`false`)** จำกัดสิทธิ์ `file://` |
| Main Window `sandbox` | `sandbox: false` | บังคับ `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` |
| `pdmedia://` Protocol & IPC Args | Decode URL path โดยตรง | Canonicalize + Allowlist เฉพาะโฟลเดอร์ workspace ที่อนุญาต + Validate ทุก IPC payload ด้วย Zod |
