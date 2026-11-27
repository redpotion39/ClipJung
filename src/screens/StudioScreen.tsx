import * as React from "react";
import { useNavigate } from "react-router-dom";
import { BookmarkPlus, Film, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import {
  Button,
  Card,
  Dialog,
  RangeSlider,
  SegmentedControl,
  StatusBadge,
  StudioCanvasFrame,
  Switch,
  TextInput,
} from "@primitives";
import studioPresets from "@data/studio-styles-presets.json";
import mediaSpec from "@data/media-assets-spec.json";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import { CLEAN_COPY_PACKS } from "@/lib/seed";
import type { EditMode } from "@/types/domain";

type StudioTab = "style_text" | "grading_fx" | "export";

const LONG_HEADLINE =
  "พาดหัวทดสอบข้อความยาวพิเศษเกินหกสิบตัวอักษรเพื่อตรวจสอบการตัดบรรทัดในหน้าต่างสตูดิโอ 9:16 และเลย์เอาต์บนมือถือ";

export function StudioScreen() {
  const { store, activeSpace, updateStudioDraft, renderClipFromStudio, saveStudioTemplate } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [tab, setTab] = React.useState<StudioTab>("style_text");
  const [showSafeZones, setShowSafeZones] = React.useState(true);
  const [bgmSlot, setBgmSlot] = React.useState(mediaSpec.bgmLibrary.slots[0]?.slot ?? "bgm1");
  const [sfxSlot, setSfxSlot] = React.useState(mediaSpec.sfxLibrary.slots[0]?.slot ?? "pop1");
  const [tplOpen, setTplOpen] = React.useState(false);
  const [tplName, setTplName] = React.useState("");
  const [tplError, setTplError] = React.useState<string | undefined>();

  const draft = store.studioDraft;
  const activePreset = studioPresets.stylePresets.find((p) => p.id === draft.stylePreset);
  const looksMap = studioPresets.overlayLooks as Record<string, { name: string }>;
  const fontsMap = studioPresets.subtitleAssFonts as Record<string, { name: string }>;
  const assStylesMap = studioPresets.subtitleAssStyles as Record<string, { name: string }>;
  const gradingPresetsMap = studioPresets.colorGradingPresets as Record<string, Record<string, number>>;

  const selectedFootage = store.footage.filter((f) => draft.selectedFootageIds.includes(f.id));
  const spaceProducts = store.products.filter((p) => p.spaceId === activeSpace.id);

  const applyPreset = (presetId: string) => {
    const found = studioPresets.stylePresets.find((p) => p.id === presetId);
    const f = (found?.filter ?? {}) as Partial<typeof draft.grading>;
    updateStudioDraft({
      stylePreset: presetId,
      grading: {
        ...draft.grading,
        bright: f.bright ?? 0,
        contrast: f.contrast ?? 0,
        sat: f.sat ?? 0,
      },
    });
  };

  const applyGradingPreset = (values: Record<string, number>) => {
    updateStudioDraft({
      grading: {
        bright: values.bright ?? 0,
        contrast: values.contrast ?? 0,
        sat: values.sat ?? 0,
        warm: values.warm ?? 0,
        vig: values.vig ?? 0,
        sharp: values.sharp ?? 0,
      },
    });
  };

  const toggleFx = (fxId: string) => {
    const next = draft.fxFlags.includes(fxId) ? draft.fxFlags.filter((x) => x !== fxId) : [...draft.fxFlags, fxId];
    updateStudioDraft({ fxFlags: next });
  };

  const handleProductChange = (productId: string) => {
    const prod = store.products.find((p) => p.id === productId);
    if (!prod) {
      updateStudioDraft({ productId: "" });
      return;
    }
    updateStudioDraft({
      productId: prod.id,
      priceOriginal: `฿${Math.round(prod.originalPriceCents / 100)}`,
      priceSale: `฿${Math.round(prod.priceCents / 100)}`,
      fomoText: prod.sellingAngle,
    });
  };

  const applyCopyFromPack = () => {
    const pack = CLEAN_COPY_PACKS.find((c) => c.id === draft.stylePreset) ?? CLEAN_COPY_PACKS[0];
    updateStudioDraft({
      headline: pack.headlines[0] ?? draft.headline,
      fomoText: pack.fomoLines[0] ?? draft.fomoText,
      subtitlePreview: pack.voiceHooks[0] ?? draft.subtitlePreview,
    });
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) {
      setTplError("กรุณาตั้งชื่อเทมเพลต");
      return;
    }
    setTplError(undefined);
    await saveStudioTemplate(tplName);
    setTplName("");
    setTplOpen(false);
  };

  const handleRender = async () => {
    await renderClipFromStudio();
    navigate("/clips");
  };

  const previewHeadline = uiState === "long" ? LONG_HEADLINE : draft.headline;
  const filterCss = {
    filter: `brightness(${100 + draft.grading.bright}%) contrast(${100 + draft.grading.contrast}%) saturate(${Math.max(10, 100 + draft.grading.sat)}%)`,
  };

  return (
    <AppShell title="สตูดิโอ 9:16 (S-04)" subtitle={`1080×1920 @ 30fps · แชนเนล: ${activeSpace.name}`}>
      <ScreenStateFrame
        emptyTitle="ยังไม่ได้เลือกฟุตเทจสำหรับสตูดิโอ"
        emptyDescription="เลือกคลิปจากคลังฟุตเทจเพื่อนำมาจัดวางพาดหัว ป้ายราคา และซับไทย"
        emptyActionLabel="ไปที่คลังฟุตเทจ"
        onEmptyAction={() => navigate("/footage")}
      >
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4 min-w-0">
            <div className="overflow-x-auto max-w-full">
              <SegmentedControl<StudioTab>
                label="หมวดเครื่องมือสตูดิโอ"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "style_text", label: "สไตล์และข้อความ" },
                  { value: "grading_fx", label: "สีและเอฟเฟกต์" },
                  { value: "export", label: "ตัดต่อและส่งออก" },
                ]}
              />
            </div>

            {tab === "style_text" && (
              <div className="space-y-4">
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-text">
                      Style Presets ({studioPresets.stylePresets.length})
                    </h2>
                    <StatusBadge tone="accent">{activePreset?.displayNameTh ?? draft.stylePreset}</StatusBadge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {studioPresets.stylePresets.map((p) => (
                      <Button
                        key={p.id}
                        size="sm"
                        variant={draft.stylePreset === p.id ? "primary" : "secondary"}
                        onClick={() => applyPreset(p.id)}
                      >
                        {p.icon ? `${p.icon} ` : ""}
                        {p.displayNameTh}
                      </Button>
                    ))}
                  </div>
                  {activePreset && <p className="text-xs text-text-muted">{activePreset.layoutSummaryTh}</p>}
                </Card>

                <Card className="space-y-3">
                  <h2 className="font-display text-sm font-semibold text-text">
                    Overlay Looks ({Object.keys(looksMap).length}) & ซับไทย ASS ({Object.keys(fontsMap).length} ฟอนต์)
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(looksMap).map(([id, look]) => (
                      <Button
                        key={id}
                        size="sm"
                        variant={draft.look === id ? "primary" : "secondary"}
                        onClick={() => updateStudioDraft({ look: id })}
                      >
                        {look.name}
                      </Button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="ass-font-select" className="text-xs font-medium text-text">
                        ฟอนต์ซับไตเติล (SIL OFL · Internal TTF Name)
                      </label>
                      <select
                        id="ass-font-select"
                        value={draft.subtitleFont}
                        onChange={(e) => updateStudioDraft({ subtitleFont: e.target.value })}
                        className="h-10 w-full rounded-md border border-border-input bg-surface-2 px-3 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {Object.entries(fontsMap).map(([key, font]) => (
                          <option key={key} value={font.name}>
                            {font.name} ({key})
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] text-text-muted">
                        Windows libass ต้องอ้างอิงชื่อ Internal TTF (เช่น Kanit ExtraBold) เพื่อป้องกันการสลับไป ArialMT
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="studio-product-select" className="text-xs font-medium text-text">
                        ผูกสินค้าจากแค็ตตาล็อก
                      </label>
                      <select
                        id="studio-product-select"
                        value={draft.productId}
                        onChange={(e) => handleProductChange(e.target.value)}
                        className="h-10 w-full rounded-md border border-border-input bg-surface-2 px-3 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <option value="">ไม่ผูกสินค้า</option>
                        {(spaceProducts.length ? spaceProducts : store.products).map((prod) => (
                          <option key={prod.id} value={prod.id}>
                            {prod.basketLabel} (฿{Math.round(prod.priceCents / 100)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-text">สไตล์สีซับ ASS (6 แบบ)</span>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(assStylesMap).map(([key, st]) => (
                        <Button
                          key={key}
                          size="sm"
                          variant={draft.subtitleAssStyle === key ? "primary" : "secondary"}
                          onClick={() => updateStudioDraft({ subtitleAssStyle: key })}
                        >
                          {st.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                </Card>

                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-text">ข้อความบนเฟรม</h2>
                    <Button size="sm" variant="secondary" onClick={applyCopyFromPack}>
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ดึงคำจากคลัง Copy Pack
                    </Button>
                  </div>
                  <TextInput
                    label="พาดหัวหลัก"
                    value={draft.headline}
                    onChange={(e) => updateStudioDraft({ headline: e.target.value })}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextInput
                      label="ราคาเต็ม (ขีดฆ่า)"
                      value={draft.priceOriginal}
                      onChange={(e) => updateStudioDraft({ priceOriginal: e.target.value })}
                    />
                    <TextInput
                      label="ราคาพิเศษ"
                      value={draft.priceSale}
                      onChange={(e) => updateStudioDraft({ priceSale: e.target.value })}
                    />
                  </div>
                  <TextInput
                    label="ป้ายกระตุ้น (FOMO Pill)"
                    value={draft.fomoText}
                    onChange={(e) => updateStudioDraft({ fomoText: e.target.value })}
                  />
                  <TextInput
                    label="ตัวอย่างซับไตเติล"
                    value={draft.subtitlePreview}
                    onChange={(e) => updateStudioDraft({ subtitlePreview: e.target.value })}
                  />
                </Card>
              </div>
            )}

            {tab === "grading_fx" && (
              <div className="space-y-4">
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-text">
                      Color Presets ({Object.keys(gradingPresetsMap).length})
                    </h2>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => applyGradingPreset({ bright: 0, contrast: 0, sat: 0, warm: 0, vig: 0, sharp: 0 })}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      รีเซ็ตสี
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(gradingPresetsMap).map(([name, values]) => (
                      <Button key={name} size="sm" variant="secondary" onClick={() => applyGradingPreset(values)}>
                        {name}
                      </Button>
                    ))}
                  </div>
                </Card>

                <Card className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <RangeSlider
                    label="ความสว่าง (bright)"
                    value={draft.grading.bright}
                    min={-40}
                    max={40}
                    onChange={(bright) => updateStudioDraft({ grading: { ...draft.grading, bright } })}
                  />
                  <RangeSlider
                    label="คอนทราสต์ (contrast)"
                    value={draft.grading.contrast}
                    min={-40}
                    max={40}
                    onChange={(contrast) => updateStudioDraft({ grading: { ...draft.grading, contrast } })}
                  />
                  <RangeSlider
                    label="ความสดสี (sat)"
                    value={draft.grading.sat}
                    min={-100}
                    max={80}
                    onChange={(sat) => updateStudioDraft({ grading: { ...draft.grading, sat } })}
                  />
                  <RangeSlider
                    label="ความอุ่น (warm)"
                    value={draft.grading.warm}
                    min={-50}
                    max={50}
                    onChange={(warm) => updateStudioDraft({ grading: { ...draft.grading, warm } })}
                  />
                  <RangeSlider
                    label="ขอบมืด (vig)"
                    value={draft.grading.vig}
                    min={0}
                    max={80}
                    onChange={(vig) => updateStudioDraft({ grading: { ...draft.grading, vig } })}
                  />
                  <RangeSlider
                    label="ความคม (sharp)"
                    value={draft.grading.sharp}
                    min={0}
                    max={100}
                    onChange={(sharp) => updateStudioDraft({ grading: { ...draft.grading, sharp } })}
                  />
                </Card>

                <Card className="space-y-3">
                  <h2 className="font-display text-sm font-semibold text-text">
                    Overlay Effects ({studioPresets.overlayEffects.length} รายการ)
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {studioPresets.overlayEffects.map((fx) => {
                      const active = draft.fxFlags.includes(fx.id);
                      return (
                        <Button
                          key={fx.id}
                          size="sm"
                          variant={active ? "primary" : "secondary"}
                          aria-pressed={active}
                          onClick={() => toggleFx(fx.id)}
                        >
                          {fx.nameTh}
                        </Button>
                      );
                    })}
                  </div>
                  <Switch
                    label="แสดงเส้น Safe Zone 9:16"
                    description="ช่วยเช็กขอบเขตข้อความไม่ให้ชนไอคอน TikTok / Reels / Shorts"
                    checked={showSafeZones}
                    onChange={setShowSafeZones}
                  />
                </Card>
              </div>
            )}

            {tab === "export" && (
              <Card className="space-y-4">
                <h2 className="font-display text-sm font-semibold text-text">การตัดต่อ เสียงประกอบ และการเรนเดอร์</h2>
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-text">โหมดการตัดต่อ</span>
                  <div className="overflow-x-auto max-w-full">
                    <SegmentedControl<EditMode>
                      label="โหมดการตัดต่อในสตูดิโอ"
                      value={draft.editMode}
                      onChange={(editMode) => updateStudioDraft({ editMode })}
                      options={[
                        { value: "raw", label: "raw" },
                        { value: "remix", label: "remix" },
                        { value: "merge", label: "merge" },
                        { value: "talk", label: "talk" },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-text">ฟุตเทจที่เลือก ({selectedFootage.length})</span>
                    <Button size="sm" variant="ghost" onClick={() => navigate("/footage")}>
                      <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      เปลี่ยนฟุตเทจ
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedFootage.length ? (
                      selectedFootage.map((f) => (
                        <StatusBadge key={f.id} tone="neutral">
                          {f.name}
                        </StatusBadge>
                      ))
                    ) : (
                      <span className="text-xs text-warning">ยังไม่ได้เลือกฟุตเทจ (ระบบจะหยิบฟุตเทจที่ใช้น้อยสุดอัตโนมัติ)</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bgm-slot-select" className="text-xs font-medium text-text">
                      เพลงพื้นหลัง (CC0 · -14 LUFS)
                    </label>
                    <select
                      id="bgm-slot-select"
                      value={bgmSlot}
                      onChange={(e) => setBgmSlot(e.target.value)}
                      className="h-10 w-full rounded-md border border-border-input bg-surface-2 px-3 text-sm text-text"
                    >
                      {mediaSpec.bgmLibrary.slots.map((b) => (
                        <option key={b.slot} value={b.slot}>
                          {b.slot} — {b.mood}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sfx-slot-select" className="text-xs font-medium text-text">
                      เสียงเอฟเฟกต์เปิด (SFX)
                    </label>
                    <select
                      id="sfx-slot-select"
                      value={sfxSlot}
                      onChange={(e) => setSfxSlot(e.target.value)}
                      className="h-10 w-full rounded-md border border-border-input bg-surface-2 px-3 text-sm text-text"
                    >
                      {mediaSpec.sfxLibrary.slots.map((s) => (
                        <option key={s.slot} value={s.slot}>
                          {s.slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Button variant="secondary" onClick={() => setTplOpen(true)}>
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                    บันทึกเป็นเทมเพลต
                  </Button>
                  <Button onClick={handleRender}>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    เรนเดอร์คลิป 1080×1920
                  </Button>
                </div>
              </Card>
            )}
          </div>

          <aside className="xl:sticky xl:top-20 flex flex-col items-center gap-3">
            <StudioCanvasFrame
              headline={previewHeadline}
              priceOriginal={draft.priceOriginal}
              priceSale={draft.priceSale}
              fomoText={draft.fomoText}
              subtitlePreview={draft.subtitlePreview}
              showSafeZones={showSafeZones}
              presetLabel={activePreset?.displayNameTh ?? draft.stylePreset}
              lookLabel={looksMap[draft.look]?.name ?? draft.look}
              fontLabel={draft.subtitleFont}
              fxFlags={draft.fxFlags}
              filterStyle={filterCss}
            />
            <div className="flex flex-wrap justify-center gap-2 w-full max-w-[340px]">
              <Button className="w-full" onClick={handleRender}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                เรนเดอร์คลิปเข้าตรวจงาน
              </Button>
            </div>
          </aside>
        </div>
      </ScreenStateFrame>

      <Dialog
        open={tplOpen}
        title="บันทึกเทมเพลตสตูดิโอ"
        description="เก็บค่า Preset, Overlay Look และฟอนต์ซับปัจจุบันไว้ใช้ซ้ำในคลิกเดียว"
        onClose={() => setTplOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTplOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="save-template-form">
              บันทึกเทมเพลต
            </Button>
          </>
        }
      >
        <form id="save-template-form" onSubmit={handleSaveTemplate} className="space-y-3">
          <TextInput
            label="ชื่อเทมเพลต"
            placeholder="เช่น สไตล์รีวิวโต๊ะทำงาน"
            value={tplName}
            error={tplError}
            onChange={(e) => {
              setTplName(e.target.value);
              if (tplError) setTplError(undefined);
            }}
          />
        </form>
      </Dialog>
    </AppShell>
  );
}
