import * as React from "react";
import { Bot, Send, ShieldAlert, Terminal } from "lucide-react";
import { AgentConfirmationCard, Button, Card, StatusBadge, TextInput } from "@primitives";
import mcpContracts from "@data/ipc-and-mcp-contracts.json";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";

const LONG_AGENT_PROMPT =
  "คำสั่งทดสอบยาวพิเศษเกินหกสิบตัวอักษรเพื่อตรวจสอบการตัดข้อความในกล่องสนทนา Agent Chat และการแสดงผลการ์ดยืนยันคำสั่ง MCP";

export function AgentScreen() {
  const { store, sendAgentMessage, resolveConfirmation } = useAppData();
  const uiState = useEffectiveUiState();
  const [prompt, setPrompt] = React.useState("");

  const mutationTools = mcpContracts.mcpTools.filter((t) => t.requiresConfirmation);
  const readTools = mcpContracts.mcpTools.filter((t) => !t.requiresConfirmation);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const val = prompt;
    setPrompt("");
    await sendAgentMessage(val);
  };

  return (
    <AppShell
      title="Agent Chat & Local MCP Bridge (S-10)"
      subtitle="Claude Code CLI · JSON-RPC 2025-06-18 · 14 Tools (9 Read-Only + 5 Confirmation Gates)"
    >
      <ScreenStateFrame
        emptyTitle="ยังไม่มีประวัติการสนทนากับ Agent"
        emptyDescription="ส่งคำสั่งภาษาไทยเพื่อตรวจสอบคลังฟุตเทจ คิวโพสต์ หรือสั่งตัดคลิปผ่าน MCP"
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="flex flex-col gap-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-accent" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-text">ห้องสนทนา Agent</h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => sendAgentMessage("เช็กสถานะคิวและฟุตเทจ")}>
                  เช็กสถานะคิวและฟุตเทจ
                </Button>
                <Button size="sm" variant="secondary" onClick={() => sendAgentMessage("จัดตารางโพสต์คลิปรอตรวจ")}>
                  จัดตารางโพสต์คลิปรอตรวจ
                </Button>
              </div>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {store.agentMessages.map((msg, idx) => {
                const body = uiState === "long" && idx === 0 ? LONG_AGENT_PROMPT : msg.body;
                return (
                  <div key={msg.id} className={msg.role === "user" ? "flex justify-end" : "space-y-2"}>
                    <div
                      className={
                        msg.role === "user"
                          ? "max-w-[85%] rounded-lg bg-accent px-3.5 py-2.5 text-sm text-on-accent"
                          : "rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text"
                      }
                    >
                      <p className="whitespace-pre-wrap break-words">{body}</p>
                    </div>
                    {msg.confirmation && (
                      <AgentConfirmationCard
                        toolName={msg.confirmation.toolName}
                        summaryTh={msg.confirmation.summaryTh}
                        scopeDetail={msg.confirmation.scopeDetail}
                        state={msg.confirmation.state}
                        onApprove={() => resolveConfirmation(msg.id, true)}
                        onDeny={() => resolveConfirmation(msg.id, false)}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-border pt-3">
              <div className="flex-1 min-w-0">
                <TextInput
                  label="ส่งคำสั่งถึง Agent"
                  placeholder="พิมพ์คำสั่ง เช่น จัดตารางโพสต์คลิปรอตรวจ..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>
              <Button type="submit" size="md" aria-label="ส่งข้อความถึง Agent">
                <Send className="h-4 w-4" aria-hidden="true" />
                ส่งคำสั่ง
              </Button>
            </form>
          </Card>

          <aside className="space-y-4 min-w-0">
            <Card elevated className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-text">
                <Terminal className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Loopback MCP Bridge</span>
              </div>
              <p className="font-mono text-text-muted break-all">
                Bind: {mcpContracts.agentHttpBridge.bindHost} · Header: {mcpContracts.agentHttpBridge.authHeader}
              </p>
              <p className="text-text-muted">
                Protocol: {mcpContracts.stdioMcpServer.protocolVersion} · Confirm Timeout:{" "}
                {Math.round(mcpContracts.confirmationTimeoutMs / 60000)} นาที
              </p>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-text">
                  5 Mutation Tools (ต้องยืนยัน)
                </h2>
              </div>
              <ul className="space-y-2">
                {mutationTools.map((tool) => (
                  <li key={tool.name} className="rounded-md border border-border bg-surface-2 p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-text">{tool.name}</span>
                      <StatusBadge tone="warning">Confirm Gate</StatusBadge>
                    </div>
                    <p className="text-text-muted break-words">{tool.confirmationRule ?? tool.description}</p>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-text">9 Read-Only Tools</h2>
              <ul className="space-y-1.5">
                {readTools.map((tool) => (
                  <li
                    key={tool.name}
                    className="flex items-center justify-between gap-2 rounded-sm border border-border bg-surface-2 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono text-text truncate">{tool.name}</span>
                    <StatusBadge tone="neutral">Read</StatusBadge>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </div>
      </ScreenStateFrame>
    </AppShell>
  );
}
