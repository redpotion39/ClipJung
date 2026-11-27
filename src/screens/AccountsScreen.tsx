import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Plus, SlidersHorizontal, Sparkles } from "lucide-react";
import { Button, Card, Dialog, QuotaMeter, RangeSlider, SegmentedControl, StatusBadge, TextInput } from "@primitives";
import studioPresets from "@data/studio-styles-presets.json";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { SocialPlatform } from "@/types/domain";

const ALL_PLATFORMS: SocialPlatform[] = ["tiktok", "youtube", "facebook", "instagram", "x"];

const STATUS_TONE: Record<string, "success" | "neutral" | "danger"> = {
  active: "success",
  paused: "neutral",
  archived: "danger",
};

const LONG_SAMPLE_NAME =
  "แชนเนลทดสอบชื่อยาวพิเศษมากกว่าหกสิบตัวอักษรเพื่อตรวจสอบการตัดคำและเลย์เอาต์บนหน้าจอทั้งเดสก์ท็อปและมือถือ";

export function AccountsScreen() {
  const { store, createSpace, toggleSpaceStatus, setActiveSpace } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [groupFilter, setGroupFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "paused">("all");
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);

  const [newName, setNewName] = React.useState("");
  const [newGroup, setNewGroup] = React.useState("General");
  const [newTemplate, setNewTemplate] = React.useState(studioPresets.stylePresets[0]?.id ?? "home");
  const [newPlatforms, setNewPlatforms] = React.useState<SocialPlatform[]>(["tiktok", "youtube"]);
  const [newClipsPerDay, setNewClipsPerDay] = React.useState(3);
  const [nameError, setNameError] = React.useState<string | undefined>();

  const groups = React.useMemo(
    () => ["all", ...Array.from(new Set(store.spaces.map((s) => s.groupName)))],
    [store.spaces],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.spaces.filter((sp) => {
      if (groupFilter !== "all" && sp.groupName !== groupFilter) return false;
      if (statusFilter !== "all" && sp.status !== statusFilter) return false;
      if (q && !`${sp.name} ${sp.niche} ${sp.groupName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [groupFilter, search, statusFilter, store.spaces]);

  const togglePlatform = (pf: SocialPlatform) => {
    setNewPlatforms((prev) => (prev.includes(pf) ? prev.filter((p) => p !== pf) : [...prev, pf]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setNameError("กรุณาระบุชื่อแชนเนล");
      return;
    }
    setNameError(undefined);
    await createSpace({
      name: newName,
      groupName: newGroup,
      template: newTemplate,
      platforms: newPlatforms.length ? newPlatforms : ["tiktok"],
      clipsPerDay: newClipsPerDay,
    });
    setNewName("");
    setCreateOpen(false);
  };

  return (
    <AppShell title="จัดการแชนเนล (S-02)" subtitle="สลับแชนเนล กำหนดโควตาต่อวัน และเปิดเข้าสตูดิโอ">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {groups.map((grp) => (
              <Button
                key={grp}
                size="sm"
                variant={groupFilter === grp ? "primary" : "secondary"}
                onClick={() => setGroupFilter(grp)}
              >
                {grp === "all" ? "ทุกกลุ่ม" : grp}
              </Button>
            ))}
          </div>
          <Button size="md" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            สร้างแชนเนลใหม่
          </Button>
        </div>

        <Card className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <TextInput
              label="ค้นหาแชนเนล"
              placeholder="พิมพ์ชื่อแชนเนลหรือหมวดสินค้า..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="overflow-x-auto max-w-full">
            <SegmentedControl
              label="กรองตามสถานะแชนเนล"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "ทั้งหมด" },
                { value: "active", label: "ทำงานอยู่" },
                { value: "paused", label: "พักไว้" },
              ]}
            />
          </div>
        </Card>

        <ScreenStateFrame
          emptyTitle="ไม่พบแชนเนลที่ตรงเงื่อนไข"
          emptyDescription="ลองเปลี่ยนคำค้นหาหรือสร้างแชนเนลใหม่เพื่อเริ่มผลิตคลิป"
          emptyActionLabel="สร้างแชนเนลใหม่"
          onEmptyAction={() => setCreateOpen(true)}
          forceEmpty={uiState === "filled" && filtered.length === 0}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((sp, idx) => {
              const displayName = uiState === "long" && idx === 0 ? LONG_SAMPLE_NAME : sp.name;
              const pct = Math.round((sp.currentFollowers / Math.max(1, sp.goalTarget)) * 100);
              return (
                <Card key={sp.id} className="flex flex-col justify-between gap-4 min-w-0">
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-text break-words">{displayName}</h2>
                        <p className="text-xs text-text-muted truncate">
                          {sp.groupName} · Preset: {sp.template}
                        </p>
                      </div>
                      <StatusBadge tone={STATUS_TONE[sp.status] ?? "neutral"}>
                        {sp.status === "active" ? "ทำงานอยู่" : sp.status === "paused" ? "พักไว้" : sp.status}
                      </StatusBadge>
                    </div>

                    <p className="text-xs text-text-muted break-words">{sp.niche}</p>

                    <div className="flex flex-wrap gap-1.5">
                      {sp.platforms.map((pf) => (
                        <StatusBadge key={pf} tone="accent">
                          {pf.toUpperCase()}
                        </StatusBadge>
                      ))}
                    </div>

                    <QuotaMeter
                      label="ความคืบหน้าผู้ติดตาม"
                      percent={pct}
                      resetText={`${sp.currentFollowers.toLocaleString("th-TH")} / ${sp.goalTarget.toLocaleString("th-TH")}`}
                    />

                    <p className="text-xs text-text-muted tabular-nums">
                      โควตา {sp.clipsPerDay} คลิป/วัน · ช่วงเวลา {sp.windowFrom}–{sp.windowTo}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Button size="sm" variant="secondary" onClick={() => navigate(`/accounts/${sp.id}`)}>
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      ตั้งค่าแชนเนล
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setActiveSpace(sp.id);
                        navigate("/studio");
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      เปิดในสตูดิโอ
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleSpaceStatus(sp.id)}>
                      {sp.status === "active" ? "พักแชนเนล" : "เปิดใช้งาน"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </ScreenStateFrame>
      </div>

      <Dialog
        open={createOpen}
        title="สร้างแชนเนลใหม่"
        description="กำหนดหมวดสไตล์เริ่มต้น แพลตฟอร์มเป้าหมาย และจำนวนคลิปต่อวัน"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="create-space-form">
              บันทึกแชนเนล
            </Button>
          </>
        }
      >
        <form id="create-space-form" onSubmit={handleCreate} className="space-y-4">
          <TextInput
            label="ชื่อแชนเนล"
            placeholder="เช่น มุมโต๊ะทำงานมินิมอล"
            value={newName}
            error={nameError}
            onChange={(e) => {
              setNewName(e.target.value);
              if (nameError) setNameError(undefined);
            }}
          />
          <TextInput label="กลุ่มงาน" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-space-preset" className="text-xs font-medium text-text">
              สไตล์เริ่มต้น (Preset)
            </label>
            <select
              id="new-space-preset"
              value={newTemplate}
              onChange={(e) => setNewTemplate(e.target.value)}
              className="h-10 w-full rounded-md border border-border-input bg-surface-2 px-3 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {studioPresets.stylePresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon ? `${p.icon} ` : ""}
                  {p.displayNameTh} ({p.id})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-text">แพลตฟอร์มเป้าหมาย</span>
            <div className="flex flex-wrap gap-2">
              {ALL_PLATFORMS.map((pf) => {
                const active = newPlatforms.includes(pf);
                return (
                  <Button
                    key={pf}
                    type="button"
                    size="sm"
                    variant={active ? "primary" : "secondary"}
                    aria-pressed={active}
                    onClick={() => togglePlatform(pf)}
                  >
                    {pf.toUpperCase()}
                  </Button>
                );
              })}
            </div>
          </div>
          <RangeSlider
            label="จำนวนคลิปเป้าหมายต่อวัน"
            value={newClipsPerDay}
            min={1}
            max={10}
            unit=" คลิป"
            onChange={setNewClipsPerDay}
          />
        </form>
      </Dialog>
    </AppShell>
  );
}
