# ระบบ AI Webgen 14 เว็บ, Affiliate Shop และ Social Autopost 5 แพลตฟอร์ม

> วิเคราะห์จาก `webgen.js`, `hfext.js`, `webkit/*-engine.js`, `shop.js`, `autopost.js`, `social.js`, `facebook.js` และ `webkit/*-page.js` ([ข้อมูล Platforms JSON](../data/platforms-and-providers.json))

## 1. Dual-Backend Automation & Extension Bridge (`webgen.js` + `hfext.js`)

Cutpang ใช้กลยุทธ์ 3 แบบตามระดับการป้องกันบอทของแต่ละเว็บปลายทาง:
1. **Embedded Electron Partition (`persist:<site>`):** เปิดหน้าต่างแยกเก็บ session/cookie สำหรับเว็บทั่วไป (`flow`, `gemini`, `youtube`, `tiktok`, `suno`, `vids`, `metaai`, `facebook`)
2. **External Chrome CDP (`chromeBackend`):** สั่งเปิด Google Chrome จริงด้วย `--remote-debugging-port` และเชื่อมต่อ WebSocket CDP สำหรับเว็บที่บล็อก Electron UA/WebGL (`chatgpt`, `instagram`, `x`, `shopee`, `hfweb`, `grok`)
3. **Loopback Extension Bridge (`hfext.js`):** เปิด HTTP Server บน `127.0.0.1:47321–47325` บังคับ header `x-pd-hfx: 1` และ CORS สำหรับ Chrome Extension `ibdklehljjccibbkfpekffiijfdceekf` (`/hfx/hello`, `/hfx/poll`, `/hfx/result`)

## 2. ตาราง 14 Web Portals และ API ทางการสำหรับ ClipJung

| ID | ชื่อแพลตฟอร์ม | บทบาท | โหมด Cutpang | ทางเลือก Clean-Room API ใน ClipJung |
| --- | --- | --- | --- | --- |
| `flow` | Google Flow | `ai_generation_web` | Electron/CDP | Google Vertex AI Imagen / Veo official REST API |
| `gemini` | Gemini | `ai_generation_web` | Electron/CDP | Google Gemini Developer API (@google/genai) |
| `chatgpt` | ChatGPT | `ai_generation_web` | Chrome/Ext | OpenAI Responses / Image API |
| `youtube` | YouTube | `social_publish` | Electron/CDP | YouTube Data API v3 (OAuth2 videos.insert) |
| `tiktok` | TikTok | `social_publish` | Electron/CDP | TikTok Content Posting API v2 + TikTok Shop Creator API |
| `instagram` | Instagram | `social_publish` | Chrome/Ext | Meta Instagram Graph API (Reels container publish) |
| `x` | X | `social_publish` | Chrome/Ext | X API v2 media upload + tweets create |
| `suno` | Suno | `ai_generation_web` | Electron/CDP | ElevenLabs Music / licensed BGM catalog |
| `shopee` | Shopee Affiliate | `affiliate_shop` | Chrome/Ext | Shopee Affiliate Open API (HMAC-signed GraphQL) |
| `vids` | Google Vids | `ai_generation_web` | Electron/CDP | Programmatic FFmpeg/Remotion composition + Gemini TTS |
| `metaai` | Meta AI | `ai_generation_web` | Electron/CDP | Open weights / Replicate / fal.ai Flux & Wan models |
| `hfweb` | Higgsfield (เว็บ) | `ai_generation_web` | Chrome/Ext | fal.ai / Runway / Kling / Seedance official APIs |
| `grok` | Grok | `ai_generation_web` | Chrome/Ext | xAI official API |
| `facebook` | Facebook | `social_auth` | Electron/CDP | Meta Graph API /video_reels & /{page-id}/videos |

## 3. AI Text Providers (`texts.js`) & TTS Providers (`voice.js`)

- **5 Text Providers:** `cc` (Claude CLI subprocess), `pd` (PD AI Gateway default `google/gemini-2.5-flash`), `gemini` (`generativelanguage.googleapis.com`), `openai` (`gpt-4o-mini`), `claude` (`api.anthropic.com` / `claude-haiku-5-5`).
- **2 Voice Providers:** `pdclone` (`app.pd-voiceclone.com/api/v1`) และ `elevenlabs` (`api.elevenlabs.io/v1` รุ่น `eleven_v3` พร้อม fallback voices 18 เสียง).
- **นโยบาย ClipJung:** รองรับ **User BYOK Official SDK** เท่านั้น ไม่ผูก endpoint กลางของ Cutpang

## 4. Affiliate Commerce Intake (`shop.js` + `shopee-engine.js`)

- **TikTok Shop:** ดึงรายการสินค้าจาก Streamer Desktop Showcase API (`showcase_product/list`), ราคา, คอมมิชชัน, สต็อก และรูปสินค้า เก็บลง SQLite `products`
- **Shopee Affiliate:** ใช้ Shopee Affiliate v3 (`/api/v3/offer/product/list`, GraphQL `productOfferLinks` และ `batchCustomLink`) เพื่อสร้างลิงก์ affiliate

## 5. Autopilot Scheduler & Multi-Platform Social Publishing

- **ค่าตั้งต้น Autopilot (`autopost.js`):** วางตารางล่วงหน้า `ahead = 3` วัน, วันละ `perDay = 4` คลิป, ช่วงเวลา `"10:00"` – `"22:00"`, โหมดตัด `footMode = "remix"`, ความยาว `12–20s`, `maxUses = 3`, เสียงพูด duck BGM ที่ `0.25`, เปิด `basket = true`
- **5 ช่องทางโพสต์ (`social.js`, `facebook.js`, `webkit/*-page.js`):**
  - **Facebook:** ผสม Meta Graph API (`/video_reels`, `/{page_id}/videos`) กับระบบ cooling window ป้องกัน rate limit
  - **TikTok / YouTube / Instagram / X:** ดอมสคริปต์อัปโหลด, ใส่แคปชันแยกแพลตฟอร์ม (`capFor()`), แนบตะกร้า TikTok Shop, สวิตช์ช่อง YouTube และตั้งเวลา 12 ชม.
- **ข้อกำหนด ClipJung:** ใช้ Official OAuth2 Content APIs (`YouTube Data API v3`, `Meta Graph API`, `TikTok Content Posting API v2`, `X API v2`) ร่วมกับ Inngest scheduled jobs และ idempotency keys ([ดู API Flows](../replica/architecture.md))
