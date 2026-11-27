---
name: clipjung-social-autopost
description: Architect ClipJung's Autopilot slot planner, database unique-slot concurrency guards, official OAuth2 publishers (YouTube v3, Meta Graph FB/IG, TikTok API v2, X v2), and analytics snapshots.
---

# clipjung-social-autopost

พัฒนาตัวจัดตารางโพสต์อัตโนมัติ (Autopilot) และระบบเผยแพร่ข้าม 5 แพลตฟอร์มอย่างปลอดภัยและ idempotent

## Scheduling & Publishing Rules
- **Slot Allocation & Timezones:** คำนวณ slot ตาม timezone ของช่อง (ค่าเริ่มต้น `Asia/Bangkok`) แล้วเก็บ UTC `timestamptz` ลงฐานข้อมูล; บังคับ constraint `clips_space_slot_uniq` และ `FOR UPDATE SKIP LOCKED` กันโพสต์ซ้ำซ้อน
- **Approval Gate:** เคารพค่า `require_approval` (`producing -> review` vs `review -> scheduled`) และติดตามการใช้งานฟุตเทจ (`maxUses`) เพื่อไม่ซ้ำมุม
- **Official OAuth2 Adapters:** ใช้ YouTube Data API v3 (`videos.insert`), Meta Graph API (FB Reels + IG Reels Container), TikTok Content Posting API v2 และ X API v2 พร้อม `idempotency_key` และ exponential cooling window
- **Analytics Sync:** ดึงสถิติลง `stats_snapshots` และ `page_videos` ทุก 6 ชั่วโมงผ่าน background cron ([replica/architecture.md](../../replica/architecture.md))

## Verification Checklist
- [ ] Re-running publisher job ด้วย `idempotency_key` เดิมไม่โพสต์ซ้ำขึ้นโซเชียล
- [ ] สัญญาณสถานะคลิปเปลี่ยนผ่านครบ `producing -> review -> scheduled -> posted` (`T12`)
