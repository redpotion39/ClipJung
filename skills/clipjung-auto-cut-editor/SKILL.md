---
name: clipjung-auto-cut-editor
description: Build ClipJung's 1080x1920 FFmpeg composition engine across raw/remix/merge/talk modes, FNV-1a anti-duplicate looks, AI contact-sheet planning/QC, and silence trimming with -90dB clamp.
---

# clipjung-auto-cut-editor

สร้างเอนจินตัดต่อ `1080x1920` (30 fps) เทียบเท่า `editor.js`, `fx.js`, `aiedit.js` และ `footage.js` พร้อมแก้บั๊กที่พบในการทดสอบจริง

## Pipeline Rules
1. **4 Modes:** `raw` (คลิปเดี่ยว), `remix` (ตัดสลับช็อตจังหวะไว), `merge` (รวมหลายคลิป + `xfade`), `talk` (ตัดช่วงเงียบด้วย `speechRanges` / `silencedetect`)
2. **Silence Edge Case Fix (`T5`):** ห้ามกรอง `-inf dB` ทิ้งก่อนคำนวณ `p10`/`p95` ให้ clamp ลง `-90 dB` หรือสลับใช้ `silencedetect` ของ FFmpeg เสมอ
3. **FNV-1a `accLook()`:** แปลง Account ID เป็น deterministic micro-variance (`zoom`, `fx/fy`, `speed`, `eq`, `hue`, `noise`) ลดการชน hash คลิปซ้ำ
4. **AI Contact Sheet (`aiedit.js`):** สร้าง tile PNG (`240px` x 6 เฟรมตอนวางแผน, `270px` x 12 เฟรมหลังเรนเดอร์) ให้ vision LLM ตรวจ drop-shots และปรับหัวข้อ
5. **References:** [cutpang-video-studio-pipeline.md](../../docs/cutpang-video-studio-pipeline.md) | [clean-room-prompt-specs.md](../../docs/clean-room-prompt-specs.md)

## Verification Checklist
- [ ] `T4` FFmpeg 6.1+ มี 18 filters ครบ (`xfade`, `sidechaincompress`, `loudnorm`, `silencedetect`, `ass`, `overlay`, `tile`, ...)
- [ ] โหมด `talk` ตัดความเงียบได้แม้คลิปมีช่วง digital `-inf` silence (`T5` fix)
