import * as React from "react";
import { Bot, Send, X } from "lucide-react";
import { AgentConfirmationCard, Button, TextInput } from "@primitives";
import { useAppData } from "@/lib/data-layer";

export function AgentChatDrawer() {
  const { store, agentDrawerOpen, setAgentDrawerOpen, sendAgentMessage, resolveConfirmation } = useAppData();
  const [prompt, setPrompt] = React.useState("");

  React.useEffect(() => {
    if (!agentDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAgentDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [agentDrawerOpen, setAgentDrawerOpen]);

  if (!agentDrawerOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const val = prompt;
    setPrompt("");
    await sendAgentMessage(val);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-bg/75"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setAgentDrawerOpen(false);
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="หน้าต่าง Agent Chat"
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-modal"
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-text">Agent Chat · MCP (14 Tools)</h2>
          </div>
          <button
            type="button"
            aria-label="ปิด Agent Chat"
            onClick={() => setAgentDrawerOpen(false)}
            className="rounded-sm p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {store.agentMessages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "flex justify-end" : "space-y-2"}>
              <div
                className={
                  m.role === "user"
                    ? "max-w-[85%] rounded-lg bg-accent px-3.5 py-2 text-sm text-on-accent"
                    : "rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text"
                }
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
              </div>
              {m.confirmation && (
                <AgentConfirmationCard
                  toolName={m.confirmation.toolName}
                  summaryTh={m.confirmation.summaryTh}
                  scopeDetail={m.confirmation.scopeDetail}
                  state={m.confirmation.state}
                  onApprove={() => resolveConfirmation(m.id, true)}
                  onDeny={() => resolveConfirmation(m.id, false)}
                />
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-border p-3 flex items-end gap-2">
          <div className="flex-1">
            <TextInput
              aria-label="ส่งคำสั่งให้ Agent Chat"
              placeholder="พิมพ์คำสั่ง เช่น จัดคิวโพสต์คลิปที่รอตรวจ..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>
          <Button type="submit" size="md" aria-label="ส่งคำสั่ง">
            <Send className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </aside>
    </div>
  );
}
