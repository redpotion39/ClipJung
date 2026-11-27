---
name: clipjung-claude-runtime
description: Configure Claude Code CLI detection, stripped subprocess execution, unified 5h/7d rate-limit quota probing, and SQLite jobs token/cache/cost accounting in ClipJung.
---

# clipjung-claude-runtime

จัดการ runtime ของ Claude Code CLI (`claude.exe`) และการตรวจจับสภาพแวดล้อมเครื่องผู้ใช้ (Node, Git, Chrome/Edge) อย่างปลอดภัย

## Key Behaviors
- **Spawn Flags:** `-p --model <MODEL> --output-format stream-json --verbose --include-partial-messages --mcp-config <file> --strict-mcp-config --tools WebSearch,WebFetch,Read --allowedTools ... --append-system-prompt-file <sys> [--resume <sid>]`
- **Environment Scrubbing:** ลบ `ANTHROPIC_API_KEY`, `CLAUDECODE`, `ELECTRON_RUN_AS_NODE` ออกจาก child process env และตั้ง `MCP_TOOL_TIMEOUT=10800000`, `MCP_TIMEOUT=60000`, `ENABLE_TOOL_SEARCH=false`
- **Quota Probe & Accounting:** อ่าน `rate_limit_event.rate_limit_info.unifiedWindows.{five_hour,seven_day}` และบันทึก `tok_in`, `tok_out`, `cache_read`, `cache_write`, `cost`, `turns`, `util_d` ลงตาราง `jobs`
- **References:** [cutpang-skills-and-mcp.md](../../docs/cutpang-skills-and-mcp.md) | [cutpang-live-test-report.md](../../docs/cutpang-live-test-report.md)

## Verification Checklist
- [ ] ตรวจเจอ Chrome / Edge / Git / Node / Claude CLI บน Windows (`T3`)
- [ ] Parse `stream-json` line-by-line โดยไม่ block event loop ของ Electron main process
