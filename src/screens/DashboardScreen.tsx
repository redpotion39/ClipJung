import { useNavigate } from "react-router-dom";
import { Bot, CalendarClock, Clapperboard, Plus } from "lucide-react";
import { Button, Card, KpiCard, StatusBadge } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";

const EVENT_TONE: Record<string, "success" | "accent" | "danger" | "neutral"> = {
  posted: "success",
  review: "accent",
  error: "danger",
  idea: "neutral",
  system: "neutral",
};

const LONG_DASH_TITLE =
  "แชนเนลสรุปภาพรวมประสิทธิภาพรายวันชื่อยาวพิเศษเกินหกสิบตัวอักษรเพื่อทดสอบความยืดหยุ่นของตารางและกราฟ";

export function DashboardScreen() {
  const { store, setActiveSpace, setAgentDrawerOpen } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const totalFollowers = store.spaces.reduce((sum, s) => sum + s.currentFollowers, 0);
  const startFollowers = store.spaces.reduce((sum, s) => sum + s.startFollowers, 0);
  const followerDelta = totalFollowers - startFollowers;

  const totalViews = store.snapshots.reduce((sum, snap) => sum + snap.views, 0);
  const maxSnapViews = Math.max(1, ...store.snapshots.map((s) => s.views));
  const avgViews = Math.round(totalViews / Math.max(1, store.snapshots.length));

  const postedCount = store.clips.filter((c) => c.stage === "posted").length;
  const pendingCount = store.clips.filter((c) => c.stage === "review" || c.stage === "scheduled").length;
  const errorCount = store.clips.filter((c) => Boolean(c.postError)).length;

  return (
    <AppShell title="ภาพรวมแชนเนล (S-01)" subtitle={`Workspace: ${store.workspaceName} · เขตเวลา ${store.timezone}`}>
      <ScreenStateFrame
        emptyTitle="ยังไม่มีข้อมูลสถิติใน Workspace"
        emptyDescription="เริ่มสร้างแชนเนลและเรนเดอร์คลิปแรกเพื่อติดตามยอดวิวและสถานะคิวโพสต์"
        emptyActionLabel="ไปที่แชนเนล"
        onEmptyAction={() => navigate("/accounts")}
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-text-muted">สรุปข้อมูลแบบเรียลไทม์จากสถานะคิวและสแนปช็อต 6 วันล่าสุด</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setAgentDrawerOpen(true)}>
                <Bot className="h-4 w-4" aria-hidden="true" />
                เปิด Agent Chat
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate("/queue")}>
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                ดูคิวเผยแพร่
              </Button>
              <Button size="sm" onClick={() => navigate("/studio")}>
                <Clapperboard className="h-4 w-4" aria-hidden="true" />
                เข้าสตูดิโอ 9:16
              </Button>
            </div>
          </div>

          <section aria-label="ตัวชี้วัดหลัก" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="ผู้ติดตามรวมทุกแชนเนล"
              value={totalFollowers.toLocaleString("th-TH")}
              delta={`+${followerDelta.toLocaleString("th-TH")} จากฐานเริ่มต้น`}
              tone="success"
            />
            <KpiCard
              label="ยอดวิวสะสม 6 วัน"
              value={totalViews.toLocaleString("th-TH")}
              delta={`เฉลี่ย ${avgViews.toLocaleString("th-TH")} วิว/วัน`}
              tone="neutral"
            />
            <KpiCard
              label="คลิปที่เผยแพร่แล้ว"
              value={String(postedCount)}
              delta={`ทั้งหมด ${store.clips.length} คลิปในระบบ`}
              tone="success"
            />
            <KpiCard
              label="รอตรวจและเข้าคิว"
              value={String(pendingCount)}
              delta={errorCount > 0 ? `พบ ${errorCount} คิวต้องแก้ OAuth` : "คิวทำงานปกติ"}
              tone={errorCount > 0 ? "warning" : "success"}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-text">ยอดวิวและจำนวนคลิป 6 วันล่าสุด</h2>
                <StatusBadge tone="accent">Official Analytics Sync</StatusBadge>
              </div>
              <div className="grid grid-cols-6 gap-2 sm:gap-3 pt-2 items-end h-48">
                {store.snapshots.map((snap) => {
                  const pct = Math.max(12, Math.round((snap.views / maxSnapViews) * 100));
                  return (
                    <div key={snap.dayLabel} className="flex h-full flex-col justify-end items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-mono text-text-muted tabular-nums truncate max-w-full">
                        {(snap.views / 1000).toFixed(1)}k
                      </span>
                      <div className="w-full max-w-[44px] flex-1 flex items-end rounded-sm bg-surface-2 p-1">
                        <div
                          className="w-full rounded-sm bg-accent transition-all duration-base"
                          style={{ height: `${pct}%` }}
                          aria-label={`${snap.dayLabel}: ${snap.views.toLocaleString("th-TH")} วิว`}
                        />
                      </div>
                      <span className="text-[11px] text-text-muted truncate max-w-full">{snap.dayLabel}</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-text">แชนเนลใน Workspace</h2>
                <Button size="sm" variant="ghost" onClick={() => navigate("/accounts")}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  ทั้งหมด
                </Button>
              </div>
              <ul className="space-y-2.5">
                {store.spaces.map((sp, idx) => (
                  <li key={sp.id} className="rounded-md border border-border bg-surface-2 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text break-words">
                          {uiState === "long" && idx === 0 ? LONG_DASH_TITLE : sp.name}
                        </p>
                        <p className="text-xs text-text-muted tabular-nums">
                          {sp.currentFollowers.toLocaleString("th-TH")} ผู้ติดตาม · {sp.clipsPerDay} คลิป/วัน
                        </p>
                      </div>
                      <StatusBadge tone={sp.status === "active" ? "success" : "neutral"}>{sp.status}</StatusBadge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => navigate(`/accounts/${sp.id}`)}>
                        ตั้งค่า
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setActiveSpace(sp.id);
                          navigate("/studio");
                        }}
                      >
                        เปิดสตูดิโอ
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card className="space-y-3">
            <h2 className="font-display text-base font-semibold text-text">เหตุการณ์ล่าสุดในระบบ</h2>
            <ul className="space-y-2">
              {store.events.map((ev, idx) => (
                <li
                  key={ev.id}
                  className="flex flex-col justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-2.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={EVENT_TONE[ev.kind] ?? "neutral"}>{ev.kind}</StatusBadge>
                      <p className="text-sm font-medium text-text break-words">
                        {uiState === "long" && idx === 0 ? LONG_DASH_TITLE : ev.summary}
                      </p>
                    </div>
                    <p className="text-xs text-text-muted break-words">{ev.detail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-text-muted tabular-nums shrink-0">
                    {ev.createdAt.slice(0, 16).replace("T", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </ScreenStateFrame>
    </AppShell>
  );
}
