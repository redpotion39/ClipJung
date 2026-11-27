import path from "node:path";
import { z } from "zod";
import { ALLOWED_IPC_CHANNELS } from "./preload.js";

export const ELECTRON_HARDENED_WINDOW_OPTIONS = {
  webPreferences: {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
  },
} as const;

export function isPathWithinAllowlist(candidatePath: string, allowedRoots: string[]): boolean {
  const resolvedCandidate = path.resolve(candidatePath);
  return allowedRoots.some((root) => {
    const resolvedRoot = path.resolve(root);
    return (
      resolvedCandidate === resolvedRoot ||
      resolvedCandidate.startsWith(resolvedRoot + path.sep)
    );
  });
}

const ipcArgSchema = z.object({
  channel: z.enum(ALLOWED_IPC_CHANNELS),
  payload: z.record(z.string(), z.unknown()),
});

export function validateIpcCall(channel: string, payload: unknown): { channel: string; payload: Record<string, unknown> } {
  return ipcArgSchema.parse({ channel, payload });
}
