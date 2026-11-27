import readline from "node:readline";

const bridgeUrl = process.env.CLIPJUNG_MCP_BRIDGE_URL?.trim();
const bridgeToken = process.env.CLIPJUNG_MCP_TOKEN?.trim();

function writeRpc(payload: unknown): void {
  process.stdout.write(JSON.stringify(payload) + "\n");
}

async function handleRpc(line: string): Promise<void> {
  if (!line.trim()) return;
  let msg: { id?: string | number | null; method?: string; params?: Record<string, unknown> };
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  const id = msg.id ?? null;

  if (msg.method === "initialize") {
    writeRpc({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "clipjung-mcp", version: "1.0.0" },
      },
    });
    return;
  }

  if (msg.method === "notifications/initialized") {
    return;
  }

  if (msg.method === "tools/list") {
    if (!bridgeUrl || !bridgeToken) {
      writeRpc({ jsonrpc: "2.0", id, result: { tools: [] } });
      return;
    }
    const r = await fetch(`${bridgeUrl}/tools`, { headers: { "x-pdclip-token": bridgeToken } });
    const data = (await r.json()) as { tools: unknown[] };
    writeRpc({ jsonrpc: "2.0", id, result: { tools: data.tools } });
    return;
  }

  if (msg.method === "tools/call") {
    if (!bridgeUrl || !bridgeToken) {
      writeRpc({ jsonrpc: "2.0", id, error: { code: -32000, message: "Bridge not configured" } });
      return;
    }
    const r = await fetch(`${bridgeUrl}/call`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-pdclip-token": bridgeToken },
      body: JSON.stringify(msg.params ?? {}),
    });
    const data = await r.json();
    writeRpc({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: JSON.stringify(data) }] },
    });
    return;
  }

  if (id !== null) {
    writeRpc({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${msg.method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  void handleRpc(line);
});
