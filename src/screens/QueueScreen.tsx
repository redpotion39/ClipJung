import * as React from "react";
import { CalendarClock, ExternalLink, RefreshCw, Send, Undo2 } from "lucide-react";
import { Button, Card, ErrorBanner, SegmentedControl, StatusBadge } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { SocialPlatform } from "@/types/domain";

const PLATFORMS: Array<"all" | SocialPlatform> = ["all", "tiktok", "youtube", "facebook", "instagram", "x"];

function formatBangkokTime(iso?: string): string {
  if (!iso) return "รอจัดช่วงเวลา";
  try {
    return new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const LONG_QUEUE_TITLE =
  "คลิปในคิวเผยแพร่ชื่อยาวพิเศษมากกว่าหกสิบตัวอักษรสำหรับทดสอบตารางเวลาและแถวรายการบนความกว้าง 390px";

export function QueueScreen() {
  const { store, postClipNow, retryClipPublish, cancelClipSchedule, transitionClipStage } = useAppData();
  const uiState = useEffectiveUiState();

  const [stageTab, setStageTab] = React.useState<"scheduled" | "review" | "posted" | "all">("scheduled");
  const [platformFilter, setPlatformFilter] = React.useState<"all" | SocialPlatform>("all");

  const errorClip = store.clips.find((c) => Boolean(c.postError));

  const visibleClips = React.useMemo(() => {
    return store.clips.filter((c) => {
      if (stageTab === "all") {
        if (!["scheduled", "review", "posted"].includes(c.stage)) return false;
      } else if (c.stage !== stageTab) {
        return false;
      }
      if (platformFilter !== "all" && !c.platforms.includes(platformFilter)) return false;
      return true;
    });
  }, [platformFilter, stageTab, store.clips]);

  return (
    <AppShell
      title="คิวเผยแพร่โซเชียล (S-07)"
      subtitle="เวลา Asia/Bangkok (UTC+7) · บังคับล็อกช่วงเวลาไม่ซ้ำต่อแพลตฟอร์มและ Idempotency Key"
    >
      <div className="space-y-4">
        <Card elevated className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-text">
            <CalendarClock className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Timezone มาตรฐาน: {store.timezone} · ส่งออกผ่าน Official OAuth API เท่านั้น</span>
          </div>
          <StatusBadge tone="accent">Unique Slot Guard: ON</StatusBadge>
        </Card>

        {errorClip && (
          <ErrorBanner
            title={`พบคิวโพสต์ติดปัญหา: ${errorClip.title}`}
            detail={errorClip.postError ?? "OAuth token หมดอายุชั่วคราว"}
            onRetry={() => retryClipPublish(errorClip.id)}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="overflow-x-auto max-w-full">
            <SegmentedControl
              label="กรองสถานะในคิวเผยแพร่"
              value={stageTab}
              onChange={setStageTab}
              options={[
                { value: "scheduled", label: "ตั้งเวลาแล้ว" },
                { value: "review", label: "รอจัดคิว" },
                { value: "posted", label: "โพสต์แล้ว" },
                { value: "all", label: "ทั้งหมด" },
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PLATFORMS.map((pf) => (
              <Button
                key={pf}
                size="sm"
                variant={platformFilter === pf ? "primary" : "secondary"}
                onClick={() => setPlatformFilter(pf)}
              >
                {pf === "all" ? "ทุกแพลตฟอร์ม" : pf.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>

        <ScreenStateFrame
          emptyTitle="ไม่มีรายการในคิวเผยแพร่"
          emptyDescription="อนุมัติคลิปจากหน้าคลังคลิปเพื่อจัดลงช่วงเวลาโพสต์ถัดไป"
          forceEmpty={uiState === "filled" && visibleClips.length === 0}
        >
          <ul className="space-y-3">
            {visibleClips.map((clip, idx) => {
              const spaceName = store.spaces.find((s) => s.id === clip.spaceId)?.name ?? clip.spaceId;
              const title = uiState === "long" && idx === 0 ? LONG_QUEUE_TITLE : clip.title;
              return (
                <li key={clip.id}>
                  <Card className="flex flex-col justify-between gap-3 md:flex-row md:items-center min-w-0">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          tone={clip.postError ? "danger" : clip.stage === "posted" ? "success" : clip.stage === "scheduled" ? "accent" : "warning"}
                        >
                          {clip.stage}
                        </StatusBadge>
                        <span className="font-mono text-xs text-text-muted tabular-nums">
                          {formatBangkokTime(clip.postedAt ?? clip.scheduledAt)}
                        </span>
                        <span className="text-xs text-text-muted">· {spaceName}</span>
                      </div>
                      <h2 className="font-display text-sm font-semibold text-text break-words">{title}</h2>
                      <p className="text-xs text-text-muted break-words">{clip.caption}</p>
                      {clip.postError && <p className="text-xs font-medium text-danger">{clip.postError}</p>}
                      <div className="flex flex-wrap gap-1">
                        {clip.platforms.map((pf) => (
                          <StatusBadge key={pf} tone="neutral">
                            {pf.toUpperCase()}
                          </StatusBadge>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {clip.stage === "scheduled" && (
                        <>
                          {clip.postError && (
                            <Button size="sm" variant="danger" onClick={() => retryClipPublish(clip.id)}>
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              ลองใหม่
                            </Button>
                          )}
                          <Button size="sm" onClick={() => postClipNow(clip.id)}>
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            โพสต์ทันที
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => cancelClipSchedule(clip.id)}>
                            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ยกเลิกคิว
                          </Button>
                        </>
                      )}
                      {clip.stage === "review" && (
                        <Button size="sm" onClick={() => transitionClipStage(clip.id, "scheduled")}>
                          จัดลงคิว
                        </Button>
                      )}
                      {clip.stage === "posted" && clip.postUrl && (
                        <a
                          href={clip.postUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          ดูโพสต์ที่เผยแพร่
                        </a>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </ScreenStateFrame>
      </div>
    </AppShell>
  );
}
