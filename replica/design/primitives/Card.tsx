import * as React from "react";
import { cn } from "./index";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
}

export function Card({ elevated = false, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border shadow-card p-4",
        elevated ? "bg-surface-2" : "bg-surface",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface KpiCardProps {
  label: string;
  value: string;
  delta?: string;
  tone?: "neutral" | "success" | "warning" | "danger";
  loading?: boolean;
}

const deltaTone: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  neutral: "text-text-muted",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export function KpiCard({ label, value, delta, tone = "neutral", loading = false }: KpiCardProps) {
  if (loading) {
    return (
      <Card aria-busy="true" className="space-y-3">
        <div className="h-3 w-24 rounded-sm bg-surface-3 animate-pulse" />
        <div className="h-8 w-32 rounded-sm bg-surface-3 animate-pulse" />
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      <span className="font-display text-xl font-bold text-text tabular-nums">{value}</span>
      {delta && <span className={cn("text-xs tabular-nums", deltaTone[tone])}>{delta}</span>}
    </Card>
  );
}
