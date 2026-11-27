# ClipJung Backend & Security Operations (`replica/backend.md`)

> ระบบหลังบ้าน Clean-Room ของ **ClipJung** — ใช้ **Official APIs + User BYOK / OAuth2 ของผู้ใช้เท่านั้น** (ไม่มีการเรียก private endpoint หรือ OAuth client ของต้นทาง), **Node 24 (`node:http`, `node:sqlite` WAL, `node:crypto`) + Zod**, **`ffmpeg.exe` / `ffprobe.exe`**, **Postgres + RLS migrations**, และ **Stripe Test Mode**

---

## 1. Local & Production Setup Commands

```bash
# 1. คัดลอกไฟล์ตัวแปรสภาพแวดล้อม แล้วกรอกคีย์ทดสอบของตนเอง (ห้าม commit .env.local)
cp .env.example .env.local

# 2. รัน SQLite migrations และข้อมูลตัวอย่าง Clean-Room
npm run migrate
npm run seed

# 3. รัน Backend API (พอร์ต 3001) และ Frontend Dev Server (พอร์ต 5173)
npm run dev:server
npm run dev

# 4. รันชุดทดสอบความปลอดภัย + FFmpeg + Stripe + Multi-Tenant Isolation
npm run test:backend
```

- **Cloud Postgres (Supabase / Neon):** รัน [db/migrations/0001_postgres_core.sql](../db/migrations/0001_postgres_core.sql) และ [db/migrations/0002_postgres_billing_jobs.sql](../db/migrations/0002_postgres_billing_jobs.sql) ซึ่งเปิด Row Level Security (`auth.uid()`) ครบทุกตารางที่มี `workspace_id`
- **Backup Policy:**
  - Cloud Postgres: เปิด Daily Point-in-Time Recovery (PITR) / Automated Backups บน Supabase หรือ Neon Dashboard ก่อนขึ้น production
  - Local SQLite: ใช้คำสั่ง `VACUUM INTO 'storage/backup-YYYYMMDD.db'` (ไม่คัดลอกไฟล์ `.db` ตรง ๆ ระหว่าง WAL active)

---

## 2. Official Integrations, Scopes, Verification Lead Time & Rate Limits

| Integration | Official API | Minimal Scopes Required | Provider Review / Verification Lead Time | Rate Limit Strategy |
| --- | --- | --- | --- | --- |
| **Google Sign-In** | Google OAuth 2.0 + OIDC | `openid email profile` | Instant in Testing mode (100 test users); ~1–2 weeks for unverified/verified brand review | Sliding window on `/api/auth/*` |
| **YouTube Shorts** | YouTube Data API v3 (`videos.insert`) | `youtube.upload`, `youtube.readonly` | **Google OAuth App Verification + YouTube API Audit (มักใช้เวลา 2–6 สัปดาห์)** — ควรยื่นล่วงหน้าก่อนเปิดตัวสาธารณะ | Default 10,000 quota units/day (`videos.insert` = 1,600 units) |
| **TikTok** | TikTok Content Posting API v2 | `user.info.basic`, `video.upload`, `video.publish` | **TikTok App Review (1–3 สัปดาห์)**; ก่อนผ่าน review โพสต์ได้เฉพาะ Sandbox / private self-only | Per-creator daily publish cap + exponential backoff |
| **Facebook & Instagram** | Meta Graph API v21 (`/video_reels`, IG Container) | `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` | **Meta App Review (1–4 สัปดาห์)** พร้อม Business Verification สำหรับ Live Mode | Meta App-level BUC hourly rate headers |
| **X (Twitter)** | X API v2 Media + Tweets | `tweet.read`, `tweet.write`, `users.read`, `offline.access` | Instant in Basic/Pro tier | Per-15-min window headers (`x-rate-limit-remaining`) |
| **Shopee & TikTok Shop** | Shopee Affiliate Open API (HMAC) / TikTok Shop Creator API | Affiliate product read & custom link scope | Partner onboarding approval (1–3 สัปดาห์) | Cache product catalog in `products` table |
| **Billing** | Stripe Checkout + Customer Portal + Webhooks | Standard server secret `sk_test_...` + `whsec_...` | Live activation review (~1–3 วัน) ก่อนสลับ `sk_live_` | Verified HMAC-SHA256 webhook + idempotency table |
| **Email** | Resend REST API (`/emails`) | Sending domain API key (`re_...`) | SPF/DKIM/DMARC DNS propagation (~15 นาที–24 ชม.) | Rate-limited auth/email endpoints (`429`) |
| **AI Copy & TTS** | User BYOK: Gemini REST, OpenAI, Anthropic, ElevenLabs | User-owned API keys encrypted with AES-256-GCM | None (user-provided keys) | Never share keys across workspaces; mask to `last4` |

