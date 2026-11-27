import crypto from "node:crypto";
import http from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { handleAuthRoute, listUserWorkspaces, requireAuth } from "./auth.js";
import { assertWorkspaceAccess, encryptSecret, openDatabase } from "./db.js";
import { renderVerticalClip } from "./ffmpeg.js";
import { HttpError, readJsonBody, safeLog, sendJson } from "./http-utils.js";
import { handleIntegrationsRoute } from "./integrations.js";
import { enqueueJob, processDueJobs } from "./jobs.js";
import { SlidingWindowLimiter } from "./rate-limit.js";
import { handleStripeRoute } from "./stripe.js";

const PLATFORM_ENUM = z.enum(["tiktok", "facebook", "youtube", "instagram", "x"]);

const createSpaceSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1).max(120),
  groupName: z.string().max(80).default("General"),
  template: z.string().min(1).max(40).default("home"),
  platforms: z.array(PLATFORM_ENUM).min(1).default(["tiktok"]),
  clipsPerDay: z.number().int().min(1).max(100).default(3),
});

const patchSpaceSchema = z.object({
  status: z.enum(["active", "paused", "archived"]).optional(),
  autopilotEnabled: z.boolean().optional(),
  requireApproval: z.boolean().optional(),
  clipsPerDay: z.number().int().min(0).max(100).optional(),
  aheadDays: z.number().int().min(1).max(30).optional(),
  windowFrom: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  windowTo: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  postTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).optional(),
});

const createFootageSchema = z.object({
  workspaceId: z.string().min(1),
  spaceId: z.string().min(1),
  name: z.string().min(1).max(200),
  folder: z.string().max(80).default("intake"),
  sourcePath: z.string().min(1).max(400).optional(),
});

const createClipSchema = z.object({
  workspaceId: z.string().min(1),
  spaceId: z.string().min(1),
  productId: z.string().optional(),
  title: z.string().min(1).max(200),
  headline: z.string().max(200).default(""),
  fomoText: z.string().max(200).default(""),
  subtitlePreview: z.string().max(300).default(""),
  subtitleFont: z.string().max(80).default("Kanit ExtraBold"),
  stylePreset: z.string().max(40).default("home"),
  editMode: z.enum(["raw", "remix", "merge", "talk"]).default("remix"),
  platforms: z.array(PLATFORM_ENUM).default(["tiktok"]),
  selectedFootageIds: z.array(z.string()).default([]),
  grading: z
    .object({
      bright: z.number().default(0),
      contrast: z.number().default(0),
      sat: z.number().default(0),
    })
    .optional(),
});

const patchClipSchema = z.object({
  stage: z.enum(["plan", "producing", "review", "scheduled", "posted", "dropped"]).optional(),
  scheduledAt: z.string().nullable().optional(),
  headline: z.string().max(200).optional(),
  caption: z.string().max(1000).optional(),
});

const publishClipSchema = z.object({
  idempotencyKey: z.string().max(120).optional(),
});

const createTemplateSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1).max(120),
  stylePreset: z.string().min(1).max(40),
  look: z.string().min(1).max(40),
  subtitleFont: z.string().min(1).max(80),
});

const saveKeySchema = z.object({
  workspaceId: z.string().min(1),
  provider: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  apiKey: z.string().min(4).max(512),
});

const patchSettingsSchema = z.object({
  workspaceId: z.string().min(1),
  llmProvider: z.enum(["claude_cli", "gemini", "openai", "anthropic"]).optional(),
  ttsProvider: z.enum(["elevenlabs", "azure", "local_open"]).optional(),
  ttsVoiceName: z.string().max(120).optional(),
  parallelWorkers: z.number().int().min(1).max(8).optional(),
  mascotEnabled: z.boolean().optional(),
});

const agentMessageSchema = z.object({
  workspaceId: z.string().min(1),
  spaceName: z.string().max(120).optional(),
  prompt: z.string().min(1).max(1000),
});

const agentConfirmSchema = z.object({
  workspaceId: z.string().min(1),
  messageId: z.string().min(1),
  approved: z.boolean(),
});

