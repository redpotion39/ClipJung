import * as React from "react";
import { cn } from "./index";

export interface RangeSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (next: number) => void;
  className?: string;
}

export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue = 0,
  unit = "",
  disabled = false,
  onChange,
  className,
}: RangeSliderProps) {
  const id = React.useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-medium text-text">
          {label}
        </label>
        <span className="font-mono text-text-muted tabular-nums">
          {value > 0 && min < 0 ? `+${value}` : value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={`${value}${unit}`}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => !disabled && onChange(defaultValue)}
        className="h-2 w-full cursor-pointer appearance-none rounded-pill bg-surface-3 accent-accent disabled:cursor-not-allowed disabled:opacity-45"
      />
    </div>
  );
}