---

## 3. Privacy & Sub-Processors Disclosure

รายการผู้ประมวลผลข้อมูลที่แสดงในหน้า Privacy Dialog ของแอป ([SettingsScreen.tsx](../src/screens/SettingsScreen.tsx)):
1. **Stripe** — รับผิดชอบ Checkout และ Billing Portal (ไม่มีการรับหรือเก็บเลขบัตรในเซิร์ฟเวอร์ ClipJung)
2. **Resend** — ส่งอีเมลยืนยันบัญชี, รีเซ็ตรหัสผ่าน, Magic Link และแจ้งเตือนการชำระเงิน
3. **Supabase / Neon Postgres** — ฐานข้อมูลหลักพร้อม Row Level Security
4. **Cloudflare R2** — จัดเก็บไฟล์วิดีโอที่เรนเดอร์แล้ว (เฉพาะเมื่อส่งขึ้นคิวคลาวด์)
5. **Vercel** — โฮสต์เว็บคอมพาเนียนและ OAuth Callbacks
6. **Official Platform / BYOK Providers** — Google/YouTube, TikTok, Meta, X, Shopee, Gemini, OpenAI, Anthropic, ElevenLabs ตามที่ผู้ใช้เชื่อมต่อเอง

---

## 4. Security Checklist (`replica-backend` Gate)

- [x] **Secrets only in env vars, `.env*` in `.gitignore`, nothing in client bundles** — ตรวจ `.gitignore` (ละเว้น `.env`, `.env.*`, `storage/`, `*.db*` ยกเว้น `.env.example`), ตรวจ `dist/assets/*.js` (`DIST_LEAK=0`), และคีย์ BYOK ฝั่งเซิร์ฟเวอร์เข้ารหัส AES-256-GCM แสดงเฉพาะ `last4`
- [x] **Input validated on the server (Zod) on every route** — ทุก route อ่าน JSON ผ่าน `readJsonBody(req, schema)` ด้วย `zod` และคืน `400 VALIDATION_ERROR` เมื่อข้อมูลผิดรูป
- [x] **Authorisation checked on every read and write, tested with a second user** — ใช้ฟังก์ชันกลาง `assertWorkspaceAccess(db, userId, workspaceId, required)` ทุก endpoint และทดสอบใน `server/tests/backend.test.ts` ว่า User B ได้ `403 FORBIDDEN` บนข้อมูล User A ทุกจุด (ทั้ง bootstrap, spaces, clips, keys, media stream)
- [x] **Rate limits on auth, sign up, and anything that sends email or SMS** — `SlidingWindowLimiter` บน `/api/auth/{signup,login,verify-email,forgot-password,reset-password,magic-link*}` คืน `429 RATE_LIMITED` พร้อม `Retry-After` (ทดสอบผ่านใน `backend.test.ts`)
- [x] **Webhooks verify signatures** — `verifyStripeSignature()` ตรวจ `Stripe-Signature` (`t=...,v1=...`) ด้วย HMAC-SHA256 + `timingSafeEqual` + 300s replay window และบันทึก `stripe_event_id` ป้องกัน event ซ้ำ
- [x] **Uploads: size and type limits, served from a separate domain or bucket** — `/api/footage/upload` บังคับขนาดสูงสุด (`MAX_UPLOAD_BYTES`), นามสกุล (`.mp4`/`.mov`/`.webm`), Magic Bytes (`ftyp` / EBML), containment ใน `storage/uploads/`, และ `/api/media/renders/:clipId` บังคับ auth + containment + HTTP `206` (บน production แยกเสิร์ฟผ่าน Cloudflare R2 presigned URLs)
- [x] **No user data in URLs or logs** — `safeLog()` ลบค่า `secret`/`token`/`password`/`key`/`email`/`cookie` เป็น `[REDACTED]` และ session อยู่ใน `HttpOnly` cookie เท่านั้น
- [x] **Dependencies audited (`npm audit`)** — รัน `npm audit` แล้ว: **`found 0 vulnerabilities`**
- [x] **Privacy policy lists every processor** — เพิ่มรายการผู้ประมวลผลครบทั้งใน Privacy Dialog บน UI (`SettingsScreen.tsx`) และหัวข้อที่ 3 ของเอกสารนี้