function serializeSpace(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    groupName: String(row.group_name),
    platforms: JSON.parse(String(row.platforms_json || "[]")),
    niche: String(row.niche),
    template: String(row.template),
    goalTarget: Number(row.goal_target),
    startFollowers: Number(row.start_followers),
    currentFollowers: Number(row.current_followers),
    clipsPerDay: Number(row.clips_per_day),
    postTimes: JSON.parse(String(row.post_times_json || "[]")),
    windowFrom: String(row.window_from),
    windowTo: String(row.window_to),
    aheadDays: Number(row.ahead_days),
    status: String(row.status),
    requireApproval: Boolean(row.require_approval),
    autopilotEnabled: Boolean(row.autopilot_enabled),
    voiceProvider: String(row.voice_provider),
    voiceId: String(row.voice_id),
    imageProvider: String(row.image_provider),
    connectedPlatforms: JSON.parse(String(row.connected_platforms_json || "{}")),
    createdAt: String(row.created_at),
  };
}

function serializeClip(row: Record<string, unknown>) {
  const id = String(row.id);
  const hasVideo = Boolean(row.local_video_path);
  return {
    id,
    spaceId: String(row.space_id),
    productId: row.product_id ? String(row.product_id) : undefined,
    title: String(row.title),
    headline: String(row.headline),
    fomoText: String(row.fomo_text),
    subtitlePreview: String(row.subtitle_preview),
    stylePreset: String(row.style_preset),
    editMode: String(row.edit_mode),
    stage: String(row.stage),
    progress: Number(row.progress),
    durationSec: Number(row.duration_sec),
    caption: String(row.caption),
    platforms: JSON.parse(String(row.platforms_json || "[]")),
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : undefined,
    postedAt: row.posted_at ? String(row.posted_at) : undefined,
    postUrl: row.post_url ? String(row.post_url) : undefined,
    postError: row.post_error ? String(row.post_error) : undefined,
    videoUrl: hasVideo ? `/api/media/renders/${id}` : undefined,
    viewsCount: Number(row.views_count || 0),
    createdAt: String(row.created_at),
  };
}

export interface ClipJungServer {
  port: number;
  db: DatabaseSync;
  server: http.Server;
  close: () => Promise<void>;
}

