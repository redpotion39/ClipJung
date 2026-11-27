---
name: clipjung-agent-mcp
description: Implement ClipJung's local HTTP MCP bridge (127.0.0.1:0 + token), stdio JSON-RPC 2025-06-18 proxy, 14 MCP tool schemas, and 5 UI confirmation gates for safe desktop agent automation.
---

# clipjung-agent-mcp

ออกแบบและพัฒนา Agent Chat + MCP Bridge ใน ClipJung ให้เทียบเท่า `agentchat.js` และ `src/mcp/server.js` แบบ clean-room และปลอดภัยกว่าเดิม

## Architecture & Contracts

- **HTTP Bridge:** Bind เฉพาะ `127.0.0.1:0` เมื่อเริ่มเซสชัน Agent Chat, บังคับ header `x-pdclip-token` (HTTP `403` เมื่อพลาด), จำกัด request body `<= 1,000,000` bytes สำหรับ `GET /tools` และ `POST /call`
- **Stdio Proxy:** รัน unpacked `mcp/server.js` (JSON-RPC `2025-06-18`) รับค่า env `PDCLIP_URL` และ `PDCLIP_TOKEN`
- **14 Tools + 5 Risky Confirmation Gates:**
  - Read / Configure (ไม่ติด gate): `list_accounts`, `list_footage`, `list_styles`, `get_account_settings`, `set_account_settings` (`on=false`), `start_cut` (`post="draft"`), `product_page_images`, `fetch_product_image`, `list_cut_clips`, `queue_status`, `claude_quota`
  - Interactive UI Confirm (timeout 30 นาที, ปฏิเสธแล้วห้ามทำซ้ำ): `set_account_settings(on=true)`, `start_cut(post="queue"|"now")`, `schedule_post`, `post_now`, `cancel_clips`
- **Contract Reference:** [ipc-and-mcp-contracts.json](../../data/ipc-and-mcp-contracts.json) | [cutpang-skills-and-mcp.md](../../docs/cutpang-skills-and-mcp.md)

## Verification Checklist
- [ ] Unauthenticated `GET /tools` คืน HTTP `403`
- [ ] `initialize`, `tools/list`, unknown method (`-32601`) ผ่าน stdio JSON-RPC
- [ ] ทั้ง 5 risky tools บล็อกรอ UI `agent:confirm` ก่อนเขียนลง DB หรือยิงคิวโพสต์
