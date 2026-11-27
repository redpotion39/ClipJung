# รายงานผลการทดสอบจริง Cutpang & FFmpeg Pipeline (`T1`–`T13`)

> ทดสอบจริงในสภาพแวดล้อม Windows (`v24.18.0`, `2.1.222 (Claude Code)`, FFmpeg 6.1.1) เมื่อ `2026-11-27T21:54:20.604Z` พร้อมบันทึกทั้งผลรอบแรกที่ล้มเหลวและรอบแก้เพื่อแสดงพฤติกรรมจริง 100% ([JSON ผลเทสต์ฉบับเต็ม](../data/live-test-results.json))

## 1. ตารางสรุปผลการทดสอบที่รันได้จริง (`13/13 PASS` ในขอบเขตที่ไม่ใช้คีย์/บัญชีภายนอก)

| Test | หัวข้อทดสอบ | สถานะสุดท้าย | หลักฐานและตัวเลขที่วัดได้จริง |
| --- | --- | --- | --- |
| `T1` | IPC / Local Bridge | **PASS** | HTTP `403` (`{}`, 8ms) บน `127.0.0.1:47321` |
| `T2` | MCP Stdio Server | **PASS** | MCP `pdclip v0.1.0`, protocol `2025-06-18`, 8/8 responses, err `-32601` (87ms) |
| `T3` | Runtime Detection | **PASS** | Claude `2.1.222 (Claude Code)`, Git `git version 2.55.0.windows.3`, Chrome+Edge found, Node `v24.18.0` |
| `T4` | FFmpeg Capabilities | **PASS** | FFmpeg 6.1.1: `libx264`+`aac` และทั้ง 18/18 filters ผ่านครบ |
| `T5` | Silence Jump-Cut | **PASS** | Initial FAIL กับ `-inf`; Fixed PASS กับ `-66dB` floor (`p10=-81.7dB`, `threshold=-60.4dB`, ตัดเหลือ 4.45s ประหยัด 1.55s, 52539B) |
| `T6` | Thai ASS Subtitle Burn | **PASS** | Fallback พบเมื่อใช้ `'Kanit'`; **PASS** เมื่อใช้ exact TTF `'Kanit ExtraBold'` -> `Kanit-ExtraBold` (17484B MP4 / 57392B PNG) |
| `T7` | PNG Overlay & Marquee Composite | **PASS** | Badge 10593B + Marquee 5523B -> MP4 32174B (640ms) |
| `T8` | FX xfade + Vignette + 1.25x Speedup | **PASS** | xfade+eq+vignette+1.25x: expected 3.6s, actual 3.67s (3528309B, 2982ms) |
| `T9` | Audio Beat Detect + Ducking + Loudnorm | **PASS** | Detected 117 BPM (target 120), loudnorm -13.8 LUFS / -9.9 dBTP (81527B) |
| `T10` | Scene Cuts & Contact Sheet | **PASS** | Scene cuts at PTS `[1, 2, 3]`, contact sheet PNG 22766B (54ms) |
| `T11` | LAN Phone-In QR Upload | **PASS** | GET `200`, POST `200`, 65536B SHA-256 matched=True, QR PNG generated (111ms) |
| `T12` | SQLite 12-Table CRUD & Clip Lifecycle | **PASS** | `12`/12 tables in `node:sqlite`, clip lifecycle `posted` |
| `T13` | Public Release Feed Reachability | **PASS** | HTTPS GET HTTP `200` (8361B, 508ms), latest `v0.5.11` |

## 2. บั๊กจริง 2 จุดที่พบระหว่างการทดสอบ (และแนวทางแก้ใน ClipJung)

### 1) `T5`: `editor.js speechRanges()` กับความเงียบระดับ Digital `-inf dB`
- **ที่พบจริง:** การทดสอบรอบแรกใช้ `anullsrc` แทรกความเงียบดิจิทัล ผลคือ `silencesDetected: []` (ไม่ตัดความเงียบออกเลย) เพราะอัลกอริทึมกรอง `dbArr.filter(v => v > -90)` ออกก่อนคำนวณ `p10`/`p95`
- **ผลรอบแก้ (`-66 dB` noise floor):** เมื่อมี room-floor ปกติ วัดได้ `p10 = -81.7 dB`, `p95 = -20.9 dB`, `threshold = -60.4 dB`, ตัดเหลือ `4.45s` จาก `6s` (ประหยัด `1.55s`)
- **ทางแก้ใน ClipJung:** Clamp ค่า `-inf` ให้เป็น `-90.0` แทนการกรองทิ้ง และเสริม fallback ด้วย FFmpeg `silencedetect`

### 2) `T6`: ชื่อฟอนต์ `libass` บน Windows (`Kanit` vs `Kanit ExtraBold`)
- **ที่พบจริง:** เมื่อส่งชื่อฟอนต์ `"Kanit"` ไปยัง `ass=...:fontsdir=...` log `fontselect` รายงาน `Kanit -> ArialMT / LeelawadeeUI` (fallback)
- **ผลรอบแก้ (`T6_exact`):** เมื่อส่ง internal TTF family name `"Kanit ExtraBold"` (ตามที่ `subs.js FONTDEF` ระบุไว้จริง) `libass` รายงานตรงเผง:
  `fontselect: (Kanit ExtraBold, 400, 0) -> Kanit-ExtraBold, 0, Kanit-ExtraBold`
- **ทางแก้ใน ClipJung:** บังคับ mapping ระหว่าง UI key กับ internal TTF family name ผ่านตาราง [media-assets-spec.json](../data/media-assets-spec.json) และตรวจ `fontselect` ใน test suite อัตโนมัติ

## 3. ขอบเขตการยืนยันผล (Verification Boundary Matrix)

| ระดับการยืนยัน | รายการ |
| --- | --- |
| **PASS (Live Tested)** | `T1` (HTTP 403 probe), `T2` (`server.js` stdio MCP), `T3` (CLI/Browser detect), `T4` (FFmpeg 18 filters), `T5` (Jump-cut), `T6`+`T6_exact` (Thai ASS `Kanit-ExtraBold`), `T7` (Overlay PNG composite), `T8` (FX+xfade+1.25x), `T9` (BPM+ducking+loudnorm), `T10` (Scene cuts+contact sheet), `T11` (LAN HTTP+QR SHA-256), `T12` (SQLite 12 tables), `T13` (`releases.atom` 200) |
| **STATICALLY VERIFIED** | ทั้ง 57/57 โมดูล, 97 IPC channels, 14 MCP tool schemas & 5 confirmation gates, 11 Presets / 11 Looks / 32 UI fonts / 14 sub fonts / 6 ASS styles / 17 FX presets, 0/7 Electron fuses posture |
| **BLOCKED — EXTERNAL ACCOUNT / PAID KEY** | การโพสต์ลง TikTok/FB/YT/IG/X จริง, เว็บ AI webgen จริง (Flow/Gemini/ChatGPT/Grok/Meta/Higgsfield/Vids/Suno), scraping TikTok Shop/Shopee จริง, TTS/LLM แบบเสียค่าใช้จ่ายจริง, ระบบ License server, และซอร์สภายใน Chrome extension `ibdklehljjccibbkfpekffiijfdceekf` |
