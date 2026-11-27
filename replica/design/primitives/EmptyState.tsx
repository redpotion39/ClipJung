import * as React from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./Button";
import { cn } from "./index";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({ title, description, actionLabel, onAction, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <Inbox className="h-8 w-8 text-text-muted" aria-hidden="true" />
      <h3 className="mt-3 font-display text-base font-semibold text-text">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-text-muted">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" variant="secondary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export interface ErrorBannerProps {
  title: string;
  detail: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorBanner({ title, detail, onRetry, className }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger bg-surface-2 px-4 py-3",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-text">{title}</p>
          <p className="text-xs text-text-muted">{detail}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="danger" onClick={onRetry}>
          ลองใหม่
        </Button>
      )}
    </div>
  );
}
