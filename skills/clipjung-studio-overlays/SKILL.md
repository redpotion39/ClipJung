---
name: clipjung-studio-overlays
description: Implement ClipJung's Vertical Studio UI, 11 style presets, 11 visual looks, 32 UI fonts, 14 ASS Thai fonts with Windows libass exact family fix, 14 grading sliders, 6 FX, marquee, and mascot.
---

# clipjung-studio-overlays

พัฒนา Studio Preview + Offscreen BrowserWindow PNG Overlay + UTF-8 BOM ASS Subtitle Engine (`subs.js`, `ui/studio.js`, `ui/presets.js`, `ui/overlay.js`, `ui/fxdata.js`)

## Implementation Specs
- **Design Tokens:** โหลดทั้งหมดจาก [studio-styles-presets.json](../../data/studio-styles-presets.json) (`11` presets, `11` looks, `32` WOFF2 font families, `14` grading sliders + `17` FX presets, `12` EMO_CATS, `6` composite FX)
- **Offscreen PNG Capture:** เรนเดอร์ HTML Overlay (Head, Product Card, Strikethrough Price, FOMO Pill, Marquee) ผ่าน `BrowserWindow({ offscreen: true, transparent: true, sandbox: true })`
- **Thai ASS & Windows `libass` Fix (`T6`):**
  - แบ่งคำด้วย `Intl.Segmenter('th', { granularity: 'word' })` ไม่ฉีกพยางค์ไทย
  - เขียนไฟล์ ASS พร้อม **UTF-8 BOM (`\uFEFF`)** และระบุ **Internal TTF Family Name** (เช่น `'Kanit ExtraBold'`) จาก [media-assets-spec.json](../../data/media-assets-spec.json) เพื่อป้องกัน fallback ไป `ArialMT` / `LeelawadeeUI`
- **References:** [cutpang-ui-ux-blueprint.md](../../docs/cutpang-ui-ux-blueprint.md)

## Verification Checklist
- [ ] `libass` log ยืนยัน `fontselect -> Kanit-ExtraBold` (`T6_exact`)
- [ ] PNG Overlay + Marquee + MP4 composite สำเร็จแบบ alpha transparency (`T7`)
