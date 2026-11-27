import * as React from "react";
import { cn } from "./index";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-text-muted border-border",
  accent: "bg-surface-3 text-accent border-border-input",
  success: "bg-surface-2 text-success border-success/40",
  warning: "bg-surface-2 text-warning border-warning/40",
  danger: "bg-surface-2 text-danger border-danger/40",
};

const dotStyles: Record<BadgeTone, string> = {
  neutral: "bg-text-muted",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  pulse?: boolean;
}

export function StatusBadge({ tone = "neutral", pulse = false, className, children, ...rest }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-medium",
        toneStyles[tone],
        className,
      )}
      {...rest}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-pill", dotStyles[tone], pulse && "animate-pulse")}
        aria-hidden="true"
      />
      <span>{children}</span>
    </span>
  );
}
