# ระบบ Agent Chat, Stdio MCP (14 Tools) และ Claude CLI Runtime

> วิเคราะห์จาก `src/main/agentchat.js`, `src/main/claude.js`, `src/main/claude-detect.js` และ `src/mcp/server.js` ([สเปก JSON](../data/ipc-and-mcp-contracts.json) | [Skill Blueprint](../skills/clipjung-agent-mcp/SKILL.md))

## 1. สถาปัตยกรรม MCP Bridge แบบ 2 ชั้น

```mermaid
sequenceDiagram
  autonumber
  participant UI as Renderer (ui/agentchat.js)
  participant AC as Main AgentChat (127.0.0.1:0)
  participant CC as claude.exe CLI
  participant MCP as src/mcp/server.js (stdio 2025-06-18)
  UI->>AC: agent:send (user prompt)
  AC->>AC: Start HTTP Bridge + random x-pdclip-token
  AC->>CC: Spawn claude.exe (-p --output-format stream-json --mcp-config)
  CC->>MCP: JSON-RPC initialize / tools/list
  MCP->>AC: GET /tools (x-pdclip-token)
  AC-->>MCP: 14 Tool Schemas
  CC->>MCP: tools/call (e.g. start_cut post="queue")
  MCP->>AC: POST /call (max 1MB)
  AC-->>UI: onAgent confirm card (30-min timeout)
  UI->>AC: agent:confirm (approve/deny)
  AC-->>MCP: Tool result JSON
  CC-->>AC: stream-json deltas + usage/cost
  AC-->>UI: Stream assistant reply + update jobs telemetry
```

> **ข้อสังเกตพอร์ต:** พอร์ต `127.0.0.1:47321–47325` ที่เปิดค้างตั้งแต่เปิดแอปเป็นของ `hfext.js` (สำหรับ Chrome Extension) ส่วน HTTP Bridge ของ `agentchat.js` จะ bind พอร์ตสุ่ม `127.0.0.1:0` เฉพาะตอนใช้งาน และป้องกันด้วย `x-pdclip-token` (HTTP `403` เมื่อไม่มีสิทธิ์, ทดสอบจริงแล้วใน `T1`)

## 2. แฟล็กและมาตรการ Sandbox ของ `claude.exe`

- **CLI Flags:** `-p --model <MODEL> --output-format stream-json --verbose --include-partial-messages --mcp-config <tmp.json> --strict-mcp-config --tools WebSearch,WebFetch,Read --allowedTools mcp__pdclip,WebSearch,WebFetch,Read --add-dir <workdir>/_myimg --append-system-prompt-file <sys.txt>` (+ `--resume <session_id>` เมื่อต่อบทสนทนาเดิม)
- **Env Stripping & Isolation:** ลบ `ANTHROPIC_API_KEY`, `CLAUDECODE`, `ELECTRON_RUN_AS_NODE` ออกจาก child process เพื่อป้องกัน conflict และ key leak จาก parent env พร้อมตั้ง `MCP_TOOL_TIMEOUT=10800000` (3 ชม.), `MCP_TIMEOUT=60000`, `ENABLE_TOOL_SEARCH=false`
- **Quota Probe (`claude-detect.js`):** รันตรวจสอบโควตาและparseฟิลด์ `rate_limit_event.rate_limit_info.unifiedWindows` (`five_hour` และ `seven_day`) รวมถึงตรวจจับ Node, Git, Chrome และ Edge บนเครื่อง

## 3. ตาราง 14 MCP Tools และ Confirmation Gates

