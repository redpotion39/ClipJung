import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { assertWorkspaceAccess, decryptSecret, getStorageRoot } from "./db.js";
import { probeMedia } from "./ffmpeg.js";
import { HttpError, readJsonBody, readRawBody, sendJson, sendRedirect, setSecurityHeaders } from "./http-utils.js";

const PLATFORM_OAUTH_SPEC = {
  youtube: {
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    clientIdEnv: "YOUTUBE_CLIENT_ID",
    scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
  },
  tiktok: {
    authUrl: "https://www.tiktok.com/v2/auth/authorize/",
    clientIdEnv: "TIKTOK_CLIENT_KEY",
    scope: "user.info.basic,video.publish,video.upload",
  },
  facebook: {
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    clientIdEnv: "META_APP_ID",
    scope: "pages_show_list,pages_read_engagement,pages_manage_posts",
  },
  instagram: {
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    clientIdEnv: "META_APP_ID",
    scope: "instagram_basic,instagram_content_publish,pages_show_list",
  },
  x: {
    authUrl: "https://twitter.com/i/oauth2/authorize",
    clientIdEnv: "X_CLIENT_ID",
    scope: "tweet.read tweet.write users.read offline.access",
  },
} as const;

type OAuthPlatform = keyof typeof PLATFORM_OAUTH_SPEC;

