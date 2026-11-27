import * as React from "react";
import { cn } from "./index";

export interface ProgressBarProps {
  label: string;
  percent: number;
  resetText?: string;
  className?: string;
}

export function QuotaMeter({ label, percent, resetText, className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const barTone = clamped >= 90 ? "bg-danger" : clamped >= 70 ? "bg-warning" : "bg-accent";
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-text">{label}</span>
        <span className="font-mono text-text-muted tabular-nums">
          {clamped}%{resetText ? ` · ${resetText}` : ""}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-2 w-full overflow-hidden rounded-pill bg-surface-3"
      >
        <div className={cn("h-full rounded-pill transition-all duration-base", barTone)} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
