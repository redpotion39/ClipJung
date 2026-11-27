import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { HttpError, safeLog } from "./http-utils.js";

export type WorkspaceRole = "owner" | "admin" | "editor" | "viewer";
export type AccessRequirement = "read" | "write" | "admin" | "owner";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

const REQ_RANK: Record<AccessRequirement, number> = {
  read: 1,
  write: 2,
  admin: 3,
  owner: 4,
};

let warnedMissingEncKey = false;

export function getStorageRoot(): string {
  const root = process.env.CLIPJUNG_STORAGE_DIR
    ? path.resolve(process.env.CLIPJUNG_STORAGE_DIR)
    : path.resolve(process.cwd(), "storage");
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function resolveDbPath(overridePath?: string): string {
  if (overridePath) return overridePath;
  if (process.env.CLIPJUNG_DB_PATH) return path.resolve(process.env.CLIPJUNG_DB_PATH);
  return path.join(getStorageRoot(), "clipjung.db");
}

export function openDatabase(overridePath?: string): DatabaseSync {
  const dbPath = resolveDbPath(overridePath);
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec("PRAGMA foreign_keys = ON;");
  applySqliteMigrations(db);
  return db;
}

export function applySqliteMigrations(db: DatabaseSync): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
  const migDir = path.resolve(process.cwd(), "db", "migrations");
  const files = fs
    .readdirSync(migDir)
    .filter((f) => f.endsWith("_local_sqlite.sql"))
    .sort();

  const applied: string[] = [];
  for (const file of files) {
    const existing = db.prepare("SELECT name FROM _migrations WHERE name = ?").get(file) as
      | { name: string }
      | undefined;
    if (existing) continue;
    const sql = fs.readFileSync(path.join(migDir, file), "utf8");
    db.exec(sql);
    db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)").run(file, new Date().toISOString());
    applied.push(file);
  }
  return applied;
}

function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    return crypto.createHash("sha256").update(raw, "utf8").digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("ENCRYPTION_KEY environment variable is required in production");
  }
  if (!warnedMissingEncKey) {
    warnedMissingEncKey = true;
    safeLog("warn", "ENCRYPTION_KEY unset; using ephemeral development key derivation");
  }
  return crypto.createHash("sha256").update(`clipjung-dev-local-${process.cwd()}`).digest();
}

export function encryptSecret(plaintext: string): { ciphertext: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: enc.toString("base64"),
    iv: iv.toString("hex"),
    authTag: tag.toString("hex"),
  };
}

export function decryptSecret(ciphertext: string, ivHex: string, authTagHex: string): string {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const plain = Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]);
  return plain.toString("utf8");
}

/**
 * Single central workspace authorization function: answers whether `userId`
 * holds at least `required` permission on `workspaceId`.
 */
export function canUserAccessWorkspace(
  db: DatabaseSync,
  userId: string,
  workspaceId: string,
  required: AccessRequirement = "read",
): { allowed: boolean; role: WorkspaceRole | null } {
  const member = db
    .prepare("SELECT role FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as { role: WorkspaceRole } | undefined;

  if (member) {
    const allowed = ROLE_RANK[member.role] >= REQ_RANK[required];
    return { allowed, role: member.role };
  }

  const ws = db.prepare("SELECT owner_id FROM workspaces WHERE id = ?").get(workspaceId) as
    | { owner_id: string }
    | undefined;
  if (ws && ws.owner_id === userId) {
    return { allowed: true, role: "owner" };
  }

  return { allowed: false, role: null };
}

export function assertWorkspaceAccess(
  db: DatabaseSync,
  userId: string,
  workspaceId: string,
  required: AccessRequirement = "read",
): WorkspaceRole {
  const res = canUserAccessWorkspace(db, userId, workspaceId, required);
  if (!res.allowed || !res.role) {
    throw new HttpError(403, "Forbidden: you do not have permission on this workspace", "FORBIDDEN");
  }
  return res.role;
}
