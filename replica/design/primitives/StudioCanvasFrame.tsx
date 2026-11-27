import * as React from "react";
import { cn } from "./index";

export interface StudioCanvasFrameProps {
  headline: string;
  priceOriginal?: string;
  priceSale?: string;
  fomoText?: string;
  subtitlePreview?: string;
  showSafeZones?: boolean;
  className?: string;
}

export function StudioCanvasFrame({
  headline,
  priceOriginal,
  priceSale,
  fomoText,
  subtitlePreview,
  showSafeZones = true,
  className,
}: StudioCanvasFrameProps) {
  return (
    <div
      aria-label="ตัวอย่างเฟรมวิดีโอแนวตั้ง 1080x1920"
      className={cn(
        "relative w-full max-w-[340px] aspect-[9/16] overflow-hidden rounded-xl border border-border bg-bg shadow-modal select-none",
        className,
      )}
    >
      {showSafeZones && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-8 bottom-24 rounded-md border border-dashed border-border-input/50"
        />
      )}
      <div className="relative z-10 flex h-full flex-col justify-between p-5 text-center">
        <div className="mt-4 rounded-md bg-surface-2/90 px-3 py-2 shadow-card">
          <p className="font-display text-lg font-bold text-text leading-snug">{headline}</p>
        </div>

        <div className="my-auto flex flex-col items-center gap-3">
          <div className="flex h-36 w-36 items-center justify-center rounded-lg border border-border bg-surface text-xs text-text-muted">
            พื้นที่แสดงภาพสินค้า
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
            <p className="font-display text-sm font-semibold text-warning drop-shadow">{subtitlePreview}</p>
          )}
          {fomoText && (
            <div className="rounded-pill border border-border bg-surface-2/95 px-3 py-1.5 text-xs font-medium text-text">
              {fomoText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