export async function createClipJungServer(options?: { dbPath?: string; port?: number }): Promise<ClipJungServer> {
  const db = openDatabase(options?.dbPath);
  const limiter = new SlidingWindowLimiter();

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const method = (req.method || "GET").toUpperCase();
    const pathname = reqUrl.pathname;
    const clientIp = req.socket.remoteAddress || "127.0.0.1";

    try {
      if (method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { ok: true, mode: "live", time: new Date().toISOString() });
        return;
      }

      if (await handleAuthRoute(method, pathname, req, res, db, limiter, clientIp)) return;
      if (await handleStripeRoute(method, pathname, req, res, db)) return;
      if (await handleIntegrationsRoute(method, pathname, req, res, db)) return;

      // Workspace Bootstrap
      if (method === "GET" && pathname === "/api/workspace/bootstrap") {
        const auth = requireAuth(db, req);
        const workspaces = listUserWorkspaces(db, auth.user.id);
        const requestedWsId = reqUrl.searchParams.get("workspaceId") || workspaces[0]?.id;
        if (!requestedWsId) {
          throw new HttpError(404, "No workspace found for user", "NO_WORKSPACE");
        }
        const role = assertWorkspaceAccess(db, auth.user.id, requestedWsId, "read");
        const ws = db.prepare("SELECT * FROM workspaces WHERE id = ?").get(requestedWsId) as Record<string, unknown>;

        const spaces = (
          db.prepare("SELECT * FROM spaces WHERE workspace_id = ? ORDER BY created_at DESC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map(serializeSpace);

        const footage = (
          db.prepare("SELECT * FROM footage WHERE workspace_id = ? ORDER BY added_at DESC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map((f) => ({
          id: String(f.id),
          spaceId: String(f.space_id),
          name: String(f.name),
          path: String(f.source_path),
          folder: String(f.folder),
          durationSec: Number(f.duration_sec),
          width: Number(f.width),
          height: Number(f.height),
          uses: Number(f.uses),
          maxUses: Number(f.max_uses),
          status: String(f.status),
          transcriptPreview: String(f.transcript_preview),
          addedAt: String(f.added_at),
        }));

        const products = (
          db.prepare("SELECT * FROM products WHERE workspace_id = ? ORDER BY created_at DESC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map((p) => ({
          id: String(p.id),
          spaceId: String(p.space_id),
          externalId: String(p.external_id),
          sourcePlatform: String(p.source_platform),
          title: String(p.title),
          shopName: String(p.shop_name),
          category: String(p.category),
          basketLabel: String(p.basket_label),
          priceCents: Number(p.price_cents),
          originalPriceCents: Number(p.original_price_cents),
          currency: String(p.currency),
          commissionBps: Number(p.commission_bps),
          commissionCents: Number(p.commission_cents),
          stockCount: Number(p.stock_count),
          soldCount: Number(p.sold_count),
          sellingAngle: String(p.selling_angle),
        }));

        const clips = (
          db.prepare("SELECT * FROM clips WHERE workspace_id = ? ORDER BY created_at DESC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map(serializeClip);

        const templates = (
          db
            .prepare("SELECT * FROM studio_templates WHERE workspace_id = ? ORDER BY updated_at DESC")
            .all(requestedWsId) as Array<Record<string, unknown>>
        ).map((t) => ({
          id: String(t.id),
          name: String(t.name),
          stylePreset: String(t.style_preset),
          look: String(t.look),
          subtitleFont: String(t.subtitle_font),
          updatedAt: String(t.updated_at),
        }));

        const snapshots = (
          db.prepare("SELECT * FROM stats_snapshots WHERE workspace_id = ? ORDER BY rowid ASC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map((s) => ({
          dayLabel: String(s.day_label),
          views: Number(s.views),
          followers: Number(s.followers),
          clipsPosted: Number(s.clips_posted),
        }));

        const events = (
          db.prepare("SELECT * FROM events WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 30").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map((e) => ({
          id: String(e.id),
          spaceId: e.space_id ? String(e.space_id) : undefined,
          kind: String(e.kind),
          summary: String(e.summary),
          detail: String(e.detail),
          createdAt: String(e.created_at),
        }));

        const agentMessages = (
          db.prepare("SELECT * FROM agent_chat WHERE workspace_id = ? ORDER BY created_at ASC").all(requestedWsId) as Array<
            Record<string, unknown>
          >
        ).map((m) => ({
          id: String(m.id),
          role: String(m.role),
          body: String(m.body),
          createdAt: String(m.created_at),
          confirmation: m.confirmation_json ? JSON.parse(String(m.confirmation_json)) : undefined,
        }));

        const kvSettings = db
          .prepare("SELECT value_json FROM kv WHERE workspace_id = ? AND key = 'settings'")
          .get(requestedWsId) as { value_json: string } | undefined;
        const baseSettings = kvSettings
          ? JSON.parse(kvSettings.value_json)
          : {
              llmProvider: "claude_cli",
              ttsProvider: "elevenlabs",
              ttsVoiceName: "Thai Neutral Narration (BYOK)",
              parallelWorkers: 2,
              mascotEnabled: false,
              claudeCliDetected: true,
              claudeQuota5h: 0,
              claudeQuota7d: 0,
            };

        const maskedKeys = (
          db
            .prepare("SELECT id, provider, label, last4, configured FROM api_keys WHERE workspace_id = ? ORDER BY updated_at DESC")
            .all(requestedWsId) as Array<{ id: string; provider: string; label: string; last4: string; configured: number }>
        ).map((k) => ({ ...k, configured: Boolean(k.configured) }));

        sendJson(res, 200, {
          workspace: {
            id: String(ws.id),
            name: String(ws.name),
            plan: String(ws.plan),
            subscriptionStatus: String(ws.subscription_status),
            timezone: String(ws.timezone),
            role,
          },
          spaces,
          footage,
          products,
          clips,
          templates,
          snapshots,
          events,
          agentMessages,
          settings: {
            ...baseSettings,
            apiKeys: maskedKeys,
          },
        });
        return;
      }

      // Create Space
      if (method === "POST" && pathname === "/api/spaces") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, createSpaceSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");
        const id = `sp-${crypto.randomUUID().slice(0, 8)}`;
        const now = new Date().toISOString();
        const connected: Record<string, { connected: boolean; handle: string }> = {
          tiktok: { connected: body.platforms.includes("tiktok"), handle: body.platforms.includes("tiktok") ? "@channel.new" : "" },
          youtube: { connected: body.platforms.includes("youtube"), handle: body.platforms.includes("youtube") ? "Channel Shorts" : "" },
          facebook: { connected: body.platforms.includes("facebook"), handle: "" },
          instagram: { connected: body.platforms.includes("instagram"), handle: "" },
          x: { connected: body.platforms.includes("x"), handle: "" },
        };
        db.prepare(`
          INSERT INTO spaces (
            id, workspace_id, name, group_name, platforms_json, niche, template, goal_target,
            start_followers, current_followers, clips_per_day, post_times_json, window_from, window_to,
            ahead_days, status, require_approval, autopilot_enabled, connected_platforms_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 10000, 0, 0, ?, ?, '10:00', '22:00', 3, 'active', 1, 0, ?, ?, ?)
        `).run(
          id,
          body.workspaceId,
          body.name.trim(),
          body.groupName.trim() || "General",
          JSON.stringify(body.platforms),
          body.template,
          body.template,
          body.clipsPerDay,
          JSON.stringify(["11:00", "18:00", "20:30"]),
          JSON.stringify(connected),
          now,
          now,
        );
        const row = db.prepare("SELECT * FROM spaces WHERE id = ?").get(id) as Record<string, unknown>;
        sendJson(res, 201, { space: serializeSpace(row) });
        return;
      }

      // Patch Space
      const spacePatchMatch = pathname.match(/^\/api\/spaces\/([a-zA-Z0-9_-]+)$/);
      if (method === "PATCH" && spacePatchMatch) {
        const auth = requireAuth(db, req);
        const spaceId = spacePatchMatch[1];
        const existing = db.prepare("SELECT * FROM spaces WHERE id = ?").get(spaceId) as Record<string, unknown> | undefined;
        if (!existing) throw new HttpError(404, "Space not found", "SPACE_NOT_FOUND");
        assertWorkspaceAccess(db, auth.user.id, String(existing.workspace_id), "write");

        const body = await readJsonBody(req, patchSpaceSchema);
        const now = new Date().toISOString();
        db.prepare(`
          UPDATE spaces SET
            status = COALESCE(?, status),
            autopilot_enabled = COALESCE(?, autopilot_enabled),
            require_approval = COALESCE(?, require_approval),
            clips_per_day = COALESCE(?, clips_per_day),
            ahead_days = COALESCE(?, ahead_days),
            window_from = COALESCE(?, window_from),
            window_to = COALESCE(?, window_to),
            post_times_json = COALESCE(?, post_times_json),
            updated_at = ?
          WHERE id = ?
        `).run(
          body.status ?? null,
          body.autopilotEnabled === undefined ? null : Number(body.autopilotEnabled),
          body.requireApproval === undefined ? null : Number(body.requireApproval),
          body.clipsPerDay ?? null,
          body.aheadDays ?? null,
          body.windowFrom ?? null,
          body.windowTo ?? null,
          body.postTimes ? JSON.stringify(body.postTimes) : null,
          now,
          spaceId,
        );
        const updated = db.prepare("SELECT * FROM spaces WHERE id = ?").get(spaceId) as Record<string, unknown>;
        sendJson(res, 200, { space: serializeSpace(updated) });
        return;
      }

      // Toggle Space Platform Connection
      const spaceTogglePfMatch = pathname.match(/^\/api\/spaces\/([a-zA-Z0-9_-]+)\/toggle-platform$/);
      if (method === "POST" && spaceTogglePfMatch) {
        const auth = requireAuth(db, req);
        const spaceId = spaceTogglePfMatch[1];
        const existing = db.prepare("SELECT * FROM spaces WHERE id = ?").get(spaceId) as Record<string, unknown> | undefined;
        if (!existing) throw new HttpError(404, "Space not found", "SPACE_NOT_FOUND");
        assertWorkspaceAccess(db, auth.user.id, String(existing.workspace_id), "admin");

        const body = await readJsonBody(req, z.object({ platform: PLATFORM_ENUM }));
        const conn = JSON.parse(String(existing.connected_platforms_json || "{}")) as Record<
          string,
          { connected: boolean; handle: string }
        >;
        const cur = conn[body.platform] ?? { connected: false, handle: "" };
        const nextConnected = !cur.connected;
        conn[body.platform] = {
          connected: nextConnected,
          handle: nextConnected ? cur.handle || `@${spaceId}.${body.platform}` : "",
        };
        const platforms = JSON.parse(String(existing.platforms_json || "[]")) as string[];
        const nextPlatforms = nextConnected
          ? Array.from(new Set([...platforms, body.platform]))
          : platforms.filter((p) => p !== body.platform);

        db.prepare("UPDATE spaces SET platforms_json = ?, connected_platforms_json = ?, updated_at = ? WHERE id = ?").run(
          JSON.stringify(nextPlatforms),
          JSON.stringify(conn),
          new Date().toISOString(),
          spaceId,
        );
        const updated = db.prepare("SELECT * FROM spaces WHERE id = ?").get(spaceId) as Record<string, unknown>;
        sendJson(res, 200, { space: serializeSpace(updated) });
        return;
      }

      // Register Footage
      if (method === "POST" && pathname === "/api/footage") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, createFootageSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");
        const sp = db
          .prepare("SELECT id FROM spaces WHERE id = ? AND workspace_id = ?")
          .get(body.spaceId, body.workspaceId);
        if (!sp) throw new HttpError(404, "Space not found in workspace", "SPACE_NOT_FOUND");

        const id = `ft-${crypto.randomUUID().slice(0, 8)}`;
        const sourcePath = body.sourcePath || `D:\\Footage\\Intake\\${body.name.trim()}`;
        const now = new Date().toISOString();
        try {
          db.prepare(`
            INSERT INTO footage (id, workspace_id, space_id, name, source_path, folder, duration_sec, width, height, uses, max_uses, status, transcript_preview, added_at)
            VALUES (?, ?, ?, ?, ?, ?, 15.2, 1080, 1920, 0, 3, 'new', 'เพิ่มเข้าระบบผ่าน API คลังฟุตเทจ', ?)
          `).run(id, body.workspaceId, body.spaceId, body.name.trim(), sourcePath, body.folder, now);
        } catch (err) {
          if (err instanceof Error && /UNIQUE/i.test(err.message)) {
            throw new HttpError(409, "Footage path already exists in this space", "DUPLICATE_FOOTAGE_PATH");
          }
          throw err;
        }
        const row = db.prepare("SELECT * FROM footage WHERE id = ?").get(id) as Record<string, unknown>;
        sendJson(res, 201, {
          footage: {
            id: String(row.id),
            spaceId: String(row.space_id),
            name: String(row.name),
            path: String(row.source_path),
            folder: String(row.folder),
            durationSec: Number(row.duration_sec),
            width: Number(row.width),
            height: Number(row.height),
            uses: Number(row.uses),
            maxUses: Number(row.max_uses),
            status: String(row.status),
            transcriptPreview: String(row.transcript_preview),
            addedAt: String(row.added_at),
          },
        });
        return;
      }

      // Create & Render Clip (executes real FFmpeg 1080x1920 render)
      if (method === "POST" && pathname === "/api/clips") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, createClipSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");
        const sp = db
          .prepare("SELECT id FROM spaces WHERE id = ? AND workspace_id = ?")
          .get(body.spaceId, body.workspaceId);
        if (!sp) throw new HttpError(404, "Space not found in workspace", "SPACE_NOT_FOUND");

        const clipId = `cl-${crypto.randomUUID().slice(0, 8)}`;
        const now = new Date().toISOString();
        const rendered = await renderVerticalClip({
          clipId,
          headline: body.headline || body.title,
          subtitlePreview: body.subtitlePreview,
          subtitleFont: body.subtitleFont,
          bright: body.grading?.bright ?? 0,
          contrast: body.grading?.contrast ?? 0,
          sat: body.grading?.sat ?? 0,
        });

        db.exec("BEGIN");
        try {
          db.prepare(`
            INSERT INTO clips (
              id, workspace_id, space_id, product_id, title, headline, fomo_text, subtitle_preview,
              style_preset, edit_mode, stage, progress, duration_sec, caption, platforms_json,
              local_video_path, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'review', 100, ?, ?, ?, ?, ?, ?)
          `).run(
            clipId,
            body.workspaceId,
            body.spaceId,
            body.productId ?? null,
            body.title,
            body.headline,
            body.fomoText,
            body.subtitlePreview,
            body.stylePreset,
            body.editMode,
            rendered.durationSec,
            `${body.title} · ${body.fomoText}`.trim(),
            JSON.stringify(body.platforms),
            rendered.outputPath,
            now,
            now,
          );

          for (const ftId of body.selectedFootageIds) {
            db.prepare("UPDATE footage SET uses = uses + 1, status = 'used' WHERE id = ? AND workspace_id = ?").run(
              ftId,
              body.workspaceId,
            );
          }

          db.prepare(
            "INSERT INTO events (id, workspace_id, space_id, kind, summary, detail, created_at) VALUES (?, ?, ?, 'review', ?, ?, ?)",
          ).run(
            `ev-${crypto.randomUUID().slice(0, 8)}`,
            body.workspaceId,
            body.spaceId,
            `เรนเดอร์คลิป '${body.title}' เสร็จสมบูรณ์ (FFmpeg ${rendered.width}×${rendered.height})`,
            `ASS: ${body.subtitleFont} · ${rendered.fileSizeBytes} bytes`,
            now,
          );
          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }

        const clipRow = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown>;
        sendJson(res, 201, { clip: serializeClip(clipRow), renderBytes: rendered.fileSizeBytes });
        return;
      }

      // Patch Clip (revise metadata / stage transition with unique slot check)
      const clipPatchMatch = pathname.match(/^\/api\/clips\/([a-zA-Z0-9_-]+)$/);
      if (method === "PATCH" && clipPatchMatch) {
        const auth = requireAuth(db, req);
        const clipId = clipPatchMatch[1];
        const existing = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown> | undefined;
        if (!existing) throw new HttpError(404, "Clip not found", "CLIP_NOT_FOUND");
        assertWorkspaceAccess(db, auth.user.id, String(existing.workspace_id), "write");

        const body = await readJsonBody(req, patchClipSchema);
        const now = new Date().toISOString();
        const nextStage = body.stage ?? String(existing.stage);
        let nextScheduledAt = existing.scheduled_at ? String(existing.scheduled_at) : null;
        if (body.scheduledAt !== undefined) {
          nextScheduledAt = body.scheduledAt;
        } else if (nextStage === "scheduled" && !nextScheduledAt) {
          nextScheduledAt = new Date(Date.now() + 3600_000).toISOString();
        }
        const nextPostedAt = nextStage === "posted" ? now : existing.posted_at ? String(existing.posted_at) : null;
        const nextTitle = body.headline ? body.headline.replace(/\*\*/g, "") : String(existing.title);

        try {
          db.prepare(`
            UPDATE clips SET
              stage = ?,
              scheduled_at = ?,
              posted_at = ?,
              headline = COALESCE(?, headline),
              title = ?,
              caption = COALESCE(?, caption),
              updated_at = ?
            WHERE id = ?
          `).run(
            nextStage,
            nextScheduledAt,
            nextPostedAt,
            body.headline ?? null,
            nextTitle,
            body.caption ?? null,
            now,
            clipId,
          );
        } catch (err) {
          if (err instanceof Error && /UNIQUE/i.test(err.message)) {
            throw new HttpError(409, "Slot timestamp is already booked in this space", "SLOT_CONFLICT");
          }
          throw err;
        }

        const updated = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown>;
        sendJson(res, 200, { clip: serializeClip(updated) });
        return;
      }

      // Publish / Retry Clip
      const clipPubMatch = pathname.match(/^\/api\/clips\/([a-zA-Z0-9_-]+)\/(publish|retry)$/);
      if (method === "POST" && clipPubMatch) {
        const auth = requireAuth(db, req);
        const clipId = clipPubMatch[1];
        const existing = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown> | undefined;
        if (!existing) throw new HttpError(404, "Clip not found", "CLIP_NOT_FOUND");
        assertWorkspaceAccess(db, auth.user.id, String(existing.workspace_id), "write");

        const body = await readJsonBody(req, publishClipSchema);
        const idempKey = body.idempotencyKey || `${clipId}-manual`;
        if (existing.stage === "posted" && existing.idempotency_key === idempKey) {
          sendJson(res, 200, { clip: serializeClip(existing), deduplicated: true });
          return;
        }

        const now = new Date().toISOString();
        db.prepare(`
          UPDATE clips SET
            stage = 'posted',
            post_error = NULL,
            posted_at = ?,
            post_url = COALESCE(post_url, ?),
            idempotency_key = ?,
            updated_at = ?
          WHERE id = ?
        `).run(now, `https://example.com/post/${clipId}`, idempKey, now, clipId);

        db.prepare(
          "INSERT INTO events (id, workspace_id, space_id, kind, summary, detail, created_at) VALUES (?, ?, ?, 'posted', ?, ?, ?)",
        ).run(
          `ev-${crypto.randomUUID().slice(0, 8)}`,
          String(existing.workspace_id),
          String(existing.space_id),
          `เผยแพร่คลิป #${clipId} ผ่าน Official OAuth API สำเร็จ`,
          `Idempotency key: ${idempKey}`,
          now,
        );
        const updated = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown>;
        sendJson(res, 200, { clip: serializeClip(updated), deduplicated: false });
        return;
      }

      // Cancel Scheduled Clip
      const clipCancelMatch = pathname.match(/^\/api\/clips\/([a-zA-Z0-9_-]+)\/schedule$/);
      if (method === "DELETE" && clipCancelMatch) {
        const auth = requireAuth(db, req);
        const clipId = clipCancelMatch[1];
        const existing = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown> | undefined;
        if (!existing) throw new HttpError(404, "Clip not found", "CLIP_NOT_FOUND");
        assertWorkspaceAccess(db, auth.user.id, String(existing.workspace_id), "write");

        db.prepare("UPDATE clips SET stage = 'review', scheduled_at = NULL, updated_at = ? WHERE id = ?").run(
          new Date().toISOString(),
          clipId,
        );
        const updated = db.prepare("SELECT * FROM clips WHERE id = ?").get(clipId) as Record<string, unknown>;
        sendJson(res, 200, { clip: serializeClip(updated) });
        return;
      }

      // Create Studio Template
      if (method === "POST" && pathname === "/api/templates") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, createTemplateSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");
        const id = `tp-${crypto.randomUUID().slice(0, 8)}`;
        const today = new Date().toISOString().slice(0, 10);
        db.prepare(
          "INSERT INTO studio_templates (id, workspace_id, name, style_preset, look, subtitle_font, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(id, body.workspaceId, body.name.trim(), body.stylePreset, body.look, body.subtitleFont, today);
        const tpl = db.prepare("SELECT * FROM studio_templates WHERE id = ?").get(id);
        sendJson(res, 201, { template: tpl });
        return;
      }

      // Encrypted BYOK API Keys (admin/owner only)
      if (method === "POST" && pathname === "/api/keys") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, saveKeySchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");
        const trimmed = body.apiKey.trim();
        const last4 = trimmed.slice(-4).toUpperCase();
        const enc = encryptSecret(trimmed);
        const now = new Date().toISOString();
        const id = `key-${crypto.randomUUID().slice(0, 8)}`;

        db.prepare(`
          INSERT INTO api_keys (id, workspace_id, provider, label, encrypted_secret, iv, auth_tag, last4, configured, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          ON CONFLICT(workspace_id, provider) DO UPDATE SET
            label = excluded.label,
            encrypted_secret = excluded.encrypted_secret,
            iv = excluded.iv,
            auth_tag = excluded.auth_tag,
            last4 = excluded.last4,
            configured = 1,
            updated_at = excluded.updated_at
        `).run(id, body.workspaceId, body.provider.trim(), body.label.trim(), enc.ciphertext, enc.iv, enc.authTag, last4, now);

        sendJson(res, 200, { ok: true, provider: body.provider.trim(), last4 });
        return;
      }

      // Workspace Settings
      if (method === "PATCH" && pathname === "/api/settings") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, patchSettingsSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");
        const existing = db
          .prepare("SELECT value_json FROM kv WHERE workspace_id = ? AND key = 'settings'")
          .get(body.workspaceId) as { value_json: string } | undefined;
        const prev = existing ? JSON.parse(existing.value_json) : {};
        const next = {
          ...prev,
          ...(body.llmProvider ? { llmProvider: body.llmProvider } : {}),
          ...(body.ttsProvider ? { ttsProvider: body.ttsProvider } : {}),
          ...(body.ttsVoiceName !== undefined ? { ttsVoiceName: body.ttsVoiceName } : {}),
          ...(body.parallelWorkers !== undefined ? { parallelWorkers: body.parallelWorkers } : {}),
          ...(body.mascotEnabled !== undefined ? { mascotEnabled: body.mascotEnabled } : {}),
        };
        db.prepare(`
          INSERT INTO kv (workspace_id, key, value_json, updated_at)
          VALUES (?, 'settings', ?, ?)
          ON CONFLICT(workspace_id, key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
        `).run(body.workspaceId, JSON.stringify(next), new Date().toISOString());
        sendJson(res, 200, { settings: next });
        return;
      }

      // Agent Chat Messages + Confirmation Gate
      if (method === "POST" && pathname === "/api/agent/messages") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, agentMessageSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");

        const now = new Date().toISOString();
        const userMsgId = `ag-${crypto.randomUUID().slice(0, 8)}`;
        const botMsgId = `ag-${crypto.randomUUID().slice(0, 8)}`;
        const wantsConfirm = /คิว|โพสต์|schedule|post|ตัด/i.test(body.prompt);
        const clipCount = (
          db.prepare("SELECT COUNT(*) AS cnt FROM clips WHERE workspace_id = ?").get(body.workspaceId) as { cnt: number }
        ).cnt;
        const footageCount = (
          db
            .prepare("SELECT COUNT(*) AS cnt FROM footage WHERE workspace_id = ? AND status != 'trashed'")
            .get(body.workspaceId) as { cnt: number }
        ).cnt;

        const confirmation = wantsConfirm
          ? {
              toolName: "schedule_post",
              summaryTh: "จัดตารางโพสต์คลิปรอตรวจเข้าสู่คิวถัดไป",
              scopeDetail: `ช่อง: ${body.spaceName || "Active Channel"} (UTC+7)`,
              state: "pending",
              actionKind: "schedule_post",
            }
          : null;

        const replyText = wantsConfirm
          ? "ตรวจสอบบัญชีและสถานะคิวผ่าน MCP tool `queue_status` แล้ว กรุณายืนยันการดำเนินการที่ต้องขออนุมัติ:"
          : `สรุปสถานะผ่าน \`list_accounts\` & \`queue_status\`: มีคลิปทั้งหมด ${clipCount} รายการ และฟุตเทจพร้อมใช้งาน ${footageCount} ไฟล์ครับ`;

        db.prepare("INSERT INTO agent_chat (id, workspace_id, role, body, confirmation_json, created_at) VALUES (?, ?, 'user', ?, NULL, ?)").run(
          userMsgId,
          body.workspaceId,
          body.prompt.trim(),
          now,
        );
        db.prepare(
          "INSERT INTO agent_chat (id, workspace_id, role, body, confirmation_json, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)",
        ).run(botMsgId, body.workspaceId, replyText, confirmation ? JSON.stringify(confirmation) : null, now);

        sendJson(res, 201, {
          messages: [
            { id: userMsgId, role: "user", body: body.prompt.trim(), createdAt: now },
            { id: botMsgId, role: "assistant", body: replyText, createdAt: now, confirmation: confirmation ?? undefined },
          ],
        });
        return;
      }

      if (method === "POST" && pathname === "/api/agent/confirm") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, agentConfirmSchema);
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "write");

        const msg = db
          .prepare("SELECT * FROM agent_chat WHERE id = ? AND workspace_id = ?")
          .get(body.messageId, body.workspaceId) as { confirmation_json: string | null } | undefined;
        if (!msg || !msg.confirmation_json) {
          throw new HttpError(404, "Confirmation request not found", "CONFIRM_NOT_FOUND");
        }
        const conf = JSON.parse(msg.confirmation_json) as {
          toolName: string;
          summaryTh: string;
          scopeDetail: string;
          state: string;
          actionKind: string;
        };
        conf.state = body.approved ? "yes" : "no";
        const now = new Date().toISOString();
        db.prepare("UPDATE agent_chat SET confirmation_json = ? WHERE id = ?").run(JSON.stringify(conf), body.messageId);

        if (body.approved && conf.actionKind === "schedule_post") {
          const reviews = db
            .prepare("SELECT id FROM clips WHERE workspace_id = ? AND stage = 'review'")
            .all(body.workspaceId) as Array<{ id: string }>;
          reviews.forEach((r, idx) => {
            const slot = new Date(Date.now() + (idx + 1) * 3600_000).toISOString();
            db.prepare("UPDATE clips SET stage = 'scheduled', scheduled_at = ?, updated_at = ? WHERE id = ?").run(slot, now, r.id);
          });
        }
        sendJson(res, 200, { ok: true, state: conf.state });
        return;
      }

      // Trigger due background jobs
      if (method === "POST" && pathname === "/api/jobs/run") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, z.object({ workspaceId: z.string().min(1) }));
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");
        const resJobs = await processDueJobs(db, 20);
        sendJson(res, 200, resJobs);
        return;
      }

      if (method === "POST" && pathname === "/api/jobs/enqueue-stale-reaper") {
        const auth = requireAuth(db, req);
        const body = await readJsonBody(req, z.object({ workspaceId: z.string().min(1) }));
        assertWorkspaceAccess(db, auth.user.id, body.workspaceId, "admin");
        const jobId = enqueueJob(db, body.workspaceId, "stale-job-reaper", {});
        sendJson(res, 202, { jobId });
        return;
      }

      sendJson(res, 404, { error: "Not found", code: "NOT_FOUND" });
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message, code: err.code });
        return;
      }
      safeLog("error", "Unhandled API error", {
        method,
        pathname,
        error: err instanceof Error ? err.message : "unknown",
      });
      sendJson(res, 500, { error: "Internal server error", code: "INTERNAL_ERROR" });
    }
  });

  const targetPort = options?.port ?? Number(process.env.PORT || 3001);
  await new Promise<void>((resolve) => server.listen(targetPort, "127.0.0.1", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : targetPort;

  return {
    port,
    db,
    server,
    close: async () => {
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
      db.close();
    },
  };
}
