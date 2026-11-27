import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Link2, RefreshCw, Save, ShoppingBag, Sparkles } from "lucide-react";
import { Button, Card, EmptyState, QuotaMeter, RangeSlider, StatusBadge, Switch, TextInput } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { SocialPlatform } from "@/types/domain";

const PLATFORM_META: Record<SocialPlatform, { label: string; apiDoc: string }> = {
  tiktok: { label: "TikTok", apiDoc: "TikTok Content Posting API v2" },
  youtube: { label: "YouTube Shorts", apiDoc: "YouTube Data API v3 (OAuth2)" },
  facebook: { label: "Facebook Reels", apiDoc: "Meta Graph API (/video_reels)" },
  instagram: { label: "Instagram Reels", apiDoc: "Meta Instagram Graph API" },
  x: { label: "X (Twitter)", apiDoc: "X API v2 Media + Tweets" },
};

const LONG_DETAIL_NAME =
  "รายละเอียดแชนเนลชื่อยาวพิเศษเกินหกสิบตัวอักษรเพื่อทดสอบหน้าจอตั้งค่ารายช่องและปุ่มเชื่อมต่อ OAuth";

export function AccountDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    store,
    updateSpaceSettings,
    toggleSpaceStatus,
    togglePlatformConnection,
    syncAffiliateProducts,
    updateStudioDraft,
    setActiveSpace,
  } = useAppData();
  const uiState = useEffectiveUiState();

  const space = store.spaces.find((s) => s.id === id);

  const [autopilotEnabled, setAutopilotEnabled] = React.useState(space?.autopilotEnabled ?? false);
  const [requireApproval, setRequireApproval] = React.useState(space?.requireApproval ?? true);
  const [clipsPerDay, setClipsPerDay] = React.useState(space?.clipsPerDay ?? 3);
  const [aheadDays, setAheadDays] = React.useState(space?.aheadDays ?? 3);
  const [windowFrom, setWindowFrom] = React.useState(space?.windowFrom ?? "10:00");
  const [windowTo, setWindowTo] = React.useState(space?.windowTo ?? "22:00");
  const [postTimesText, setPostTimesText] = React.useState((space?.postTimes ?? []).join(", "));

  React.useEffect(() => {
    if (!space) return;
    setAutopilotEnabled(space.autopilotEnabled);
    setRequireApproval(space.requireApproval);
    setClipsPerDay(space.clipsPerDay);
    setAheadDays(space.aheadDays);
    setWindowFrom(space.windowFrom);
    setWindowTo(space.windowTo);
    setPostTimesText(space.postTimes.join(", "));
  }, [space]);

  if (!space) {
    return (
      <AppShell title="ไม่พบแชนเนล (S-03)">
        <EmptyState
          title="ไม่พบข้อมูลแชนเนลที่เลือก"
          description="แชนเนลอาจถูกลบหรือรหัสไม่ถูกต้อง"
          actionLabel="กลับหน้ารายการแชนเนล"
          onAction={() => navigate("/accounts")}
        />
      </AppShell>
    );
  }

  const spaceProducts = store.products.filter((p) => p.spaceId === space.id);
  const pct = Math.round((space.currentFollowers / Math.max(1, space.goalTarget)) * 100);
  const displayName = uiState === "long" ? LONG_DETAIL_NAME : space.name;

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const postTimes = postTimesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await updateSpaceSettings(space.id, {
      autopilotEnabled,
      requireApproval,
      clipsPerDay,
      aheadDays,
      windowFrom,
      windowTo,
      postTimes: postTimes.length ? postTimes : ["11:00", "18:00"],
    });
  };

  return (
    <AppShell title={`ตั้งค่าแชนเนล: ${displayName} (S-03)`} subtitle={`${space.groupName} · ${space.niche}`}>
      <ScreenStateFrame
        emptyTitle="ยังไม่มีการตั้งค่าในแชนเนลนี้"
        emptyDescription="ปรับแต่งเวลาโพสต์และเชื่อมต่อ Official OAuth เพื่อเริ่มใช้งาน"
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button size="sm" variant="secondary" onClick={() => navigate("/accounts")}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              แชนเนลทั้งหมด
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={space.status === "active" ? "success" : "neutral"}>{space.status}</StatusBadge>
              <Button size="sm" variant="secondary" onClick={() => toggleSpaceStatus(space.id)}>
                {space.status === "active" ? "พักแชนเนล" : "เปิดใช้งาน"}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setActiveSpace(space.id);
                  navigate("/studio");
                }}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                เปิดในสตูดิโอ
              </Button>
            </div>
          </div>

          <Card>
            <QuotaMeter
              label="เป้าหมายผู้ติดตามแชนเนล"
              percent={pct}
              resetText={`${space.currentFollowers.toLocaleString("th-TH")} / ${space.goalTarget.toLocaleString("th-TH")}`}
            />
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <form onSubmit={handleSaveSchedule} className="space-y-4">
                <h2 className="font-display text-base font-semibold text-text">ตารางเวลาโพสต์และ Autopilot</h2>
                <Switch
                  label="เปิดใช้งาน Autopilot Planner"
                  description="จัดตารางผลิตและลงคิวโพสต์ล่วงหน้าตามกรอบเวลา Asia/Bangkok"
                  checked={autopilotEnabled}
                  onChange={setAutopilotEnabled}
                />
                <Switch
                  label="บังคับตรวจงานก่อนโพสต์จริง"
                  description="คลิปใหม่จะหยุดอยู่ที่สถานะ review จนกว่าผู้ใช้หรือ Agent confirm จะอนุมัติ"
                  checked={requireApproval}
                  onChange={setRequireApproval}
                />
                <RangeSlider
                  label="จำนวนคลิปเป้าหมายต่อวัน"
                  value={clipsPerDay}
                  min={1}
                  max={10}
                  unit=" คลิป"
                  onChange={setClipsPerDay}
                />
                <RangeSlider
                  label="จัดคิวล่วงหน้า (Ahead Days)"
                  value={aheadDays}
                  min={1}
                  max={7}
                  unit=" วัน"
                  onChange={setAheadDays}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextInput label="เวลาเริ่มต้น (HH:MM)" value={windowFrom} onChange={(e) => setWindowFrom(e.target.value)} />
                  <TextInput label="เวลาสิ้นสุด (HH:MM)" value={windowTo} onChange={(e) => setWindowTo(e.target.value)} />
                </div>
                <TextInput
                  label="เวลาสล็อตหลัก (คั่นด้วยจุลภาค)"
                  value={postTimesText}
                  onChange={(e) => setPostTimesText(e.target.value)}
                />
                <Button type="submit">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  บันทึกการตั้งค่าแชนเนล
                </Button>
              </form>
            </Card>

            <Card className="space-y-4">
              <h2 className="font-display text-base font-semibold text-text">การเชื่อมต่อ Official OAuth2</h2>
              <ul className="space-y-2.5">
                {(Object.keys(PLATFORM_META) as SocialPlatform[]).map((pf) => {
                  const conn = space.connectedPlatforms[pf];
                  const meta = PLATFORM_META[pf];
                  return (
                    <li
                      key={pf}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-text">{meta.label}</span>
                          <StatusBadge tone={conn.connected ? "success" : "neutral"}>
                            {conn.connected ? "เชื่อมต่อแล้ว" : "ยังไม่เชื่อม"}
                          </StatusBadge>
                        </div>
                        <p className="text-xs text-text-muted truncate">
                          {meta.apiDoc}
                          {conn.handle ? ` · ${conn.handle}` : ""}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={conn.connected ? "secondary" : "primary"}
                        onClick={() => togglePlatformConnection(space.id, pf)}
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {conn.connected ? "ตัดการเชื่อมต่อ" : "เชื่อมต่อ OAuth"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-text">สินค้า Affiliate ประจำแชนเนล</h2>
                <p className="text-xs text-text-muted">ซิงก์ผ่าน Shopee Open API / TikTok Shop Creator API เท่านั้น</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => syncAffiliateProducts(space.id)}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                ซิงก์สินค้า Official API
              </Button>
            </div>

            {spaceProducts.length === 0 ? (
              <EmptyState
                title="ยังไม่มีสินค้าในแชนเนลนี้"
                description="กดปุ่มซิงก์เพื่อดึงข้อมูล SKU และค่าคอมมิชชันตัวอย่างเข้าแค็ตตาล็อก"
                actionLabel="ซิงก์สินค้าตัวอย่าง"
                onAction={() => syncAffiliateProducts(space.id)}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {spaceProducts.map((prod) => (
                  <div key={prod.id} className="rounded-md border border-border bg-surface-2 p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text break-words">{prod.title}</p>
                        <p className="text-xs text-text-muted">
                          {prod.shopName} · {prod.externalId} · {prod.sourcePlatform}
                        </p>
                      </div>
                      <StatusBadge tone="accent">
                        คอมฯ {(prod.commissionBps / 100).toFixed(0)}% (฿{Math.round(prod.commissionCents / 100)})
                      </StatusBadge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-display text-sm font-bold text-text tabular-nums">
                        ฿{Math.round(prod.priceCents / 100).toLocaleString("th-TH")}{" "}
                        <span className="text-xs font-normal text-text-muted line-through">
                          ฿{Math.round(prod.originalPriceCents / 100).toLocaleString("th-TH")}
                        </span>
                      </span>
                      <span className="text-text-muted tabular-nums">
                        คลัง {prod.stockCount} · ขายแล้ว {prod.soldCount.toLocaleString("th-TH")}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setActiveSpace(space.id);
                        updateStudioDraft({
                          spaceId: space.id,
                          productId: prod.id,
                          priceOriginal: `฿${Math.round(prod.originalPriceCents / 100)}`,
                          priceSale: `฿${Math.round(prod.priceCents / 100)}`,
                          fomoText: prod.sellingAngle,
                        });
                        navigate("/studio");
                      }}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      ใช้สร้างคลิปในสตูดิโอ
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </ScreenStateFrame>
    </AppShell>
  );
}
