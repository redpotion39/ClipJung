import * as React from "react";
import { ShieldAlert, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Button } from "./Button";
import { StatusBadge } from "./Badge";
import { cn } from "./index";

export type ConfirmState = "pending" | "yes" | "no" | "timeout";

export interface AgentConfirmationCardProps {
  toolName: string;
  summaryTh: string;
  scopeDetail: string;
  state: ConfirmState;
  remainingMinutes?: number;
  busy?: boolean;
  onApprove?: () => void;
  onDeny?: () => void;
}

export function AgentConfirmationCard({
  toolName,
  summaryTh,
  scopeDetail,
  state,
  remainingMinutes = 30,
  busy = false,
  onApprove,
  onDeny,
}: AgentConfirmationCardProps) {
  const borderClass =
    state === "pending"
      ? "border-warning"
      : state === "yes"
        ? "border-success"
        : state === "timeout"
          ? "border-danger"
          : "border-border";

  return (
    <section
      aria-live="polite"
      className={cn("rounded-lg border bg-surface-2 p-4 shadow-card space-y-3 max-w-lg", borderClass)}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-warning" aria-hidden="true" />
          <span className="font-mono text-xs font-medium text-text">{toolName}</span>
        </div>
        {state === "pending" && <StatusBadge tone="warning">รอการยืนยัน · {remainingMinutes} นาที</StatusBadge>}
        {state === "yes" && (
          <StatusBadge tone="success">
            <CheckCircle2 className="h-3 w-3 inline mr-1" aria-hidden="true" />
            ยืนยันแล้ว
          </StatusBadge>
        )}
        {state === "no" && (
          <StatusBadge tone="neutral">
            <XCircle className="h-3 w-3 inline mr-1" aria-hidden="true" />
            ยกเลิกแล้ว
          </StatusBadge>
        )}
        {state === "timeout" && (
          <StatusBadge tone="danger">
            <Clock className="h-3 w-3 inline mr-1" aria-hidden="true" />
            หมดเวลายืนยัน
          </StatusBadge>
        )}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-text">{summaryTh}</p>
        <p className="text-xs text-text-muted">{scopeDetail}</p>
      </div>
      {state === "pending" && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" disabled={busy} onClick={onDeny}>
            ยกเลิกคำสั่ง
          </Button>
          <Button variant="primary" size="sm" loading={busy} loadingLabel="กำลังดำเนินการ..." onClick={onApprove}>
            อนุมัติให้ทำรายการ
          </Button>
        </div>
      )}
    </section>
  );
}
