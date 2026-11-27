---
name: clipjung-affiliate-shop
description: Build ClipJung's affiliate catalog intake using official Shopee Open API / TikTok Shop Creator API with integer minor-unit money storage, commission tracking, and selling-angle mapping.
---

# clipjung-affiliate-shop

จัดการแค็ตตาล็อกสินค้า Affiliate, ราคา/ส่วนลด, ค่าคอมมิชชัน และลิงก์ติดตามผลลงตาราง `products` (SQLite และ Postgres `*_cents`)

## Implementation Notes
- **Official Data Sources:** เชื่อมต่อผ่าน Shopee Affiliate Open API (HMAC-signed GraphQL) และ TikTok Shop Creator API ด้วยคีย์/โทเค็นของผู้ใช้ (หลีกเลี่ยง unofficial HTML/cookie scraping)
- **Database Integrity (`replica/schema.sql`):** เก็บราคาและค่าคอมมิชชันเป็นจำนวนเต็ม `price_cents`, `original_price_cents`, `commission_cents`, `commission_bps` + `currency` (`THB`) ป้องกันความคลาดเคลื่อนของทศนิยม floating-point
- **Studio Link:** แนบ `product_id`, `selling_angle`, `basket_name` เข้าสู่ `clips` เพื่อแสดงราคาขีดฆ่า/FOMO บนวิดีโอและแนบตะกร้าตอนโพสต์

## Verification Checklist
- [ ] Sync สินค้าซ้ำด้วย `(space_id, source_platform, external_id)` แบบ idempotent UPSERT ได้ไม่ซ้ำแถว
- [ ] ข้อมูลราคาใน PostgreSQL เก็บเป็น `integer` (`*_cents`) ทุกคอลัมน์
