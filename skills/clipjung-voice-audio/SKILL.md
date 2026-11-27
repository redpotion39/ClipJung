---
name: clipjung-voice-audio
description: Build ClipJung's audio DSP and TTS pipeline covering BPM beat detection (70-180 BPM), sidechain ducking, -14 LUFS loudnorm, BYOK TTS clients, royalty-free BGM/SFX banks, and LAN phone QR intake.
---

# clipjung-voice-audio

จัดการระบบเสียงและนำเข้าคลิปจากมือถือแบบครบวงจร (`media.js`, `voice.js`, `phonein.js`) ด้วยไฟล์เสียงและ TTS ที่ถูกหลัก clean-room

## Pipeline & Specs
- **Beat & Audio Mixing (`media.js`):** Decode PCM `f32le`, คำนวณ spectral flux + autocorrelation ช่วง `70–180 BPM` (normalize `85–160 BPM`), ผสมเสียงพูด (`adelay=300|300`) + `sidechaincompress` ducking (ที่ `0.25`) + `-af loudnorm=I=-14:TP=-1.5:LRA=11`
- **BYOK TTS (`voice.js`):** ใช้ ElevenLabs Official API (`eleven_v3` + 18 voice slots) หรือ Azure/Open TTS ผ่านคีย์ของผู้ใช้เอง ไม่ฮาร์ดโค้ดบริการส่วนตัวของ Cutpang
- **Clean-Room Audio Assets:** เติม `9` BGM slots + `27` SFX slots แบบ CC0/Procedural ตาม [media-assets-spec.json](../../data/media-assets-spec.json) และคู่เสียง `sfxByStyle`/`transByStyle`
- **LAN Phone-In (`phonein.js`):** เปิด HTTP upload ช่วงพอร์ต `8791–8795` พร้อม token 24-hex และ QR Data URL (จำกัด MIME + ขนาดไฟล์)

## Verification Checklist
- [ ] Track เสียงผ่าน `T9` ได้ค่า target loudness ~`-14 LUFS`, TP `<= -1.5 dBTP` และตรงจังหวะ BPM
- [ ] LAN Upload + QR PNG ตรวจ SHA-256 ไฟล์ตรง 100% (`T11`)