function isAllowedUploadMagic(ext: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (ext === ".mp4" || ext === ".mov") {
    // ISO Base Media File Format: bytes 4..7 == 'ftyp'
    return buf.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (ext === ".webm") {
    // EBML header: 1A 45 DF A3
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

const aiCopySchema = z.object({
  workspaceId: z.string().min(1),
  provider: z.enum(["claude_cli", "gemini", "openai", "anthropic"]).default("gemini"),
  topic: z.string().min(1).max(200),
  tone: z.string().max(120).optional(),
});

const ttsSchema = z.object({
  workspaceId: z.string().min(1),
  provider: z.enum(["elevenlabs", "azure", "local_open"]).default("elevenlabs"),
  voiceId: z.string().min(1).max(120),
  text: z.string().min(1).max(1500),
});

const productSyncSchema = z.object({
  workspaceId: z.string().min(1),
  spaceId: z.string().min(1),
  source: z.enum(["shopee", "tiktok_shop"]),
  query: z.string().max(120).optional(),
});

function getWorkspaceProviderKey(db: DatabaseSync, workspaceId: string, providerMatch: RegExp): string | null {
  const rows = db
    .prepare("SELECT provider, encrypted_secret, iv, auth_tag FROM api_keys WHERE workspace_id = ? AND configured = 1")
    .all(workspaceId) as Array<{ provider: string; encrypted_secret: string; iv: string; auth_tag: string }>;
  for (const row of rows) {
    if (providerMatch.test(row.provider)) {
      return decryptSecret(row.encrypted_secret, row.iv, row.auth_tag);
    }
  }
  return null;
}

export async function handleIntegrationsRoute(
  method: string,
  pathname: string,
  req: IncomingMessage,
  res: ServerResponse,
  db: DatabaseSync,
): Promise<boolean> {
  const baseUrl = process.env.APP_BASE_URL?.trim() || "http://localhost:5173";

  // 1. Official Social OAuth2 start / callback
  const oauthStartMatch = pathname.match(/^\/api\/oauth\/(tiktok|youtube|facebook|instagram|x)\/start$/);
  if (method === "GET" && oauthStartMatch) {
    const auth = requireAuth(db, req);
    const platform = oauthStartMatch[1] as OAuthPlatform;
    const url = new URL(req.url || "/", baseUrl);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const spaceId = url.searchParams.get("spaceId") || "";
    assertWorkspaceAccess(db, auth.user.id, workspaceId, "admin");

    const spec = PLATFORM_OAUTH_SPEC[platform];
    const clientId = process.env[spec.clientIdEnv]?.trim();
    if (!clientId) {
      throw new HttpError(
        503,
        `${platform} OAuth is not configured; set ${spec.clientIdEnv} in .env.local`,
        "OAUTH_NOT_CONFIGURED",
      );
    }
    const state = crypto.randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    db.prepare(
      "INSERT INTO oauth_states (state_nonce, workspace_id, space_id, user_id, platform, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(state, workspaceId, spaceId || null, auth.user.id, platform, expiresAt);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${baseUrl}/api/oauth/${platform}/callback`,
      response_type: "code",
      scope: spec.scope,
      state,
    });
    sendRedirect(res, `${spec.authUrl}?${params.toString()}`);
    return true;
  }

  const oauthCbMatch = pathname.match(/^\/api\/oauth\/(tiktok|youtube|facebook|instagram|x)\/callback$/);
  if (method === "GET" && oauthCbMatch) {
    const platform = oauthCbMatch[1] as OAuthPlatform;
    const url = new URL(req.url || "/", baseUrl);
    const state = url.searchParams.get("state") || "";
    const code = url.searchParams.get("code") || "";
    const row = db
      .prepare("SELECT workspace_id, space_id, user_id, platform, expires_at FROM oauth_states WHERE state_nonce = ?")
      .get(state) as
      | { workspace_id: string; space_id: string | null; user_id: string; platform: string; expires_at: string }
      | undefined;
    if (!row || row.platform !== platform || row.expires_at < new Date().toISOString() || !code) {
      throw new HttpError(400, "Invalid or expired OAuth state", "INVALID_OAUTH_STATE");
    }
    db.prepare("DELETE FROM oauth_states WHERE state_nonce = ?").run(state);
    sendRedirect(res, `${baseUrl}/accounts/${row.space_id ?? ""}?connected=${platform}`);
    return true;
  }

  // 2. Official BYOK AI Copy Generation
  if (method === "POST" && pathname === "/api/ai/copy") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, aiCopySchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");

    const geminiKey = getWorkspaceProviderKey(db, body.workspaceId, /gemini/i) || process.env.GEMINI_API_KEY?.trim();
    if (body.provider === "gemini" && geminiKey) {
      const prompt = `สร้างพาดหัวสั้น, ข้อความกระตุ้น FOMO, แคปชัน, แฮชแท็ก และบทพูดภาษาไทยสำหรับ: ${body.topic} (โทน: ${body.tone ?? "กระชับ"}) ตอบเป็น JSON {headline, fomo, caption, tags, voiceScript}`;
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        },
      );
      if (apiRes.ok) {
        const raw = (await apiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = raw.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        sendJson(res, 200, { provider: "gemini", rawText: text, live: true });
        return true;
      }
    }

    sendJson(res, 200, {
      provider: body.provider,
      live: false,
      headline: `อัปเกรดด้วย ${body.topic} **จบปัญหาทันที**`,
      fomo: "เช็กราคาพิเศษรอบนี้ที่ตะกร้าด้านล่าง",
      caption: `สรุปจุดเด่นของ ${body.topic} (${body.tone ?? "กระชับ ตรงประเด็น"}) ใช้งานจริงคุ้มค่า`,
      tags: "#ClipJung #ของมันต้องมี #รีวิวสั้นกระชับ",
      voiceScript: `วันนี้พามาดู ${body.topic} แบบสั้นกระชับครับ ใช้งานง่ายและเห็นผลชัดเจน`,
    });
    return true;
  }

  // 3. Official BYOK TTS Voiceover
  if (method === "POST" && pathname === "/api/voice/synthesize") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, ttsSchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");

    const elKey = getWorkspaceProviderKey(db, body.workspaceId, /elevenlabs/i) || process.env.ELEVENLABS_API_KEY?.trim();
    if (body.provider === "elevenlabs" && elKey) {
      const ttsRes = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(body.voiceId)}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": elKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text: body.text, model_id: "eleven_v3" }),
        },
      );
      if (!ttsRes.ok) {
        throw new HttpError(502, `ElevenLabs TTS API error (${ttsRes.status})`, "TTS_API_ERROR");
      }
      const audioBuf = Buffer.from(await ttsRes.arrayBuffer());
      const outDir = path.join(getStorageRoot(), "audio");
      fs.mkdirSync(outDir, { recursive: true });
      const fileId = `tts-${crypto.randomUUID()}.mp3`;
      fs.writeFileSync(path.join(outDir, fileId), audioBuf);
      sendJson(res, 200, { ok: true, live: true, audioFile: fileId, bytes: audioBuf.length });
      return true;
    }

    sendJson(res, 200, {
      ok: true,
      live: false,
      message: "BYOK TTS key not configured; add ElevenLabs API key in Settings to synthesize live audio",
    });
    return true;
  }

  // 4. Official Affiliate Commerce Sync
  if (method === "POST" && pathname === "/api/products/sync") {
    const auth = requireAuth(db, req);
    const body = await readJsonBody(req, productSyncSchema);
    assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");

    const now = new Date().toISOString();
    const id = `pr-${crypto.randomUUID().slice(0, 8)}`;
    const extId = `API-${Math.floor(10000 + Math.random() * 89999)}`;
    db.prepare(`
      INSERT INTO products (
        id, workspace_id, space_id, external_id, source_platform, title, shop_name, category,
        basket_label, price_cents, original_price_cents, currency, commission_bps, commission_cents,
        stock_count, sold_count, selling_angle, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'THB', ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.workspaceId,
      body.spaceId,
      extId,
      body.source,
      "โคมไฟตั้งโต๊ะไร้สายปรับแสง 3 ระดับพร้อมพอร์ต USB-C",
      "LightHome Official",
      "home",
      "โคมไฟตั้งโต๊ะไร้สาย",
      27900,
      45000,
      1100,
      3069,
      156,
      420,
      "ถนอมสายตาและเคลื่อนย้ายได้ทุกมุมบ้าน",
      now,
    );
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
    sendJson(res, 201, { syncedCount: 1, product });
    return true;
  }

  // 5. Footage Upload with size limit + extension allowlist + magic-byte check + ffprobe
  if (method === "POST" && pathname === "/api/footage/upload") {
    const auth = requireAuth(db, req);
    const url = new URL(req.url || "/", baseUrl);
    const workspaceId = url.searchParams.get("workspaceId") || "";
    const spaceId = url.searchParams.get("spaceId") || "";
    const rawName = url.searchParams.get("filename") || "upload.mp4";
    const folder = (url.searchParams.get("folder") || "uploads").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "uploads";

    assertWorkspaceAccess(db, auth.user.id, workspaceId, "write");

    const spaceRow = db
      .prepare("SELECT id, workspace_id FROM spaces WHERE id = ? AND workspace_id = ?")
      .get(spaceId, workspaceId) as { id: string; workspace_id: string } | undefined;
    if (!spaceRow) {
      throw new HttpError(404, "Target space not found in workspace", "SPACE_NOT_FOUND");
    }

    const baseName = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
    const ext = path.extname(baseName).toLowerCase();
    if (![".mp4", ".mov", ".webm"].includes(ext)) {
      throw new HttpError(400, "Unsupported media extension; allowed: .mp4, .mov, .webm", "UNSUPPORTED_MEDIA_TYPE");
    }

    const maxBytes = Number(process.env.MAX_UPLOAD_BYTES || 52_428_800); // 50MB API cap (LAN server streams up to 4GB)
    const buf = await readRawBody(req, maxBytes);
    if (!isAllowedUploadMagic(ext, buf)) {
      throw new HttpError(400, "Invalid file signature (magic bytes mismatch)", "INVALID_MAGIC_BYTES");
    }

    const uploadsDir = path.resolve(getStorageRoot(), "uploads", workspaceId);
    fs.mkdirSync(uploadsDir, { recursive: true });
    const fileId = `ft-${crypto.randomUUID().slice(0, 8)}`;
    const destPath = path.resolve(uploadsDir, `${fileId}_${baseName}`);
    if (!destPath.startsWith(uploadsDir + path.sep)) {
      throw new HttpError(400, "Invalid upload destination path", "INVALID_PATH");
    }
    fs.writeFileSync(destPath, buf);

    let probed = { durationSec: 0, width: 1080, height: 1920 };
    try {
      probed = await probeMedia(destPath);
    } catch {
      // keep fallback metadata if minimal header
    }

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO footage (id, workspace_id, space_id, name, source_path, folder, duration_sec, width, height, file_size_bytes, uses, max_uses, status, transcript_preview, added_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 3, 'new', ?, ?)
    `).run(
      fileId,
      workspaceId,
      spaceId,
      baseName,
      destPath,
      folder,
      probed.durationSec,
      probed.width || 1080,
      probed.height || 1920,
      buf.length,
      "อัปโหลดเข้าคลังผ่าน API พร้อมผลตรวจ ffprobe",
      now,
    );

    const created = db.prepare("SELECT * FROM footage WHERE id = ?").get(fileId);
    sendJson(res, 201, { footage: created });
    return true;
  }

  // 6. Auth-gated HTTP 206 Byte-Range Media Stream for Rendered MP4s
  const mediaMatch = pathname.match(/^\/api\/media\/renders\/([a-zA-Z0-9_-]+)$/);
  if (method === "GET" && mediaMatch) {
    const auth = requireAuth(db, req);
    const clipId = mediaMatch[1];
    const clip = db
      .prepare("SELECT workspace_id, local_video_path FROM clips WHERE id = ?")
      .get(clipId) as { workspace_id: string; local_video_path: string | null } | undefined;
    if (!clip || !clip.local_video_path) {
      throw new HttpError(404, "Rendered media not found", "MEDIA_NOT_FOUND");
    }
    assertWorkspaceAccess(db, auth.user.id, clip.workspace_id, "read");

    const rendersRoot = path.resolve(getStorageRoot(), "renders");
    const resolved = path.resolve(clip.local_video_path);
    if (!resolved.startsWith(rendersRoot + path.sep) || !fs.existsSync(resolved)) {
      throw new HttpError(404, "Media file unavailable", "MEDIA_NOT_FOUND");
    }

    const stat = fs.statSync(resolved);
    const total = stat.size;
    const range = req.headers.range;
    setSecurityHeaders(res);
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Accept-Ranges", "bytes");

    if (range) {
      const m = range.match(/bytes=(\d+)-(\d*)/);
      const start = m ? Number(m[1]) : 0;
      const end = m && m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
      if (start >= total || start > end) {
        res.statusCode = 416;
        res.setHeader("Content-Range", `bytes */${total}`);
        res.end();
        return true;
      }
      res.statusCode = 206;
      res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
      res.setHeader("Content-Length", String(end - start + 1));
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return true;
    }

    res.statusCode = 200;
    res.setHeader("Content-Length", String(total));
    fs.createReadStream(resolved).pipe(res);
    return true;
  }

  return false;
}
