import * as React from "react";
import { cn } from "./index";

export interface SwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  description?: string;
  onChange: (next: boolean) => void;
}

export function Switch({ label, checked, disabled = false, description, onChange }: SwitchProps) {
  const id = React.useId();
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col">
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
        {description && <span className="text-xs text-text-muted">{description}</span>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-pill border transition-colors duration-fast",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "disabled:cursor-not-allowed disabled:opacity-45",
          checked ? "bg-success border-success" : "bg-surface-3 border-border-input",
        )}
      >
        <span
          className={cn(
            "pointer-events-none block h-4 w-4 rounded-pill transition-transform duration-fast",
            checked ? "translate-x-5 bg-on-success" : "translate-x-1 bg-text",
          )}
        />
      </button>
    </div>
  );
}
