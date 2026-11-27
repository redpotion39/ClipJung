---
name: clipjung-webgen-providers
description: Design ClipJung's clean-room AI media & copy generation layer replacing fragile web portal scrapers with official public APIs while supporting an optional user-operated Chrome CDP session helper.
---

# clipjung-webgen-providers

ออกแบบชั้นเชื่อมต่อบริการสร้างภาพ วิดีโอ เพลง และข้อความ AI ทั้ง 14 พอร์ทัลและ 5 Text Providers แบบ Clean-Room ([platforms-and-providers.json](../../data/platforms-and-providers.json))

## Strategy & Guardrails
- **Official API-First:** ให้ผู้ใช้ใช้ API key ของตนเอง (Google Gemini / Vertex Veo, OpenAI, Anthropic, ElevenLabs, fal.ai) แทน `pd-auto-ai-gateway` หรือการดึง DOM ผ่าน ReCAPTCHA
- **User-Operated Browser Companion (Optional):** หากเชื่อมต่อพอร์ทัลเว็บที่ไม่มี API (ผ่าน CDP หรือ `hfext` localhost bridge) ให้เปิดเบราว์เซอร์ให้**ผู้ใช้ล็อกอินและผ่าน anti-bot/CAPTCHA เอง 100%** ห้ามเขียนโค้ด bypass CAPTCHA, token theft หรือ spoofing
- **Strict Clean-Room Prompts:** ใช้ [clean-room-prompt-specs.md](../../docs/clean-room-prompt-specs.md) สำหรับโครง JSON ของ Script / Headline / FOMO / Caption / Tags

## Verification Checklist
- [ ] ไม่มี private worker URL ของ Cutpang หรือสคริปต์ bypass CAPTCHA ในโค้ด ClipJung
- [ ] คีย์ผู้ใช้ทั้งหมดเก็บเข้ารหัสใน OS `safeStorage` (desktop) / KMS (cloud) เท่านั้น
