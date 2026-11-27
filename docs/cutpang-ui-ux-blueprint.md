# พิมพ์เขียว UI/UX Studio, Presets 11 แบบ, 32 ฟอนต์ และ Mascot State Machine

> วิเคราะห์จากไฟล์ `ui/` ทั้ง 21 ไฟล์ (`index.html`, `app.js`, `studio.js`, `presets.js`, `overlay.js`, `fxdata.js`, `deco.js`, `marquee.js`, `mascot.js`, `agentchat.js`, `queue.js`, `library.js`, `cut.js`, `tpl.js`, `revise.js`, `claude.js`, `ask.js`, `tour.js`, `whatsnew.js`) ([สเปก Tokens JSON](../data/studio-styles-presets.json))

## 1. โครงสร้างหน้าจอหลัก (9 Views + Agent Drawer)

ใน `ui/index.html` แบ่งเป็น 9 มุมมองหลักควบคุมด้วย router ใน `ui/app.js`:
1. `v-dash` (Dashboard KPIs, ยอดผู้ติดตาม, กราฟ 7 วัน, Events ล่าสุด)
2. `v-accounts` (รายการ Spaces / ช่องทั้งหมด, กรองกลุ่ม/แท็ก, สถานะ active/paused)
3. `v-acc` (รายละเอียดช่อง, ตาราง Autopilot, เชื่อมแพลตฟอร์ม, สินค้า affiliate)
4. `v-studio` (Vertical `1080x1920` Canvas Preview + Inspector ปรับ Head/Product/Price/FOMO/Color/FX)
5. `v-clips` (คลังฟุตเทจ, Marquee ลากคลุมเลือกหลายไฟล์, QR Phone-In, ตัวนับจำนวนครั้งที่ใช้)
6. `v-made` (คลิปที่เรนเดอร์แล้ว แยกตาม stage, ปุ่ม Approve / Revise / Drop)
7. `v-queue` (ปฏิทิน & คิวรอโพสต์ 5 แพลตฟอร์ม, Post Now / Retry / Cancel)
8. `v-texts` (คลังข้อความสำเร็จรูป 10 หมวด และตั้งค่า AI Copywriter)
9. `v-settings` (ตั้งค่า Claude CLI Quota 5h/7d, TTS Keys, Google Drive, Auto-Updater, Mascot)

## 2. ตาราง 11 Style Presets & คู่เสียง SFX/Transitions

| ID | Preset | Font / Head Y | SFX แนะนำ | Transitions แนะนำ |
| --- | --- | --- | --- | --- |
| `beauty` | 💄 ความงาม | `K` (`y=11%`) | `sparkle2, chime, shimmer` | `whoosh-soft, swish` |
| `home` | 🏠 ของใช้ในบ้าน | `K` (`y=12%`) | `pop1, snap, ding-up` | `swish, click2` |
| `gadget` | 🎧 IT / แกดเจ็ต | `C` (`y=11%`) | `click1, glitch, whoosh` | `whoosh, click1, whip` |
| `noface` | 📦 ไม่ออกกล้อง | `PR` (`y=44%`) | `whoosh-soft, pop2, chime` | `whoosh-soft, swish` |
| `talk` | 🗣️ พูดหน้ากล้อง | `-` (`y=9%`) | `pop1, ding-up, boing` | `swish, click2` |
| `influ` | None อินฟลูรีวิว / วล็อก | `PR` (`y=8%`) | `pop1, sparkle2, ding-up` | `swish, whoosh-soft` |
| `food` | 🍜 อาหาร / ขนม | `M` (`y=-%`) | `bubble, pop1, ding-up` | `swish, whoosh-soft` |
| `pet` | 🐾 สัตว์เลี้ยง | `B` (`y=-%`) | `boing, bubble, sparkle2` | `swish, whoosh-soft` |
| `fashion` | 👗 แฟชั่น | `PR` (`y=10%`) | `camera, whip, shimmer` | `whip, camera, swish` |
| `edu` | 📚 สาระ / ความรู้ | `S` (`y=14%`) | `ding-up, click2, whoosh-soft` | `whoosh-soft, click2` |
| `sale` | 🔥 ลดราคาแรง | `-` (`y=10%`) | `cash, ding-up, whip` | `whip, whoosh` |

## 3. Design Tokens ครบชุดใน Studio

- **11 Visual Looks (`OVL.LOOKS`):** `classic` (แถบคำเด่น), `sub` (หัวใหญ่ + บรรทัดรอง), `two` (สองบรรทัด เน้นล่าง), `box` (กล่องสี), `tape` (แถบดำโปร่ง), `bubble` (บับเบิลขาว), `sticker` (สติกเกอร์), `glow` (นีออนเรือง), `gold` (ทองหรู), `plain` (ข้อความธรรมดา (แบบ TikTok)), `news` (ป้ายข่าวด่วน)
- **32 UI Thai WebFont Families (`OVL.FONTS`, 74 ไฟล์ WOFF2):** ครอบคลุม Kanit, Prompt, Mitr, Chakra Petch, Bai Jamjuree, Sarabun, IBM Plex Thai, Anuphan, Athiti และตระกูลลายมือ/โมเดิร์นทั้งหมด (โหลดแบบ SIL Open Font License ฝั่ง ClipJung ตาม [media-assets-spec.json](../data/media-assets-spec.json))
- **14 Subtitle TTF Fonts + 6 ASS Styles (`subs.js`):** `yellow`, `white`, `redbox`, `blackbox`, `pink`, `gold` พร้อม 4 animations (`none`, `fade`, `slide`, `pop`)
- **6 Composite Effects (`FX_LIST`):** `shake` (สั่น), `flash` (แฟลชขาว), `zoom` (ซูมเร็ว), `capsule` (ซับแคปซูล), `price` (ราคาขีดฆ่า), `marquee` (ป้ายวิ่ง)
- **12 Emoji/Sticker Categories:** `face`, `heart`, `hype`, `money`, `beauty`, `car`, `food`, `hand`, `warn`, `num`, `animal`, `sticker`
- **14 Color Grading Sliders + 17 Presets:** `bright` (-40..40), `contrast` (-40..40), `sat` (-100..80), `warm` (-50..50), `tint` (-50..50), `hue` (-40..40), `hi` (-50..50), `sh` (-50..50), `gamma` (-50..50), `fade` (0..60), `vig` (0..80), `grain` (0..60), `sharp` (0..100), `smooth` (0..100) พร้อมพรีเซตยอดนิยม 17 แบบ (เช่น หน้าเนียน, สดใส, อบอุ่น, ฟิล์ม, อาหารน่ากิน, มู้ดดี้, หนัง)
- **UX Components เฉพาะตัว:**
  - `ui/marquee.js`: ลากเมาส์ตีกรอบเลือกหลายการ์ดใน `.libgrid`, `.wz-grid`, `.cutgrid`
  - `ui/deco.js`: Drawer บันทึกค่าอีโมจิ/FX/สปีดลง `cpDeco`
  - `ui/mascot.js`: ตัวละครช่วยลอยมุมจอ 6 สถานะ (`wave`, `walk1`, `walk2`, `work`, `yay`, `sad`) พร้อม speech bubble คลิกนำทาง

## 4. Clean-Room UI Assets Note

ห้ามคัดลอกไฟล์ PNG/JPG/WOFF2/TTF/MP3 จาก `Cutpang` โดยตรง ให้สร้าง Mascot SVG/PNG ใหม่สำหรับ **ClipJung** และโหลดฟอนต์ SIL OFL จาก Google Fonts / Fontsource ทางการตาม [media-assets-spec.json](../data/media-assets-spec.json)
