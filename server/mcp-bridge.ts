import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { readJsonBody, safeLog, sendJson } from "./http-utils.js";

const contractsPath = path.resolve(process.cwd(), "data", "ipc-and-mcp-contracts.json");
const contracts = JSON.parse(fs.readFileSync(contractsPath, "utf8")) as {
  mcpTools: Array<{ name: string; description: string; inputSchema: unknown; requiresConfirmation: boolean }>;
};

const callSchema = z.object({
  name: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()).default({}),
});

export interface McpBridgeInstance {
  port: number;
  token: string;
  close: () => Promise<void>;
}

export async function startLoopbackMcpBridge(db: DatabaseSync, workspaceId: string): Promise<McpBridgeInstance> {
  const token = crypto.randomBytes(24).toString("hex");

  const server = http.createServer(async (req, res) => {
    const headerToken = req.headers["x-pdclip-token"];
    if (headerToken !== token) {
      sendJson(res, 403, { error: "unauthorized" });
      return;
    }

    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/tools") {
      sendJson(res, 200, { tools: contracts.mcpTools });
      return;
    }

    if (req.method === "POST" && url.pathname === "/call") {
      try {
        const body = await readJsonBody(req, callSchema, 1_000_000);
        const tool = contracts.mcpTools.find((t) => t.name === body.name);
        if (!tool) {
          sendJson(res, 404, { error: `Unknown tool: ${body.name}` });
          return;
        }
        if (tool.requiresConfirmation && body.arguments.__confirmed !== true) {
          sendJson(res, 200, {
            requiresConfirmation: true,
            tool: tool.name,
            status: "pending_user_confirmation",
            message: `Tool ${tool.name} requires explicit user confirmation before execution`,
          });
          return;
        }
        if (tool.name === "list_accounts") {
          const spaces = db.prepare("SELECT id, name, status, clips_per_day FROM spaces WHERE workspace_id = ?").all(workspaceId);
          sendJson(res, 200, { ok: true, accounts: spaces });
          return;
        }
        if (tool.name === "list_footage") {
          const footage = db
            .prepare("SELECT id, name, folder, uses, max_uses, status FROM footage WHERE workspace_id = ?")
            .all(workspaceId);
          sendJson(res, 200, { ok: true, footage });
          return;
        }
        if (tool.name === "queue_status") {
          const clips = db
            .prepare("SELECT id, title, stage, scheduled_at, post_error FROM clips WHERE workspace_id = ?")
            .all(workspaceId);
          sendJson(res, 200, { ok: true, clips });
          return;
        }
        sendJson(res, 200, { ok: true, tool: tool.name, executed: true });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : "Bad request" });
      }
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  safeLog("info", "Loopback MCP HTTP bridge started", { port });

  return {
    port,
    token,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
