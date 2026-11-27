import * as React from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Clapperboard, FolderPlus, QrCode, Smartphone, Zap } from "lucide-react";
import { Button, Card, Dialog, QuotaMeter, SegmentedControl, StatusBadge, TextInput } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { EditMode } from "@/types/domain";

const QR_MATRIX = [
  [1, 1, 1, 0, 1, 1, 1],
  [1, 0, 1, 1, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1],
  [0, 1, 0, 1, 0, 1, 0],
  [1, 1, 1, 1, 0, 1, 1],
  [1, 0, 1, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1],
];

const LONG_FOOTAGE_NAME =
  "footage_long_filename_vertical_demo_testing_overflow_safety_more_than_sixty_chars_1080x1920.mp4";

export function FootageScreen() {
  const { store, activeSpace, addSampleFootage, toggleFootageSelection, updateStudioDraft, renderClipFromStudio } =
    useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [scope, setScope] = React.useState<"space" | "all">("space");
  const [folderFilter, setFolderFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  const [newFileName, setNewFileName] = React.useState("");
  const [newFolder, setNewFolder] = React.useState("intake");
  const [fileError, setFileError] = React.useState<string | undefined>();

  const scopedList = React.useMemo(
    () => (scope === "space" ? store.footage.filter((f) => f.spaceId === activeSpace.id) : store.footage),
    [activeSpace.id, scope, store.footage],
  );

  const folders = React.useMemo(
    () => ["all", ...Array.from(new Set(scopedList.map((f) => f.folder)))],
    [scopedList],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedList.filter((f) => {
      if (folderFilter !== "all" && f.folder !== folderFilter) return false;
      if (q && !`${f.name} ${f.folder} ${f.transcriptPreview}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [folderFilter, scopedList, search]);

  const handleAddFootage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) {
      setFileError("กรุณาระบุชื่อไฟล์ฟุตเทจ (.mp4)");
      return;
    }
    setFileError(undefined);
    await addSampleFootage(activeSpace.id, newFileName, newFolder);
    setNewFileName("");
    setAddOpen(false);
  };

  const handleQuickRender = async () => {
    await renderClipFromStudio();
    navigate("/clips");
  };

  return (
    <AppShell title="คลังฟุตเทจและตัวช่วยตัดด่วน (S-05)" subtitle={`แชนเนล: ${activeSpace.name} · ระบบสแกนโลคัลและรับไฟล์ผ่าน LAN QR`}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="overflow-x-auto max-w-full">
            <SegmentedControl
              label="ขอบเขตคลังฟุตเทจ"
              value={scope}
              onChange={setScope}
              options={[
                { value: "space", label: `เฉพาะ ${activeSpace.name}` },
                { value: "all", label: "ทุกแชนเนล" },
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setQrOpen(true)}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
              รับไฟล์จากมือถือ (LAN QR)
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              เพิ่มฟุตเทจเข้าคลัง
            </Button>
          </div>
        </div>

        <Card elevated className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-semibold text-text">Quick-Cut Wizard</span>
              <StatusBadge tone="accent">เลือกแล้ว {store.studioDraft.selectedFootageIds.length} ไฟล์</StatusBadge>
            </div>
            <p className="text-xs text-text-muted">เลือกโหมดตัดต่อแล้วส่งเข้าสตูดิโอหรือสั่งเรนเดอร์ด่วนได้ทันที</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="overflow-x-auto max-w-full">
              <SegmentedControl<EditMode>
                label="โหมดการตัดต่อ"
                value={store.studioDraft.editMode}
                onChange={(mode) => updateStudioDraft({ editMode: mode })}
                options={[
                  { value: "raw", label: "raw" },
                  { value: "remix", label: "remix" },
                  { value: "merge", label: "merge" },
                  { value: "talk", label: "talk" },
                ]}
              />
            </div>
            <Button size="sm" variant="secondary" onClick={() => navigate("/studio")}>
              <Clapperboard className="h-4 w-4" aria-hidden="true" />
              ส่งเข้าสตูดิโอ 9:16
            </Button>
            <Button size="sm" onClick={handleQuickRender}>
              <Zap className="h-4 w-4" aria-hidden="true" />
              เรนเดอร์ด่วน
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <TextInput
              label="ค้นหาฟุตเทจ"
              placeholder="ชื่อไฟล์, โฟลเดอร์ หรือคำบรรยาย..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {folders.map((fld) => (
              <Button
                key={fld}
                size="sm"
                variant={folderFilter === fld ? "primary" : "secondary"}
                onClick={() => setFolderFilter(fld)}
              >
                {fld === "all" ? "ทุกโฟลเดอร์" : fld}
              </Button>
            ))}
          </div>
        </Card>

        <ScreenStateFrame
          emptyTitle="ยังไม่มีฟุตเทจในหมวดนี้"
          emptyDescription="เพิ่มไฟล์วิดีโอจากเครื่องหรือสแกน LAN QR เพื่ออัปโหลดจากมือถือ"
          emptyActionLabel="เพิ่มฟุตเทจเข้าคลัง"
          onEmptyAction={() => setAddOpen(true)}
          forceEmpty={uiState === "filled" && filtered.length === 0}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, idx) => {
              const selected = store.studioDraft.selectedFootageIds.includes(item.id);
              const pct = Math.round((item.uses / Math.max(1, item.maxUses)) * 100);
              const displayTitle = uiState === "long" && idx === 0 ? LONG_FOOTAGE_NAME : item.name;
              return (
                <Card
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 min-w-0 ${selected ? "border-accent" : ""}`}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-sm font-semibold text-text break-all">{displayTitle}</h2>
                        <p className="text-xs text-text-muted tabular-nums">
                          โฟลเดอร์: {item.folder} · {item.width}×{item.height} · {item.durationSec}s
                        </p>
                      </div>
                      <StatusBadge
                        tone={item.status === "new" ? "accent" : item.status === "ready" ? "success" : "warning"}
                      >
                        {item.status}
                      </StatusBadge>
                    </div>

                    <p className="text-xs text-text-muted break-words">{item.transcriptPreview}</p>
                    <p className="font-mono text-[11px] text-text-muted break-all">{item.path}</p>

                    <QuotaMeter
                      label="โควตาการใช้งานซ้ำ"
                      percent={pct}
                      resetText={`${item.uses}/${item.maxUses} ครั้ง`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                    <Button
                      size="sm"
                      variant={selected ? "primary" : "secondary"}
                      aria-pressed={selected}
                      onClick={() => toggleFootageSelection(item.id)}
                    >
                      {selected && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      {selected ? "เลือกไว้ในสตูดิโอ" : "เลือกใช้ตัดต่อ"}
                    </Button>
                    <span className="text-xs text-text-muted">
                      {item.uses >= item.maxUses - 1 ? "ใกล้ครบโควตา" : "พร้อมหมุนเวียน"}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </ScreenStateFrame>
      </div>

      <Dialog
        open={addOpen}
        title="เพิ่มฟุตเทจเข้าคลัง"
        description="ลงทะเบียนไฟล์จากโฟลเดอร์ในเครื่องสำหรับแชนเนลที่เลือก"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="add-footage-form">
              เพิ่มฟุตเทจ
            </Button>
          </>
        }
      >
        <form id="add-footage-form" onSubmit={handleAddFootage} className="space-y-4">
          <TextInput
            label="ชื่อไฟล์วิดีโอ"
            placeholder="เช่น unbox_desk_lamp.mp4"
            value={newFileName}
            error={fileError}
            onChange={(e) => {
              setNewFileName(e.target.value);
              if (fileError) setFileError(undefined);
            }}
          />
          <TextInput label="ชื่อโฟลเดอร์" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} />
        </form>
      </Dialog>

      <Dialog
        open={qrOpen}
        title="รับฟุตเทจจากมือถือผ่าน LAN QR"
        description="สแกนผ่านเครือข่าย Wi-Fi เดียวกันเพื่ออัปโหลดไฟล์ MP4/MOV/WebM เข้าคลังโดยตรง"
        onClose={() => setQrOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setQrOpen(false)}>
              ปิดหน้าต่าง
            </Button>
            <Button
              onClick={async () => {
                await addSampleFootage(activeSpace.id, `phone_in_${Date.now().toString().slice(-4)}.mp4`, "phone-in");
                setQrOpen(false);
              }}
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              จำลองรับไฟล์จากมือถือ
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="rounded-lg border border-border bg-surface-2 p-4 text-text">
            <svg width="140" height="140" viewBox="0 0 7 7" role="img" aria-label="รหัส QR สำหรับอัปโหลดไฟล์ผ่าน LAN">
              {QR_MATRIX.map((row, y) =>
                row.map((cell, x) =>
                  cell === 1 ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null,
                ),
              )}
            </svg>
          </div>
          <div className="w-full space-y-2 rounded-md border border-border bg-surface-2 p-3 text-left text-xs">
            <p className="font-mono text-text break-all">URL: http://192.168.1.24:8791/upload</p>
            <p className="font-mono text-text-muted break-all">Session Token (24-hex): a4f9c210e8b3714d9022ce18</p>
            <p className="text-text-muted">จำกัดขนาดสตรีมสูงสุด 4 GB · ตรวจนามสกุลและ Magic Bytes (.mp4/.mov/.webm)</p>
          </div>
        </div>
      </Dialog>
    </AppShell>
  );
}
