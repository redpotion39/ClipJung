import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function seedDemoDataset(db: DatabaseSync): { userId: string; workspaceId: string; email: string } {
  const now = "2026-11-27T10:00:00.000Z";
  const email = "creator@clipjung.test";
  const existingUser = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
  const userId = existingUser?.id ?? "usr-demo-01";

  if (!existingUser) {
    db.prepare(
      "INSERT INTO users (id, email, password_hash, name, email_verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(userId, email, hashPasswordSync("ClipJungDemo!2026"), "ClipJung Demo Creator", now, now, now);
  }

  const existingWs = db.prepare("SELECT id FROM workspaces WHERE owner_id = ? LIMIT 1").get(userId) as
    | { id: string }
    | undefined;
  const workspaceId = existingWs?.id ?? "ws-demo-01";

  if (!existingWs) {
    db.prepare(
      "INSERT INTO workspaces (id, owner_id, name, plan, subscription_status, timezone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(workspaceId, userId, "ClipJung Creator Lab", "free", "inactive", "Asia/Bangkok", now, now);

    db.prepare("INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, created_at) VALUES (?, ?, ?, ?)").run(
      workspaceId,
      userId,
      "owner",
      now,
    );
  }

  const spaceCount = (
    db.prepare("SELECT COUNT(*) AS cnt FROM spaces WHERE workspace_id = ?").get(workspaceId) as { cnt: number }
  ).cnt;
  if (spaceCount > 0) {
    return { userId, workspaceId, email };
  }

  const insertSpace = db.prepare(`
    INSERT INTO spaces (
      id, workspace_id, name, group_name, platforms_json, niche, template, goal_target,
      start_followers, current_followers, clips_per_day, post_times_json, window_from, window_to,
      ahead_days, status, require_approval, autopilot_enabled, voice_provider, voice_id,
      image_provider, connected_platforms_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSpace.run(
    "sp-home-01",
    workspaceId,
    "มุมบ้านน่าอยู่",
    "Home & Living",
    JSON.stringify(["tiktok", "youtube", "facebook"]),
    "การจัดระเบียบและของใช้ในบ้าน",
    "home",
    50000,
    18400,
    29450,
    3,
    JSON.stringify(["11:00", "17:30", "20:30"]),
    "10:00",
    "22:00",
    3,
    "active",
    1,
    1,
    "elevenlabs",
    "th-narration-clean",
    "gemini",
    JSON.stringify({
      tiktok: { connected: true, handle: "@baan.tidy" },
      youtube: { connected: true, handle: "MoomBaan Shorts" },
      facebook: { connected: true, handle: "มุมบ้านน่าอยู่ Official" },
      instagram: { connected: false, handle: "" },
      x: { connected: false, handle: "" },
    }),
    now,
    now,
  );

  insertSpace.run(
    "sp-gadget-02",
    workspaceId,
    "Tech Desk Daily",
    "IT & Gear",
    JSON.stringify(["youtube", "tiktok", "x"]),
    "อุปกรณ์โต๊ะทำงานและสมาร์ตเกียร์",
    "gadget",
    30000,
    9200,
    14820,
    2,
    JSON.stringify(["12:30", "19:00"]),
    "10:00",
    "22:00",
    3,
    "active",
    1,
    0,
    "elevenlabs",
    "th-studio-crisp",
    "gemini",
    JSON.stringify({
      tiktok: { connected: true, handle: "@techdesk.daily" },
      youtube: { connected: true, handle: "TechDesk TH" },
      facebook: { connected: false, handle: "" },
      instagram: { connected: false, handle: "" },
      x: { connected: true, handle: "@techdesk_th" },
    }),
    now,
    now,
  );

  const insertFootage = db.prepare(`
    INSERT INTO footage (id, workspace_id, space_id, name, source_path, folder, duration_sec, width, height, file_size_bytes, uses, max_uses, status, transcript_preview, added_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertFootage.run(
    "ft-01",
    workspaceId,
    "sp-home-01",
    "desk_cable_before_after.mp4",
    "D:\\Footage\\Home\\desk_cable_before_after.mp4",
    "desk-setup",
    18.4,
    1080,
    1920,
    4_200_000,
    1,
    3,
    "ready",
    "มุมใต้โต๊ะก่อนเก็บสายเทียบหลังใส่ราง",
    now,
  );
  insertFootage.run(
    "ft-02",
    workspaceId,
    "sp-home-01",
    "vacuum_corner_demo.mp4",
    "D:\\Footage\\Home\\vacuum_corner_demo.mp4",
    "cleaning",
    14.2,
    1080,
    1920,
    3_150_000,
    0,
    3,
    "new",
    "ดูดฝุ่นร่องหน้าต่างและโซฟา",
    now,
  );

  const insertProduct = db.prepare(`
    INSERT INTO products (id, workspace_id, space_id, external_id, source_platform, title, shop_name, category, basket_label, price_cents, original_price_cents, currency, commission_bps, commission_cents, stock_count, sold_count, selling_angle, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertProduct.run(
    "pr-tray-01",
    workspaceId,
    "sp-home-01",
    "SKU-TH-88412",
    "tiktok_shop",
    "รางเก็บสายไฟใต้โต๊ะแบบหนีบไม่ต้องเจาะ",
    "TidyDesk Official",
    "home",
    "รางเก็บสายไฟ",
    18900,
    35000,
    "THB",
    1200,
    2268,
    412,
    1980,
    "ติดตั้งเสร็จใน 1 นาที ไม่ทิ้งรอยบนโต๊ะ",
    now,
  );

  const insertClip = db.prepare(`
    INSERT INTO clips (id, workspace_id, space_id, product_id, title, headline, fomo_text, subtitle_preview, style_preset, edit_mode, stage, progress, duration_sec, caption, platforms_json, scheduled_at, posted_at, post_url, views_count, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertClip.run(
    "cl-101",
    workspaceId,
    "sp-home-01",
    "pr-tray-01",
    "เก็บสายไฟใต้โต๊ะให้โล่งใน 15 วิ",
    "จัดการสายไฟรกให้จบใน **1 นาที**",
    "เช็กราคาล่าสุดที่ปุ่มตะกร้า",
    "หนีบเข้าขอบโต๊ะได้ทันทีไม่ต้องเจาะ",
    "home",
    "remix",
    "posted",
    100,
    16,
    "โต๊ะทำงานโล่งขึ้นทันตา แค่ติดตั้งรางหนีบใต้โต๊ะครับ",
    JSON.stringify(["tiktok", "youtube"]),
    "2026-11-27T10:30:00.000Z",
    "2026-11-27T10:31:10.000Z",
    "https://example.com/clip/101",
    24800,
    now,
    now,
  );
  insertClip.run(
    "cl-102",
    workspaceId,
    "sp-home-01",
    "pr-tray-01",
    "รีวิวหัวดูดฝุ่นร่องคีย์บอร์ดและโซฟา",
    "ฝุ่นตามซอกหลุดเกลี้ยง **ไม่เปลืองแรง**",
    "ดูตัวเลือกหัวเปลี่ยนด้านล่าง",
    "แรงดูดคงที่ น้ำหนักเบาพกไปใช้ในรถได้",
    "home",
    "talk",
    "review",
    100,
    15,
    "ทดสอบดูดฝุ่นตามร่องคีย์บอร์ดและเบาะรถแบบคลิปสั้นครับ",
    JSON.stringify(["tiktok", "facebook"]),
    null,
    null,
    null,
    0,
    now,
    now,
  );
  insertClip.run(
    "cl-103",
    workspaceId,
    "sp-home-01",
    "pr-tray-01",
    "เปรียบเทียบมุมโต๊ะก่อน-หลังจัดสายไฟ",
    "ก่อน-หลังจัดสายไฟ **ต่างกันชัด**",
    "คลิกดูสเปกขนาดรางในตะกร้า",
    "รองรับปลั๊กพ่วงขนาดมาตรฐานได้พอดี",
    "sale",
    "merge",
    "scheduled",
    100,
    14,
    "ปรับมุมโต๊ะทำงานใหม่ในงบหลักร้อย",
    JSON.stringify(["tiktok", "youtube", "facebook"]),
    "2026-11-28T10:30:00.000Z",
    null,
    null,
    0,
    now,
    now,
  );

  const insertTpl = db.prepare(
    "INSERT INTO studio_templates (id, workspace_id, name, style_preset, look, subtitle_font, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  insertTpl.run("tp-01", workspaceId, "โทนบ้านคลีน พาดหัวเหลือง", "home", "classic", "Kanit ExtraBold", "2026-11-25");
  insertTpl.run("tp-02", workspaceId, "สเปกเทคฟอนต์คม", "gadget", "sub", "Chakra Petch", "2026-11-26");

  const snaps = [
    ["22 พ.ย.", 18400, 26800, 3],
    ["23 พ.ย.", 22100, 27150, 3],
    ["24 พ.ย.", 19600, 27420, 2],
    ["25 พ.ย.", 31500, 28010, 4],
    ["26 พ.ย.", 28900, 28640, 3],
    ["27 พ.ย.", 36200, 29450, 3],
  ] as const;
  const insertSnap = db.prepare(
    "INSERT INTO stats_snapshots (id, workspace_id, space_id, day_label, views, followers, clips_posted, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  snaps.forEach(([label, views, followers, clipsPosted], idx) => {
    insertSnap.run(`sn-${idx + 1}`, workspaceId, "sp-home-01", label, views, followers, clipsPosted, now);
  });

  db.prepare(
    "INSERT INTO events (id, workspace_id, space_id, kind, summary, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(
    "ev-01",
    workspaceId,
    "sp-home-01",
    "posted",
    "เผยแพร่คลิป 'เก็บสายไฟใต้โต๊ะให้โล่งใน 15 วิ' สำเร็จ",
    "TikTok + YouTube Shorts (idempotency ok)",
    now,
  );

  db.prepare(
    "INSERT INTO agent_chat (id, workspace_id, role, body, confirmation_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    "ag-01",
    workspaceId,
    "assistant",
    "พร้อมช่วยตรวจสอบฟุตเทจ คิวเผยแพร่ และสั่งเรนเดอร์ผ่าน Local MCP 14 เครื่องมือครับ",
    null,
    now,
  );

  db.prepare("INSERT OR IGNORE INTO kv (workspace_id, key, value_json, updated_at) VALUES (?, ?, ?, ?)").run(
    workspaceId,
    "settings",
    JSON.stringify({
      llmProvider: "claude_cli",
      ttsProvider: "elevenlabs",
      ttsVoiceName: "Thai Neutral Narration (BYOK)",
      parallelWorkers: 2,
      mascotEnabled: false,
      claudeCliDetected: true,
      claudeQuota5h: 34,
      claudeQuota7d: 58,
    }),
    now,
  );

  return { userId, workspaceId, email };
}
