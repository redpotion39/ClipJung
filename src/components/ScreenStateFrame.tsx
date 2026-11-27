import * as React from "react";
import { ShieldBan } from "lucide-react";
import { Card, EmptyState, ErrorBanner } from "@primitives";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";

export interface ScreenStateFrameProps {
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  forceEmpty?: boolean;
  children: React.ReactNode;
}

export function ScreenStateFrame({
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  forceEmpty = false,
  children,
}: ScreenStateFrameProps) {
  const uiState = useEffectiveUiState();
  const { setPreviewState } = useAppData();

  if (uiState === "loading") {
    return (
      <div aria-busy="true" aria-label="กำลังโหลดข้อมูล" className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <Card key={n} className="space-y-3">
            <div className="h-4 w-28 rounded-sm bg-surface-3 animate-pulse" />
            <div className="h-8 w-40 rounded-sm bg-surface-3 animate-pulse" />
            <div className="h-3 w-full rounded-sm bg-surface-3 animate-pulse" />
          </Card>
        ))}
      </div>
    );
  }

  if (uiState === "error") {
    return (
      <ErrorBanner
        title="ไม่สามารถดึงข้อมูลจาก Data Layer ได้ชั่วคราว"
        detail="จำลองสถานะ error ตามข้อกำหนดการทดสอบ (กดลองใหม่เพื่อกลับสู่โหมดปกติ)"
        onRetry={() => setPreviewState("filled")}
      />
    );
  }

  if (uiState === "noperm") {
    return (
      <Card className="flex flex-col items-center justify-center py-10 text-center">
        <ShieldBan className="h-8 w-8 text-warning" aria-hidden="true" />
        <h2 className="mt-3 font-display text-base font-semibold text-text">ไม่มีสิทธิ์เข้าถึงพื้นที่ทำงานนี้</h2>
        <p className="mt-1 max-w-md text-sm text-text-muted">
          บัญชีของคุณถูกจำกัดสิทธิ์ไว้ในบทบาท Viewer หากต้องการแก้ไขหรือสั่งเรนเดอร์ กรุณาติดต่อเจ้าของ Workspace
        </p>
      </Card>
    );
  }

  if (uiState === "empty" || forceEmpty) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction ?? (() => setPreviewState("filled"))}
      />
    );
  }

  return <>{children}</>;
}