| Tool | Required Args | Confirmation | หน้าที่ |
| --- | --- | --- | --- |
| `list_accounts` | `-` | อัตโนมัติ | รายชื่อบัญชี TikTok ในโปรแกรม พร้อมสถานะเข้าสู่ระบบ บอทเปิด/ปิด คลิปต่อวัน จำนวนฟุตพร้อมใช้ คลิปที่ตั้งเวลาไว้ ปัญหาที่ต้องแก้ |
| `list_footage` | `-` | อัตโนมัติ | คลิปดิบ · source "library" = คลังคลิปดิบที่ผู้ใช้เพิ่มจากคอม/มือถือ/โฟลเดอร์ (มีหมวด + จำนวนครั้งที่ถูกใช้ตัด) · source "account" = ฟุตในโฟลเดอร์ Drive ของบัญชี (ต้องระบุ account) · คืนรายชื่อหมวดด้วย |
| `list_styles` | `-` | อัตโนมัติ | สไตล์หน้าตาสำเร็จรูป (ตามหมวดสินค้า) · แม่แบบของฉัน · แนวข้อความ AI · แบบการตัด (footMode) · เพลงประกอบในตัว |
| `get_account_settings` | `account` | อัตโนมัติ | ค่าตั้งของบัญชี (แบบตัด ความยาว ข้อความ ชั้นบนคลิป สไตล์ เพลง เสียงพากย์ ช่วงเวลาโพสต์ คลิปต่อวัน ตรวจก่อนโพสต์ ฯลฯ) |
| `set_account_settings` | `account, settings` | **ต้องยืนยัน (30m)** | แก้ค่าตั้งของบัญชี (รวมกับค่าเดิม ช่องที่ไม่ส่งไม่เปลี่ยน) · คีย์ที่แก้ได้: footMode (raw/remix/merge/talk) · len [ต่ำสุด,สูงสุด] วินาที ([0,0] = อัตโนมัติ) · textSrc (lib/ai) · aiStyle · aiNote · layers {head,prod,price,fomo} · style_preset (id จาก list_styles) · my_template (ชื่อแม่แบบของฉัน) · sound {mode: favorites/foryou/off, vol} · voice {on} · perDay · windows [{from:"HH:MM",to:"HH:MM",n,now}] · ahead (วัน) · review (ตรวจก่อนโพสต์) · basket (ปักตะกร้า) · dedupe · maxUses · on (บอทตัด+โพสต์อัตโนมัติ: เปิด = ต้องให้ผู้ใช้อนุญาต) |
| `start_cut` | `account` | **ต้องยืนยัน (30m)** | สั่งตัดคลิป (ทำเบื้องหลัง คืนทันที) · files = รายการ path จาก list_footage หรือ "auto" ให้แอปเลือกจากคลัง (กรอง category ได้ เลือกที่ใช้น้อยก่อน) · mode: raw (1 ฟุต = 1 คลิป ทั้งฟุต) / remix (ยำหลายฟุตเป็นคลิปเดียว) / merge (รวม 4 ฟุต) / talk (คนพูดเป็นหลัก + ภาพแทรก) · count = จำนวนผลงาน · post: none (เก็บไว้ในคลิปที่ตัดแล้ว · ค่าเริ่ม) / queue (เข้าตารางโพสต์ของบัญชี) / now (โพสต์ทันที) · queue/now ต้องให้ผู้ใช้อนุญาต |
| `product_page_images` | `url` | อัตโนมัติ | เปิดหน้าสินค้า (Shopee / TikTok Shop / Lazada / เว็บร้าน ที่ต้องใช้เบราว์เซอร์ถึงจะขึ้น) ในหน้าต่างซ่อนของแอป แล้วดึงชื่อสินค้า + ลิงก์ภาพสินค้า (ภาพแรก = ภาพหลัก) · ผู้ใช้ส่งลิงก์สินค้ามา = ใช้อันนี้ก่อน WebFetch · ได้ลิงก์ภาพแล้วส่งต่อให้ fetch_product_image |
| `fetch_product_image` | `url` | อัตโนมัติ | โหลดภาพสินค้าจากลิงก์ภาพ (https · jpg/png/webp) มาเก็บในเครื่อง เพื่อใช้แปะบนคลิป · หาภาพเองได้ด้วย WebSearch/WebFetch (เลือกภาพสินค้าชัด พื้นสะอาด ตรงรุ่น/สีที่ผู้ใช้บอก) · โหลดแล้วเปิดดูไฟล์ด้วย Read ก่อนใช้ว่าตรงสินค้าจริง · ได้ path ไปใส่ start_cut.product_image |
| `list_cut_clips` | `-` | อัตโนมัติ | คลิปที่ตัดแล้ว · stage: done (เก็บไว้) / review (รอตรวจ) / scheduled (ตั้งเวลาแล้ว) / posted / producing / dropped · คืน id สำหรับโพสต์ |
| `queue_status` | `-` | อัตโนมัติ | งานตัดที่กำลังทำ/ความคืบหน้า + คิวโพสต์ที่ตั้งเวลาไว้ของแต่ละบัญชี |
| `schedule_post` | `clip_ids` | **ต้องยืนยัน (30m)** | ตั้งเวลาโพสต์คลิปที่ตัดแล้ว (ต้องให้ผู้ใช้อนุญาต) · clip_ids · account = ย้ายไปโพสต์บัญชีนี้ (ไม่ส่ง = บัญชีเดิม) · times = เวลา ISO ต่อคลิปตามลำดับ (ไม่ส่ง = ช่องว่างถัดไปของตารางโพสต์บัญชี) · product_id = ปักตะกร้าสินค้านี้ ("" = ไม่ปัก) |
| `post_now` | `clip_ids` | **ต้องยืนยัน (30m)** | โพสต์คลิปขึ้น TikTok ทันที (ต้องให้ผู้ใช้อนุญาต) · clip_ids · account = ย้ายไปบัญชีนี้ก่อน (เฉพาะคลิปที่ยังไม่โพสต์) |
| `cancel_clips` | `clip_ids` | **ต้องยืนยัน (30m)** | ยกเลิกคลิป/ถอนออกจากคิวโพสต์ (ต้องให้ผู้ใช้อนุญาต) · คลิปที่โพสต์แล้วถอนไม่ได้ |
| `claude_quota` | `-` | อัตโนมัติ | โควต้า Claude ที่ใช้ไป (รอบ 5 ชม. / สัปดาห์) + เวลารีเซ็ต |

## 4. Telemetry ใน SQLite `jobs`

ทุกเซสชันของ Agent Chat จะบันทึก `tok_in`, `tok_out`, `cache_read`, `cache_write`, `cost`, `turns`, `util_d`, `eco`, `models`, `gens`, `api` ลงตาราง `jobs` เพื่อให้แสดงต้นทุนต่อคลิปและประวัติการทำงานย้อนหลังได้ครบถ้วน
