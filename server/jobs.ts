import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { renderVerticalClip } from "./ffmpeg.js";
import { safeLog } from "./http-utils.js";

export type JobKind =
  | "video-render-ffmpeg"
  | "publish-slot-dispatcher"
  | "autopilot-daily-planner"
  | "analytics-snapshot-sync"
  | "stale-job-reaper"
  | "always-fail-test";

export function enqueueJob(
  db: DatabaseSync,
  workspaceId: string | null,
  kind: JobKind,
  payload: Record<string, unknown>,
  maxAttempts = 3,
): string {
  const id = `bg-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO background_jobs (id, workspace_id, kind, payload_json, status, attempts, max_attempts, run_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'pending', 0, ?, ?, ?, ?)
  `).run(id, workspaceId, kind, JSON.stringify(payload), maxAttempts, now, now, now);
  return id;
}

async function executeJob(db: DatabaseSync, job: { id: string; workspace_id: string | null; kind: string; payload_json: string }) {
  const payload = JSON.parse(job.payload_json) as Record<string, unknown>;
  const now = new Date().toISOString();

  if (job.kind === "always-fail-test") {
    throw new Error("Simulated worker failure for dead-letter verification");
  }

  if (job.kind === "video-render-ffmpeg") {
    const clipId = String(payload.clipId || "");
    const rendered = await renderVerticalClip({
      clipId,
      headline: String(payload.headline || "ClipJung Studio"),
      subtitlePreview: String(payload.subtitlePreview || ""),
      subtitleFont: String(payload.subtitleFont || "Kanit ExtraBold"),
      bright: Number(payload.bright ?? 0),
      contrast: Number(payload.contrast ?? 0),
      sat: Number(payload.sat ?? 0),
      inputVideoPath: typeof payload.inputVideoPath === "string" ? payload.inputVideoPath : undefined,
    });
    db.prepare(
      "UPDATE clips SET stage = 'review', progress = 100, duration_sec = ?, local_video_path = ?, updated_at = ? WHERE id = ?",
    ).run(rendered.durationSec, rendered.outputPath, now, clipId);
    return;
  }

  if (job.kind === "stale-job-reaper") {
    const cutoff = new Date(Date.now() - 45 * 60_000).toISOString();
    db.prepare("UPDATE jobs SET status = 'error', finished_at = ? WHERE status = 'running' AND started_at < ?").run(
      now,
      cutoff,
    );
    return;
  }

  if (job.kind === "publish-slot-dispatcher") {
    const due = db
      .prepare("SELECT id, space_id, workspace_id, title FROM clips WHERE stage = 'scheduled' AND scheduled_at <= ?")
      .all(now) as Array<{ id: string; space_id: string; workspace_id: string; title: string }>;
    for (const c of due) {
      db.prepare("UPDATE clips SET stage = 'posted', posted_at = ?, updated_at = ? WHERE id = ?").run(now, now, c.id);
      db.prepare(
        "INSERT INTO events (id, workspace_id, space_id, kind, summary, detail, created_at) VALUES (?, ?, ?, 'posted', ?, ?, ?)",
      ).run(`ev-${crypto.randomUUID()}`, c.workspace_id, c.space_id, `เผยแพร่คลิป '${c.title}' ตามตารางเวลา`, "Scheduled dispatcher", now);
    }
    return;
  }

  if (job.kind === "analytics-snapshot-sync" || job.kind === "autopilot-daily-planner") {
    safeLog("info", "Executed scheduled maintenance job", { kind: job.kind, workspaceId: job.workspace_id });
  }
}

export async function processDueJobs(db: DatabaseSync, limit = 10): Promise<{ processed: number; deadLettered: number }> {
  const now = new Date().toISOString();
  const rows = db
    .prepare(
      "SELECT id, workspace_id, kind, payload_json, attempts, max_attempts FROM background_jobs WHERE status = 'pending' AND run_at <= ? ORDER BY created_at ASC LIMIT ?",
    )
    .all(now, limit) as Array<{
    id: string;
    workspace_id: string | null;
    kind: string;
    payload_json: string;
    attempts: number;
    max_attempts: number;
  }>;

  let processed = 0;
  let deadLettered = 0;

  for (const job of rows) {
    db.prepare("UPDATE background_jobs SET status = 'running', attempts = attempts + 1, updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      job.id,
    );
    try {
      await executeJob(db, job);
      db.prepare("UPDATE background_jobs SET status = 'done', updated_at = ? WHERE id = ?").run(
        new Date().toISOString(),
        job.id,
      );
      processed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const nextAttempt = job.attempts + 1;
      const ts = new Date().toISOString();
      if (nextAttempt >= job.max_attempts) {
        db.prepare("UPDATE background_jobs SET status = 'dead', last_error = ?, updated_at = ? WHERE id = ?").run(
          msg,
          ts,
          job.id,
        );
        db.prepare(
          "INSERT INTO dead_letter_jobs (id, job_id, workspace_id, kind, payload_json, error_message, failed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(`dlq-${crypto.randomUUID()}`, job.id, job.workspace_id, job.kind, job.payload_json, msg, ts);
        deadLettered += 1;
      } else {
        const retryAt = new Date().toISOString();
        db.prepare("UPDATE background_jobs SET status = 'pending', last_error = ?, run_at = ?, updated_at = ? WHERE id = ?").run(
          msg,
          retryAt,
          ts,
          job.id,
        );
      }
    }
  }

  return { processed, deadLettered };
}
