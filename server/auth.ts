import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { getStorageRoot } from "./db.js";
import {
  buildMagicLinkTemplate,
  buildResetPasswordTemplate,
  buildVerifyEmailTemplate,
  sendTransactionalEmail,
} from "./email.js";
import { buildSessionCookie, HttpError, parseCookies, readJsonBody, safeLog, sendJson, sendRedirect } from "./http-utils.js";
import { SlidingWindowLimiter } from "./rate-limit.js";
import { seedDemoDataset } from "./seed-data.js";

export const SESSION_COOKIE_NAME = "clipjung_session";
const SESSION_TTL_SEC = 7 * 24 * 60 * 60;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  emailVerifiedAt: string | null;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

function createSessionForUser(db: DatabaseSync, userId: string): { cookie: string; sessionId: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const sessionId = `ses-${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SEC * 1000).toISOString();

  db.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(sessionId, userId, hashToken(rawToken), expiresAt, now.toISOString());

  const secure = process.env.NODE_ENV === "production";
  return {
    sessionId,
    cookie: buildSessionCookie(SESSION_COOKIE_NAME, rawToken, SESSION_TTL_SEC, secure),
  };
}

function clearSessionCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production";
  return buildSessionCookie(SESSION_COOKIE_NAME, "", 0, secure);
}

export function authenticateRequest(db: DatabaseSync, req: IncomingMessage): AuthContext | null {
  const cookies = parseCookies(req);
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw) return null;

  const row = db
    .prepare(`
      SELECT s.id AS session_id, u.id AS user_id, u.email, u.name, u.email_verified_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?
    `)
    .get(hashToken(raw), new Date().toISOString()) as
    | { session_id: string; user_id: string; email: string; name: string; email_verified_at: string | null }
    | undefined;

  if (!row) return null;
  return {
    sessionId: row.session_id,
    user: {
      id: row.user_id,
      email: row.email,
      name: row.name,
      emailVerifiedAt: row.email_verified_at,
    },
  };
}

export function requireAuth(db: DatabaseSync, req: IncomingMessage): AuthContext {
  const ctx = authenticateRequest(db, req);
  if (!ctx) {
    throw new HttpError(401, "Authentication required", "UNAUTHORIZED");
  }
  return ctx;
}

export function listUserWorkspaces(db: DatabaseSync, userId: string) {
  return db
    .prepare(`
      SELECT w.id, w.name, w.plan, w.subscription_status, w.timezone, m.role
      FROM workspaces w
      JOIN workspace_members m ON m.workspace_id = w.id
      WHERE m.user_id = ?
      ORDER BY w.created_at ASC
    `)
    .all(userId) as Array<{
    id: string;
    name: string;
    plan: string;
    subscription_status: string;
    timezone: string;
    role: string;
  }>;
}

function createAuthToken(
  db: DatabaseSync,
  userId: string,
  kind: "verify_email" | "password_reset" | "magic_link",
  ttlMinutes: number,
): string {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
  db.prepare(
    "INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(`tok-${crypto.randomUUID()}`, userId, kind, hashToken(rawToken), expiresAt, now.toISOString());
  return rawToken;
}

function consumeAuthToken(db: DatabaseSync, rawToken: string, kind: "verify_email" | "password_reset" | "magic_link"): string {
  const now = new Date().toISOString();
  const row = db
    .prepare("SELECT id, user_id FROM auth_tokens WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashToken(rawToken), kind, now) as { id: string; user_id: string } | undefined;
  if (!row) {
    throw new HttpError(400, "Invalid or expired verification token", "INVALID_TOKEN");
  }
  db.prepare("UPDATE auth_tokens SET used_at = ? WHERE id = ?").run(now, row.id);
  return row.user_id;
}

const signupSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120),
  workspaceName: z.string().min(1).max(120).optional(),
});

const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(1).max(128),
});

const tokenSchema = z.object({
  token: z.string().min(8).max(256),
});

const emailOnlySchema = z.object({
  email: z.string().email().max(200),
});

const resetPasswordSchema = z.object({
  token: z.string().min(8).max(256),
  newPassword: z.string().min(8).max(128),
});

export async function handleAuthRoute(
  method: string,
  pathname: string,
  req: IncomingMessage,
  res: ServerResponse,
  db: DatabaseSync,
  limiter: SlidingWindowLimiter,
  clientIp: string,
): Promise<boolean> {
  const baseUrl = process.env.APP_BASE_URL?.trim() || "http://localhost:5173";

  const enforceLimit = (bucket: string, maxReq = 12) => {
    const check = limiter.check(`auth:${bucket}:${clientIp}`, maxReq, 60_000);
    if (!check.allowed) {
      res.setHeader("Retry-After", String(check.retryAfterSec));
      throw new HttpError(429, "Too many requests; please try again shortly", "RATE_LIMITED");
    }
  };

  if (method === "POST" && pathname === "/api/auth/signup") {
    enforceLimit("signup", 10);
    const body = await readJsonBody(req, signupSchema);
    const email = body.email.trim().toLowerCase();
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    if (existing) {
      throw new HttpError(409, "An account with this email already exists", "EMAIL_EXISTS");
    }

    const now = new Date().toISOString();
    const userId = `usr-${crypto.randomUUID()}`;
    const wsId = `ws-${crypto.randomUUID()}`;
    const wsName = body.workspaceName?.trim() || `${body.name.trim()} Workspace`;

    db.exec("BEGIN");
    try {
      db.prepare(
        "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(userId, email, hashPassword(body.password), body.name.trim(), now, now);

      db.prepare(
        "INSERT INTO workspaces (id, owner_id, name, plan, subscription_status, timezone, created_at, updated_at) VALUES (?, ?, ?, 'free', 'inactive', 'Asia/Bangkok', ?, ?)",
      ).run(wsId, userId, wsName, now, now);

      db.prepare(
        "INSERT INTO workspace_members (workspace_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)",
      ).run(wsId, userId, now);

      db.prepare("INSERT INTO kv (workspace_id, key, value_json, updated_at) VALUES (?, 'settings', ?, ?)").run(
        wsId,
        JSON.stringify({
          llmProvider: "claude_cli",
          ttsProvider: "elevenlabs",
          ttsVoiceName: "Thai Neutral Narration (BYOK)",
          parallelWorkers: 2,
          mascotEnabled: false,
          claudeCliDetected: true,
          claudeQuota5h: 0,
          claudeQuota7d: 0,
        }),
        now,
      );
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const verifyToken = createAuthToken(db, userId, "verify_email", 24 * 60);
    const tpl = buildVerifyEmailTemplate(`${baseUrl}/settings?verifyToken=${encodeURIComponent(verifyToken)}`);
    await sendTransactionalEmail({ to: email, tag: "verify_email", ...tpl });

    const { cookie } = createSessionForUser(db, userId);
    sendJson(
      res,
      201,
      {
        user: { id: userId, email, name: body.name.trim(), emailVerifiedAt: null },
        workspaces: listUserWorkspaces(db, userId),
        verificationSent: true,
      },
      { "Set-Cookie": cookie },
    );
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/verify-email") {
    enforceLimit("verify", 20);
    const body = await readJsonBody(req, tokenSchema);
    const userId = consumeAuthToken(db, body.token, "verify_email");
    const now = new Date().toISOString();
    db.prepare("UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?").run(now, now, userId);
    sendJson(res, 200, { ok: true, emailVerifiedAt: now });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    enforceLimit("login", 15);
    const body = await readJsonBody(req, loginSchema);
    const email = body.email.trim().toLowerCase();
    const user = db
      .prepare("SELECT id, email, name, password_hash, email_verified_at FROM users WHERE email = ?")
      .get(email) as
      | { id: string; email: string; name: string; password_hash: string; email_verified_at: string | null }
      | undefined;

    if (!user || !verifyPassword(body.password, user.password_hash)) {
      throw new HttpError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    const { cookie } = createSessionForUser(db, user.id);
    sendJson(
      res,
      200,
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerifiedAt: user.email_verified_at,
        },
        workspaces: listUserWorkspaces(db, user.id),
      },
      { "Set-Cookie": cookie },
    );
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/demo-login") {
    if (process.env.NODE_ENV === "production") {
      throw new HttpError(404, "Not found", "NOT_FOUND");
    }
    const seeded = seedDemoDataset(db);
    const user = db.prepare("SELECT id, email, name, email_verified_at FROM users WHERE id = ?").get(seeded.userId) as {
      id: string;
      email: string;
      name: string;
      email_verified_at: string | null;
    };
    const { cookie } = createSessionForUser(db, user.id);
    sendJson(
      res,
      200,
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerifiedAt: user.email_verified_at,
        },
        workspaces: listUserWorkspaces(db, user.id),
      },
      { "Set-Cookie": cookie },
    );
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/forgot-password") {
    enforceLimit("forgot", 8);
    const body = await readJsonBody(req, emailOnlySchema);
    const email = body.email.trim().toLowerCase();
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    if (user) {
      const token = createAuthToken(db, user.id, "password_reset", 30);
      const tpl = buildResetPasswordTemplate(`${baseUrl}/settings?resetToken=${encodeURIComponent(token)}`);
      await sendTransactionalEmail({ to: email, tag: "password_reset", ...tpl });
    }
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/reset-password") {
    enforceLimit("reset", 10);
    const body = await readJsonBody(req, resetPasswordSchema);
    const userId = consumeAuthToken(db, body.token, "password_reset");
    const now = new Date().toISOString();
    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(
      hashPassword(body.newPassword),
      now,
      userId,
    );
    db.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(now, userId);
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/magic-link") {
    enforceLimit("magic", 8);
    const body = await readJsonBody(req, emailOnlySchema);
    const email = body.email.trim().toLowerCase();
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    if (user) {
      const token = createAuthToken(db, user.id, "magic_link", 15);
      const tpl = buildMagicLinkTemplate(`${baseUrl}/settings?magicToken=${encodeURIComponent(token)}`);
      await sendTransactionalEmail({ to: email, tag: "magic_link", ...tpl });
    }
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/magic-link/verify") {
    enforceLimit("magic-verify", 15);
    const body = await readJsonBody(req, tokenSchema);
    const userId = consumeAuthToken(db, body.token, "magic_link");
    const now = new Date().toISOString();
    db.prepare("UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?").run(
      now,
      now,
      userId,
    );
    const user = db.prepare("SELECT id, email, name, email_verified_at FROM users WHERE id = ?").get(userId) as {
      id: string;
      email: string;
      name: string;
      email_verified_at: string | null;
    };
    const { cookie } = createSessionForUser(db, userId);
    sendJson(
      res,
      200,
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerifiedAt: user.email_verified_at,
        },
        workspaces: listUserWorkspaces(db, userId),
      },
      { "Set-Cookie": cookie },
    );
    return true;
  }

  if (method === "GET" && pathname === "/api/auth/google/start") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      throw new HttpError(
        503,
        "Google OAuth is not configured; set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local",
        "OAUTH_NOT_CONFIGURED",
      );
    }
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const state = crypto.randomBytes(16).toString("hex");
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
    });
    sendRedirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    return true;
  }

  if (method === "GET" && pathname === "/api/auth/google/callback") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      throw new HttpError(503, "Google OAuth credentials missing in .env.local", "OAUTH_NOT_CONFIGURED");
    }
    const url = new URL(req.url || "/", baseUrl);
    const code = url.searchParams.get("code");
    if (!code) {
      throw new HttpError(400, "Missing OAuth authorization code", "MISSING_CODE");
    }
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      throw new HttpError(502, "Failed to exchange Google OAuth token", "OAUTH_EXCHANGE_FAILED");
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token ?? ""}` },
    });
    if (!profileRes.ok) {
      throw new HttpError(502, "Failed to fetch Google user profile", "OAUTH_PROFILE_FAILED");
    }
    const profile = (await profileRes.json()) as { email?: string; name?: string };
    if (!profile.email) {
      throw new HttpError(400, "Google account has no verified email", "NO_EMAIL");
    }
    const email = profile.email.toLowerCase();
    const now = new Date().toISOString();
    let existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
    if (!existing) {
      const userId = `usr-${crypto.randomUUID()}`;
      const wsId = `ws-${crypto.randomUUID()}`;
      db.prepare(
        "INSERT INTO users (id, email, password_hash, name, email_verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).run(userId, email, hashPassword(crypto.randomBytes(24).toString("hex")), profile.name || email, now, now, now);
      db.prepare(
        "INSERT INTO workspaces (id, owner_id, name, plan, subscription_status, timezone, created_at, updated_at) VALUES (?, ?, ?, 'free', 'inactive', 'Asia/Bangkok', ?, ?)",
      ).run(wsId, userId, `${profile.name || "Creator"} Workspace`, now, now);
      db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)").run(
        wsId,
        userId,
        now,
      );
      existing = { id: userId };
    }
    const { cookie } = createSessionForUser(db, existing.id);
    res.setHeader("Set-Cookie", cookie);
    sendRedirect(res, `${baseUrl}/`);
    return true;
  }

  if (method === "GET" && pathname === "/api/auth/me") {
    const auth = authenticateRequest(db, req);
    if (!auth) {
      sendJson(res, 200, { authenticated: false, user: null, workspaces: [] });
      return true;
    }
    sendJson(res, 200, {
      authenticated: true,
      user: auth.user,
      workspaces: listUserWorkspaces(db, auth.user.id),
    });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    const auth = authenticateRequest(db, req);
    if (auth) {
      db.prepare("UPDATE sessions SET revoked_at = ? WHERE id = ?").run(new Date().toISOString(), auth.sessionId);
    }
    sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookieHeader() });
    return true;
  }

  if (method === "POST" && pathname === "/api/auth/logout-all") {
    const auth = requireAuth(db, req);
    db.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL").run(
      new Date().toISOString(),
      auth.user.id,
    );
    sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookieHeader() });
    return true;
  }

  if (method === "DELETE" && pathname === "/api/auth/account") {
    const auth = requireAuth(db, req);
    const ownedWorkspaces = db
      .prepare("SELECT id FROM workspaces WHERE owner_id = ?")
      .all(auth.user.id) as Array<{ id: string }>;
    const renderPaths: string[] = [];
    for (const ws of ownedWorkspaces) {
      const clips = db
        .prepare("SELECT local_video_path FROM clips WHERE workspace_id = ? AND local_video_path IS NOT NULL")
        .all(ws.id) as Array<{ local_video_path: string }>;
      for (const c of clips) renderPaths.push(c.local_video_path);
    }

    db.exec("BEGIN");
    try {
      for (const ws of ownedWorkspaces) {
        db.prepare("DELETE FROM workspaces WHERE id = ?").run(ws.id);
      }
      db.prepare("DELETE FROM users WHERE id = ?").run(auth.user.id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const storageRoot = path.resolve(getStorageRoot());
    for (const rp of renderPaths) {
      try {
        const resolved = path.resolve(rp);
        if (resolved.startsWith(storageRoot) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      } catch {
        // best-effort artifact cleanup
      }
    }
    safeLog("info", "Deleted user account and owned workspaces", { userId: auth.user.id });
    sendJson(res, 200, { ok: true, deleted: true }, { "Set-Cookie": clearSessionCookieHeader() });
    return true;
  }

  return false;
}
