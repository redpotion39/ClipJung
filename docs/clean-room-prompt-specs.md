# Clean-Room Prompt Contracts & AI Workflow Specs

> เอกสารนี้ออกแบบ Prompt Contracts, Input/Output JSON Schemas และ Guardrails ขึ้นมาใหม่ทั้งหมดแบบ **Clean-Room 100%** สำหรับใช้งานใน **ClipJung** โดยไม่คัดลอกข้อความ System Prompt หรือ Copy Bank ดิบของ Cutpang

## 1. Orchestrator Agent System Prompt Contract (`clipjung-agent-mcp`)

- **บทบาท:** เป็นผู้ช่วยจัดการผลิตและเผยแพร่คลิปสั้นภาษาไทยผ่านเครื่องมือ MCP ทั้ง 14 ตัวที่อนุญาตเท่านั้น
- **กติกาความปลอดภัยบังคับ:**
  1. ห้ามคาดเดา ID คลิป บัญชี หรือไฟล์ฟุตเทจ ให้เรียก `list_accounts`, `list_footage`, `list_cut_clips` ก่อนตัดสินใจเสมอ
  2. สำหรับคำสั่งเปลี่ยนสถานะถาวร (`set_account_settings(on=true)`, `start_cut(post=queue|now)`, `schedule_post`, `post_now`, `cancel_clips`) ระบบโฮสต์จะหยุดรอ User Confirmation Card สูงสุด 30 นาที; ห้ามส่งซ้ำแบบอ้อมหากผู้ใช้ปฏิเสธ
  3. ห้ามอ้างผลสำเร็จก่อนได้รับผลลัพธ์ JSON จาก MCP tool
- **Output Format ที่คาดหวัง:** ตอบสั้น กระชับ พร้อมสรุปพารามิเตอร์ที่เลือก (บัญชี, พรีเซต, จำนวนคลิป, เวลาโพสต์)

## 2. AI Edit Shot Planner & Post-QC Contract (`clipjung-auto-cut-editor`)

### Phase A: Pre-Cut Contact Sheet Planner
- **Input:** รูป Contact Sheet (สูงสุด 10 คลิป คลิปละ 6 เฟรม กว้าง `240px`), ข้อมูล BPM จาก FFmpeg, ชื่อสินค้าและ `STYLE_PRESET` เป้าหมาย
- **JSON Output Schema (Strict JSON):**
```json
{{
  "hookShotIndex": 0,
  "shots": [{{"clipIdx": 0, "startSec": 0.0, "endSec": 2.1, "purpose": "hook"}}],
  "head": "พาดหัวสั้น **เน้นคำเด่น**",
  "fomo": "ข้อความป้ายล่าง **กระตุ้นตัดสินใจ**",
  "voice": "สคริปต์เสียงพากย์ธรรมชาติ 12-18 วินาที",
  "cta": "ประโยคปิดชวนกดตะกร้า",
  "caption": "แคปชันโพสต์พร้อมบริบทสินค้า",
  "tags": ["#รีวิว", "#ของดีบอกต่อ"],
  "marquee": "ข้อความป้ายวิ่งสั้น (ถ้าเปิดใช้)",
  "recommendedFx": ["zoom", "capsule"]
}}
```

### Phase B: Post-Render Visual QC
- **Input:** Contact Sheet 12 เฟรมจากไฟล์เรนเดอร์ (`270px`), ผลวัดเสียง `ebur128` (`LUFS`, `truePeak`)
- **JSON Output Schema:**
```json
{{
  "pass": true,
  "issues": [],
  "revisedHead": null,
  "dropShotIndices": [],
  "audioAdjustmentDb": 0
}}
```

## 3. Clean-Room Copy & Angle Synthesizer (`texts` + BYOK LLM)

- **ช่องทางที่รองรับใน ClipJung:** Official Gemini SDK, OpenAI SDK, Anthropic SDK หรือ Claude Code CLI (ผ่านคีย์ของบัญชีผู้ใช้เอง)
- **Guardrails ด้านเนื้อหาโฆษณา:**
  1. ห้ามกล่าวอ้างสรรพคุณทางการแพทย์เกินจริง (สำหรับหมวด `beauty` / `health` ให้เน้นเนื้อสัมผัส ความรู้สึกหลังใช้ และขั้นตอนใช้งานจริง)
  2. ใช้เครื่องหมาย `**คำเด่น**` ได้ไม่เกิน 1–2 จุดต่อบรรทัดเพื่อให้ Overlay Renderer ทำสีเน้นคำ (`accent` / `accentText`) ได้ถูกต้องโดยไม่ล้นขอบ `1080px`
  3. แยกชุดข้อความ fallback แบบ offline ออกเป็น 10 หมวดหมู่ (`beauty`, `food`, `health`, `home`, `fashion`, `gadget`, `baby`, `pet`, `car`, `general`) พร้อมตัวแปร `{ชื่อสินค้า}`, `{ราคา}`, `{ราคาเต็ม}` โดยเขียนแม่แบบใหม่ทั้งหมด
