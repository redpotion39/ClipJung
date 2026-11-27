import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Sparkles, Wand2 } from "lucide-react";
import { Button, Card, SegmentedControl, StatusBadge, TextInput } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import { CLEAN_COPY_PACKS } from "@/lib/seed";
import type { AppSettingsState } from "@/types/domain";

const LONG_COPY_HEAD =
  "ตัวอย่างพาดหัวความยาวเกินหกสิบตัวอักษรจากคลังข้อความ Clean-Room เพื่อตรวจสอบการแสดงผลบนมือถือและเดสก์ท็อป";

export function TextsScreen() {
  const { store, updateStudioDraft, pushToast } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [packId, setPackId] = React.useState(CLEAN_COPY_PACKS[0].id);
  const [provider, setProvider] = React.useState<AppSettingsState["llmProvider"]>(store.settings.llmProvider);
  const [topic, setTopic] = React.useState(store.products[0]?.basketLabel ?? "รางเก็บสายไฟใต้โต๊ะ");
  const [tone, setTone] = React.useState("กระชับ ตรงประเด็น เน้นแก้ปัญหาจริง");
  const [generated, setGenerated] = React.useState({
    headline: "จัดสายไฟใต้โต๊ะให้เรียบร้อยใน **1 นาที**",
    fomo: "กดดูขนาดรางและโปรล่าสุดที่ปุ่มตะกร้า",
    caption: "เปลี่ยนโต๊ะทำงานรกให้ดูโล่งสะอาดขึ้นทันที ไม่ต้องเจาะผนังครับ",
    tags: "#จัดโต๊ะทำงาน #ของใช้ในบ้าน #รีวิวของดีบอกต่อ",
    voiceScript: "ใครสายไฟใต้โต๊ะพันกันทุกวัน ลองใช้รางหนีบแบบนี้ครับ ติดเสร็จในหนึ่งนาที โต๊ะโล่งขึ้นทันที",
  });

  const activePack = CLEAN_COPY_PACKS.find((p) => p.id === packId) ?? CLEAN_COPY_PACKS[0];

  const copyLine = async (text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // clipboard API may be blocked in headless/non-secure contexts
    }
    pushToast("info", "คัดลอกข้อความเรียบร้อย");
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim() || "สินค้าแนะนำประจำวัน";
    setGenerated({
      headline: `อัปเกรดด้วย ${cleanTopic} **จบปัญหาทันที**`,
      fomo: "เช็กราคาพิเศษรอบนี้ที่ตะกร้าด้านล่าง",
      caption: `สรุปจุดเด่นของ ${cleanTopic} แบบ${tone} ใช้งานจริงทุกวันคุ้มแน่นอนครับ`,
      tags: "#ClipJung #ของมันต้องมี #รีวิวสั้นกระชับ",
      voiceScript: `วันนี้พามาดู ${cleanTopic} แบบสั้นกระชับครับ ใช้งานง่ายเห็นผลชัด กดดูรายละเอียดเพิ่มเติมที่ตะกร้าได้เลย`,
    });
    pushToast("success", `สร้างชุดข้อความผ่าน BYOK (${provider}) แล้ว`);
  };

  const sendAllToStudio = () => {
    updateStudioDraft({
      headline: generated.headline,
      fomoText: generated.fomo,
      subtitlePreview: generated.voiceScript.slice(0, 64),
    });
    navigate("/studio");
  };

  return (
    <AppShell title="คลังข้อความและ AI Copy Router (S-08)" subtitle="ชุดข้อความ Clean-Room 6 หมวด + BYOK LLM Generator">
      <ScreenStateFrame
        emptyTitle="ยังไม่มีหมวดข้อความที่เลือก"
        emptyDescription="เลือกหมวดสินค้าหรือสร้างข้อความด้วย BYOK Provider เพื่อส่งเข้าสตูดิโอ"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-text">คลังข้อความ Clean-Room</h2>
              <StatusBadge tone="accent">{CLEAN_COPY_PACKS.length} หมวดหมู่</StatusBadge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CLEAN_COPY_PACKS.map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant={packId === p.id ? "primary" : "secondary"}
                  onClick={() => setPackId(p.id)}
                >
                  {p.labelTh}
                </Button>
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase text-text-muted">พาดหัวหลัก (Headlines)</h3>
              <ul className="space-y-2">
                {activePack.headlines.map((line, idx) => {
                  const text = uiState === "long" && idx === 0 ? LONG_COPY_HEAD : line;
                  return (
                    <li
                      key={line}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 p-2.5 text-sm"
                    >
                      <span className="text-text break-words min-w-0 flex-1">{text}</span>
                      <div className="flex gap-1.5 shrink-0">
                        <Button size="sm" variant="ghost" onClick={() => copyLine(text)}>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          คัดลอก
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            updateStudioDraft({ headline: text });
                            navigate("/studio");
                          }}
                        >
                          ส่งเข้าสตูดิโอ
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <h3 className="text-xs font-semibold uppercase text-text-muted">ป้ายกระตุ้น (FOMO Pills)</h3>
              <ul className="space-y-2">
                {activePack.fomoLines.map((line) => (
                  <li
                    key={line}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 p-2.5 text-sm"
                  >
                    <span className="text-text break-words min-w-0 flex-1">{line}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        updateStudioDraft({ fomoText: line });
                        navigate("/studio");
                      }}
                    >
                      ใช้เป็น FOMO
                    </Button>
                  </li>
                ))}
              </ul>

              <h3 className="text-xs font-semibold uppercase text-text-muted">บทพูดเปิดคลิป (Voice Hooks)</h3>
              <ul className="space-y-2">
                {activePack.voiceHooks.map((hook) => (
                  <li key={hook} className="rounded-md border border-border bg-surface-2 p-2.5 text-xs text-text-muted break-words">
                    {hook}
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-display text-base font-semibold text-text">สร้างชุดข้อความด้วย BYOK AI</h2>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-text">LLM Provider (BYOK)</span>
                <div className="overflow-x-auto max-w-full">
                  <SegmentedControl
                    label="เลือกผู้ให้บริการ AI"
                    value={provider}
                    onChange={setProvider}
                    options={[
                      { value: "claude_cli", label: "Claude CLI" },
                      { value: "gemini", label: "Gemini" },
                      { value: "openai", label: "OpenAI" },
                      { value: "anthropic", label: "Anthropic" },
                    ]}
                  />
                </div>
              </div>
              <TextInput label="สินค้าหรือหัวข้อคลิป" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <TextInput label="โทนภาษา" value={tone} onChange={(e) => setTone(e.target.value)} />
              <Button type="submit">
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                สร้างชุดข้อความตัวอย่าง (BYOK)
              </Button>
            </form>

            <div className="space-y-2.5 rounded-md border border-border bg-surface-2 p-3.5 text-xs">
              <p className="text-text break-words">
                <strong className="text-text-muted">Headline:</strong> {generated.headline}
              </p>
              <p className="text-text break-words">
                <strong className="text-text-muted">FOMO:</strong> {generated.fomo}
              </p>
              <p className="text-text break-words">
                <strong className="text-text-muted">Caption:</strong> {generated.caption}
              </p>
              <p className="text-accent break-words">{generated.tags}</p>
              <p className="text-text-muted break-words">
                <strong className="text-text">Voice Script:</strong> {generated.voiceScript}
              </p>
            </div>

            <Button className="w-full" onClick={sendAllToStudio}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              นำทั้งหมดเข้าสตูดิโอ 9:16
            </Button>
          </Card>
        </div>
      </ScreenStateFrame>
    </AppShell>
  );
}
