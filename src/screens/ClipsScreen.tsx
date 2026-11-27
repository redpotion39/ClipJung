import * as React from "react";
import { useNavigate } from "react-router-dom";
import { CalendarPlus, Edit3, ExternalLink, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Dialog,
  ErrorBanner,
  QuotaMeter,
  SegmentedControl,
  StatusBadge,
  Textarea,
  TextInput,
} from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { ClipItem, ClipStage } from "@/types/domain";

const STAGE_TONE: Record<ClipStage, "neutral" | "accent" | "warning" | "success" | "danger"> = {
  plan: "neutral",
  producing: "accent",
  review: "warning",
  scheduled: "accent",
  posted: "success",
  dropped: "danger",
};

const LONG_CLIP_TITLE =
  "หัวข้อคลิปทดสอบความยาวเกินหกสิบตัวอักษรเพื่อตรวจสอบการตัดคำและระยะขอบการ์ดในแกลเลอรีคลังคลิปทุกขนาดหน้าจอ";

export function ClipsScreen() {
  const { store, transitionClipStage, reviseClipMeta, applyTemplateToStudio } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = React.useState<"clips" | "templates">("clips");
  const [stageFilter, setStageFilter] = React.useState<"all" | ClipStage>("all");
  const [editingClip, setEditingClip] = React.useState<ClipItem | null>(null);
  const [editHeadline, setEditHeadline] = React.useState("");
  const [editCaption, setEditCaption] = React.useState("");

  const stageCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      all: store.clips.length,
      producing: 0,
      review: 0,
      scheduled: 0,
      posted: 0,
      dropped: 0,
    };
    for (const c of store.clips) counts[c.stage] = (counts[c.stage] ?? 0) + 1;
    return counts;
  }, [store.clips]);

  const filteredClips = React.useMemo(
    () => (stageFilter === "all" ? store.clips : store.clips.filter((c) => c.stage === stageFilter)),
    [stageFilter, store.clips],
  );

  const openRevise = (clip: ClipItem) => {
    setEditingClip(clip);
    setEditHeadline(clip.headline);
    setEditCaption(clip.caption);
  };

  const submitRevise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClip) return;
    await reviseClipMeta(editingClip.id, editHeadline, editCaption);
    setEditingClip(null);
  };

  return (
    <AppShell title="คลิปที่ผลิตและเทมเพลต (S-06)" subtitle="ตรวจงานก่อนเข้าคิว แก้ไขข้อความ และจัดการเทมเพลตสตูดิโอ">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="overflow-x-auto max-w-full">
            <SegmentedControl
              label="สลับมุมมองคลิปและเทมเพลต"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "clips", label: `คลังคลิป (${store.clips.length})` },
                { value: "templates", label: `เทมเพลตสตูดิโอ (${store.templates.length})` },
              ]}
            />
          </div>
          <Button size="sm" onClick={() => navigate("/studio")}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            สร้างคลิปใหม่ในสตูดิโอ
          </Button>
        </div>

        {viewMode === "clips" && (
          <div className="flex flex-wrap gap-1.5">
            {(["all", "producing", "review", "scheduled", "posted", "dropped"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={stageFilter === st ? "primary" : "secondary"}
                onClick={() => setStageFilter(st)}
              >
                {st === "all" ? "ทั้งหมด" : st} ({stageCounts[st] ?? 0})
              </Button>
            ))}
          </div>
        )}

        <ScreenStateFrame
          emptyTitle="ยังไม่มีคลิปในสถานะนี้"
          emptyDescription="สั่งเรนเดอร์จากสตูดิโอหรือสลับตัวกรองสถานะเพื่อดูรายการอื่น"
          emptyActionLabel="เปิดสตูดิโอ"
          onEmptyAction={() => navigate("/studio")}
          forceEmpty={
            uiState === "filled" &&
            ((viewMode === "clips" && filteredClips.length === 0) ||
              (viewMode === "templates" && store.templates.length === 0))
          }
        >
          {viewMode === "clips" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredClips.map((clip, idx) => {
                const title = uiState === "long" && idx === 0 ? LONG_CLIP_TITLE : clip.title;
                const spaceName = store.spaces.find((s) => s.id === clip.spaceId)?.name ?? clip.spaceId;
                return (
                  <Card key={clip.id} className="flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-display text-base font-semibold text-text break-words">{title}</h2>
                          <p className="text-xs text-text-muted">
                            {spaceName} · {clip.stylePreset} · {clip.editMode} · {clip.durationSec}s
                          </p>
                        </div>
                        <StatusBadge tone={STAGE_TONE[clip.stage]} pulse={clip.stage === "producing"}>
                          {clip.stage}
                        </StatusBadge>
                      </div>

                      {clip.stage === "producing" && (
                        <QuotaMeter label="ความคืบหน้าการเรนเดอร์ FFmpeg" percent={clip.progress} />
                      )}

                      <div className="rounded-md border border-border bg-surface-2 p-2.5 text-xs space-y-1">
                        <p className="font-medium text-text break-words">พาดหัว: {clip.headline}</p>
                        <p className="text-text-muted break-words">แคปชัน: {clip.caption}</p>
                      </div>

                      {clip.videoUrl && (
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          aria-label={`วิดีโอตัวอย่างของ ${title}`}
                          className="w-full max-w-[200px] aspect-[9/16] rounded-md border border-border bg-bg"
                          src={clip.videoUrl}
                        />
                      )}

                      {clip.postError && <ErrorBanner title="ติดปัญหาการเผยแพร่" detail={clip.postError} />}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {clip.platforms.map((pf) => (
                          <StatusBadge key={pf} tone="neutral">
                            {pf.toUpperCase()}
                          </StatusBadge>
                        ))}
                        {clip.viewsCount > 0 && (
                          <span className="text-xs text-text-muted tabular-nums ml-auto">
                            {clip.viewsCount.toLocaleString("th-TH")} วิว
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      {clip.stage === "review" && (
                        <>
                          <Button size="sm" onClick={() => transitionClipStage(clip.id, "scheduled")}>
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            อนุมัติเข้าคิวโพสต์
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => openRevise(clip)}>
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            แก้ไขข้อความ
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => transitionClipStage(clip.id, "dropped")}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ตัดทิ้ง
                          </Button>
                        </>
                      )}

                      {clip.stage === "scheduled" && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => navigate("/queue")}>
                            เปิดคิวโพสต์
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => transitionClipStage(clip.id, "review")}>
                            ดึงกลับรอตรวจ
                          </Button>
                        </>
                      )}

                      {clip.stage === "posted" && clip.postUrl && (
                        <a
                          href={clip.postUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          ดูลิงก์โพสต์
                        </a>
                      )}

                      {clip.stage === "dropped" && (
                        <Button size="sm" variant="secondary" onClick={() => transitionClipStage(clip.id, "review")}>
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          กู้คืนไปรอตรวจ
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {store.templates.map((tpl) => (
                <Card key={tpl.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-base font-semibold text-text">{tpl.name}</h2>
                    <p className="text-xs text-text-muted">
                      Preset: {tpl.stylePreset} · Look: {tpl.look}
                    </p>
                    <p className="text-xs text-text-muted">Font: {tpl.subtitleFont}</p>
                    <p className="text-[11px] text-text-muted tabular-nums">อัปเดต {tpl.updatedAt}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      applyTemplateToStudio(tpl.id);
                      navigate("/studio");
                    }}
                  >
                    โหลดลงสตูดิโอ
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </ScreenStateFrame>
      </div>

      <Dialog
        open={Boolean(editingClip)}
        title="แก้ไขข้อความและแคปชันคลิป"
        onClose={() => setEditingClip(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingClip(null)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="revise-clip-form">
              บันทึกการแก้ไข
            </Button>
          </>
        }
      >
        <form id="revise-clip-form" onSubmit={submitRevise} className="space-y-4">
          <TextInput label="พาดหัวบนคลิป" value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} />
          <Textarea label="แคปชันสำหรับโพสต์" value={editCaption} onChange={(e) => setEditCaption(e.target.value)} />
        </form>
      </Dialog>
    </AppShell>
  );
}
