import { z } from "zod";

export const ALLOWED_IPC_CHANNELS = [
  "snapshot",
  "acc:add",
  "acc:cfg",
  "cut:run",
  "studio:render",
  "queue:list",
  "phone:status",
] as const;

export type AllowedIpcChannel = (typeof ALLOWED_IPC_CHANNELS)[number];

export const ipcBridgeSchema = z.object({
  channel: z.enum(ALLOWED_IPC_CHANNELS),
  payload: z.record(z.string(), z.unknown()).default({}),
});

export interface ClipJungPreloadApi {
  invoke: (channel: AllowedIpcChannel, payload?: Record<string, unknown>) => Promise<unknown>;
  platform: string;
}

export function createPreloadBridge(
  ipcInvoke: (channel: string, payload: unknown) => Promise<unknown>,
  platform = process.platform,
): ClipJungPreloadApi {
  return {
    platform,
    invoke: async (channel, payload = {}) => {
      const parsed = ipcBridgeSchema.parse({ channel, payload });
      return ipcInvoke(parsed.channel, parsed.payload);
    },
  };
}
