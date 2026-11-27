# Pipeline ตัดต่อวิดีโอ, Overlay PNG, ซับไทย ASS, เสียง และ AI QC

> วิเคราะห์จาก `editor.js`, `media.js`, `aiedit.js`, `fx.js`, `subs.js`, `voice.js`, `footage.js`, `phonein.js` ([Studio Presets JSON](../data/studio-styles-presets.json) | [Media Spec](../data/media-assets-spec.json))

## 1. ภาพรวม Pipeline สร้างคลิปแนวตั้ง `1080x1920` (30 fps)

```mermaid
flowchart TD
  IN["Raw Footage (Local / Drive / Phone-In QR 8791-8795)"] --> MODE{"เลือกโหมดตัดต่อ"}
  MODE -->|raw| R["ใช้คลิปเดี่ยว + ตัดหัวท้าย"]
  MODE -->|remix| MX["สุ่มตัดสลับหลายช็อต + beat sync"]
  MODE -->|merge| MG["ต่อหลายคลิปต่อเนื่อง + xfade"]
  MODE -->|talk| TK["วิเคราะห์ speechRanges ตัดช่วงเงียบ"]
  R & MX & MG & TK --> AIQ["aiedit.js: Contact Sheet 6x240px -> AI Shot Plan"]
  AIQ --> LOOK["accLook() FNV-1a Anti-Duplicate Look + FX"]
  LOOK --> OVL["Offscreen BrowserWindow Transparent PNG Overlay (Head/FOMO/Price/Marquee)"]
  LOOK --> SUB["subs.js: Intl.Segmenter('th') -> UTF-8 BOM ASS (14 TTFs, 6 Styles)"]
  LOOK --> AUD["media.js + voice.js: TTS (pdclone/eleven_v3) + BGM Beat Ducking + loudnorm (-14 LUFS)"]
  OVL & SUB & AUD --> MUX["FFmpeg 6.1.1 libx264 + aac Render"]
  MUX --> QC["aiedit.js Post-QC Contact Sheet (12x270px) -> review / scheduled"]
```

## 2. Anti-Duplicate ต่อบัญชี (`accLook()`) & Offscreen Overlay Capture

- **Per-Account Deterministic Variance (`accLook()`):** ใช้แฮช `FNV-1a` จาก Account ID เพื่อสุ่มค่าปรับภาพเล็กน้อยอย่างสม่ำเสมอต่อบัญชี (`zoom`, `fx/fy` shift, `speed` ~0.97–1.03, `eq`, `hue`, `noise`) ป้องกันแพลตฟอร์มมองว่าเป็นคลิปซ้ำ 100%
- **HTML-to-PNG Overlay:** เปิดหน้าต่าง `BrowserWindow({ offscreen: true, transparent: true, sandbox: true, contextIsolation: true })` เพื่อเรนเดอร์ HTML/CSS ฟอนต์ WOFF2, ราคาขีดฆ่า, บับเบิล, อีโมจิ 3D และจับภาพออกมาเป็น PNG โปร่งใส (`ov-base.png`, `ov-fomo.png`, `fx-e*.png`, `fx-p*.png`, `fx-m*.png`) แล้วซ้อนด้วย FFmpeg `overlay` filter (ทดสอบจริงใน `T7`)

## 3. ซับไทย ASS และบั๊กจริงที่พบใน Live Testing (`T5` & `T6`)

1. **ปัญหา `libass` บน Windows (`T6`):** การระบุ `Fontname` ว่า `"Kanit"` ทำให้ `libass` หาไม่เจอและ fallback ไป `ArialMT` / `LeelawadeeUI` ทั้งที่มี `kanit.ttf` อยู่ใน `fontsdir` -> เมื่อแก้เป็น internal TTF family name **`"Kanit ExtraBold"`** ตรงตาม `subs.js` (`FONTDEF`) จึงโหลด `Kanit-ExtraBold` สำเร็จ 100% ([ผลเทสต์ T6_exact](../data/live-test-results.json)).
2. **ปัญหา `-inf dB` Digital Silence ใน `speechRanges` (`T5`):** โค้ดอ้างอิงกรอง `dbArr.filter(v => v > -90)` ก่อนคำนวณ `p10`/`p95` หากคลิปมีช่วงเงียบสนิทระดับดิจิทัล `-inf dB` จะถูกตัดทิ้งก่อนคำนวณ threshold -> ใน ClipJung ต้อง **clamp `-inf` เป็น `-90 dB`** หรือใช้ `silencedetect` ของ FFmpeg สำรองเสมอ.
3. **การตัดคำภาษาไทย:** ใช้ `Intl.Segmenter('th', { granularity: 'word' })` เพื่อห่อบรรทัดและสร้างคาราโอเกะ `\k` tag ไม่ให้ฉีกคำไทยกลางพยางค์

## 4. ระบบเสียง Beat Sync, Ducking และ Loudnorm

- **`media.js`:** คำนวณ spectral flux + autocorrelation ช่วง `70–180 BPM` (normalize ลง `85–160 BPM`), สร้าง BGM + Voice (`adelay=300|300`) + `sidechaincompress` audio ducking (ทดสอบจริง `120 -> 117 BPM` ใน `T9`) แล้ว normalize ด้วย `-af loudnorm=I=-14:TP=-1.5:LRA=11` (วัดจริง `-13.8 LUFS`, `-9.9 dBTP`).
- **LAN Phone-In (`phonein.js`):** เปิด HTTP upload server ช่วงพอร์ต `8791–8795` สร้าง token 24-hex (`/u/<token>`, `/up/<token>` รองรับไฟล์ใหญ่) และ QR Code Data URL (`qrcode`) ให้มือถือใน Wi-Fi เดียวกันส่งคลิปเข้าเครื่องทันที (ทดสอบ SHA-256 ตรง 100% ใน `T11`).
