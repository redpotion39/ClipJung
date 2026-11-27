import type { CSSProperties } from "react";
import { cn } from "./index";

export interface StudioCanvasFrameProps {
  headline: string;
  priceOriginal?: string;
  priceSale?: string;
  fomoText?: string;
  subtitlePreview?: string;
  showSafeZones?: boolean;
  presetLabel?: string;
  lookLabel?: string;
  fontLabel?: string;
  fxFlags?: string[];
  filterStyle?: CSSProperties;
  className?: string;
}

export function StudioCanvasFrame({
  headline,
  priceOriginal,
  priceSale,
  fomoText,
  subtitlePreview,
  showSafeZones = true,
  presetLabel,
  lookLabel,
  fontLabel,
  fxFlags,
  filterStyle,
  className,
}: StudioCanvasFrameProps) {
  return (
    <div className={cn("w-full max-w-[340px] space-y-2.5", className)}>
      {(presetLabel || lookLabel || fontLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {presetLabel && (
            <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-text-muted">
              {presetLabel}
            </span>
          )}
          {lookLabel && (
            <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-text-muted">
              {lookLabel}
            </span>
          )}
          {fontLabel && (
            <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-text-muted">
              {fontLabel}
            </span>
          )}
        </div>
      )}

      <div
        aria-label="ตัวอย่างเฟรมวิดีโอแนวตั้ง 1080x1920"
        className="relative w-full aspect-[9/16] overflow-hidden rounded-xl border border-border bg-bg shadow-modal select-none"
      >
        <div
          aria-hidden="true"
          style={filterStyle}
          className="pointer-events-none absolute inset-0 bg-surface/60"
        />
        {showSafeZones && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-8 bottom-24 z-10 rounded-md border border-dashed border-border-input/50"
          />
        )}
        <div className="relative z-20 flex h-full flex-col justify-between p-5 text-center">
          <div className="mt-4 space-y-2">
            {fxFlags && fxFlags.includes("marquee") && (
              <div className="rounded-sm border border-border bg-surface-2/90 px-2 py-0.5 text-[10px] font-medium text-accent truncate">
                ป้ายวิ่งโปรโมชัน · พร้อมแสดงผลในคลิป
              </div>
            )}
            <div className="rounded-md bg-surface-2/90 px-3 py-2 shadow-card">
              <p className="font-display text-lg font-bold text-text leading-snug break-words">{headline}</p>
            </div>
          </div>

          <div className="my-auto flex flex-col items-center gap-3">
            <div
              style={filterStyle}
              className="flex h-36 w-36 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface text-xs text-text-muted"
            >
              <span>พื้นที่แสดงภาพสินค้า</span>
              {fxFlags && fxFlags.length > 0 && (
                <span className="px-2 text-[10px] font-mono text-text-muted">FX: {fxFlags.join(", ")}</span>
              )}
            </div>
            {(priceSale || priceOriginal) && (
              <div className="inline-flex items-baseline gap-2 rounded-pill bg-accent px-3.5 py-1 text-on-accent shadow-card">
                {priceOriginal && <span className="text-xs line-through opacity-70 tabular-nums">{priceOriginal}</span>}
                {priceSale && <span className="font-display text-base font-bold tabular-nums">{priceSale}</span>}
              </div>
            )}
          </div>

          <div className="mb-3 space-y-2">
            {subtitlePreview && (
              <p className="font-display text-sm font-semibold text-warning drop-shadow break-words">{subtitlePreview}</p>
            )}
            {fomoText && (
              <div className="rounded-pill border border-border bg-surface-2/95 px-3 py-1.5 text-xs font-medium text-text break-words">
                {fomoText}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
