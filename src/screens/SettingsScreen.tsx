import * as React from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, KeyRound, LogOut, Palette, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { Button, Card, Dialog, QuotaMeter, RangeSlider, SegmentedControl, StatusBadge, Switch, TextInput } from "@primitives";
import { AppShell } from "@/components/AppShell";
import { ScreenStateFrame } from "@/components/ScreenStateFrame";
import { useAppData, useEffectiveUiState } from "@/lib/data-layer";
import type { AppSettingsState } from "@/types/domain";

const LONG_VOICE_NAME =
  "Thai Studio Clear Narration Voice Model Configuration Long Name For Layout And Input Wrapping Verification";

export function SettingsScreen() {
  const {
    store,
    updateSettings,
    saveApiKey,
    resetDemoData,
    backendMode,
    currentUser,
    workspacePlan,
    subscriptionStatus,
    setAuthDialogOpen,
    logout,
    logoutAll,
    deleteAccount,
    startCheckout,
    openBillingPortal,
    cancelSubscription,
  } = useAppData();
  const uiState = useEffectiveUiState();
  const navigate = useNavigate();

  const [voiceInput, setVoiceInput] = React.useState(store.settings.ttsVoiceName);
  const [keyOpen, setKeyOpen] = React.useState(false);
  const [keyProvider, setKeyProvider] = React.useState("Google Gemini");
  const [keyLabel, setKeyLabel] = React.useState("BYOK Studio Key");
  const [keySecret, setKeySecret] = React.useState("");
  const [keyError, setKeyError] = React.useState<string | undefined>();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [privacyOpen, setPrivacyOpen] = React.useState(false);

  React.useEffect(() => {
    setVoiceInput(uiState === "long" ? LONG_VOICE_NAME : store.settings.ttsVoiceName);
  }, [store.settings.ttsVoiceName, uiState]);

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (keySecret.trim().length < 4) {
      setKeyError("กรุณากรอกคีย์อย่างน้อย 4 ตัวอักษร (ระบบเก็บเฉพาะ 4 ตัวท้ายในหน้าจอ)");
      return;
    }
    setKeyError(undefined);
    await saveApiKey(keyProvider, keyLabel, keySecret);
    setKeySecret("");
    setKeyOpen(false);
  };

  return (
    <AppShell title="ตั้งค่าระบบและโควตา (S-09)" subtitle="Auth, Stripe Billing, Claude Code CLI, BYOK API Keys และความปลอดภัย">
      <ScreenStateFrame
        emptyTitle="ยังไม่มีข้อมูลการตั้งค่า"
        emptyDescription="รีเซ็ตค่าเริ่มต้นเพื่อกู้คืนการตั้งค่ามาตรฐานของ ClipJung"
        emptyActionLabel="รีเซ็ตค่าเริ่มต้น"
        onEmptyAction={resetDemoData}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-text">บัญชีและความปลอดภัย</h2>
              <StatusBadge tone={currentUser ? "success" : "neutral"}>
                {backendMode === "live" ? (currentUser ? "Signed In" : "Guest") : "Offline Preview"}
              </StatusBadge>
            </div>
            <div className="rounded-md border border-border bg-surface-2 p-3 text-xs space-y-1">
              <p className="font-semibold text-text">{currentUser?.email ?? "ยังไม่ได้ลงชื่อเข้าใช้"}</p>
              <p className="text-text-muted">
                Workspace: {store.workspaceName} · HttpOnly Session Cookie + AES-256-GCM Secret Vault
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setAuthDialogOpen(true)}>
                {currentUser ? "ดูข้อมูลบัญชี" : "เข้าสู่ระบบ / สมัครสมาชิก"}
              </Button>
              {currentUser && (
                <>
                  <Button size="sm" variant="secondary" onClick={logout}>
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    ออกจากระบบ
                  </Button>
                  <Button size="sm" variant="secondary" onClick={logoutAll}>
                    ออกจากระบบทุกอุปกรณ์
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ลบบัญชีถาวร
                  </Button>
                </>
              )}
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-text">แพ็กเกจและการชำระเงิน (Stripe Test)</h2>
              <StatusBadge tone={subscriptionStatus === "active" ? "success" : "accent"}>
                {workspacePlan.toUpperCase()} · {subscriptionStatus}
              </StatusBadge>
            </div>
            <p className="text-xs text-text-muted">
              สถานะสิทธิ์อ้างอิงจาก Webhook บนฐานข้อมูลฝั่งเซิร์ฟเวอร์เท่านั้น ไม่ใช้แบบฟอร์มรับเลขบัตรในแอป และยกเลิกได้ใน 1 คลิก
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => startCheckout("pro")}>
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                อัปเกรด Pro (Stripe Checkout)
              </Button>
              <Button size="sm" variant="secondary" onClick={openBillingPortal}>
                จัดการบิล (Portal)
              </Button>
              <Button size="sm" variant="ghost" onClick={cancelSubscription}>
                ยกเลิกแพ็กเกจใน 1 คลิก
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPrivacyOpen(true)}>
                ผู้ประมวลผลข้อมูล (Privacy)
              </Button>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-text">Claude Code CLI & Runtime</h2>
              <StatusBadge tone={store.settings.claudeCliDetected ? "success" : "warning"}>
                {store.settings.claudeCliDetected ? "ตรวจพบ claude.exe" : "ไม่พบ CLI"}
              </StatusBadge>
            </div>

            <QuotaMeter
              label="Claude 5h Rate Window"
              percent={store.settings.claudeQuota5h}
              resetText="รีเซ็ตตามรอบ 5 ชม."
            />
            <QuotaMeter
              label="Claude 7d Rate Window"
              percent={store.settings.claudeQuota7d}
              resetText="โควตารายสัปดาห์"
            />

            <RangeSlider
              label="จำนวนเวิร์กเกอร์ FFmpeg พร้อมกัน"
              value={store.settings.parallelWorkers}
              min={1}
              max={4}
              unit=" เวิร์กเกอร์"
              onChange={(parallelWorkers) => updateSettings({ parallelWorkers })}
            />

            <div className="rounded-md border border-border bg-surface-2 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-text">
                <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
                <span>Electron Clean-Room Hardening</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge tone="success">7/7 Fuses Enabled</StatusBadge>
                <StatusBadge tone="success">Sandbox Strict</StatusBadge>
                <StatusBadge tone="success">Zod IPC Validation</StatusBadge>
                <StatusBadge tone="accent">Media Allowlist Active</StatusBadge>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-text">ผู้ให้บริการ BYOK & API Keys</h2>
              <Button size="sm" onClick={() => setKeyOpen(true)}>
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                เพิ่ม/อัปเดตคีย์
              </Button>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text">LLM Provider หลัก</span>
              <div className="overflow-x-auto max-w-full">
                <SegmentedControl<AppSettingsState["llmProvider"]>
                  label="ผู้ให้บริการ LLM หลัก"
                  value={store.settings.llmProvider}
                  onChange={(llmProvider) => updateSettings({ llmProvider })}
                  options={[
                    { value: "claude_cli", label: "Claude CLI" },
                    { value: "gemini", label: "Gemini" },
                    { value: "openai", label: "OpenAI" },
                    { value: "anthropic", label: "Anthropic" },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text">TTS Voice Provider</span>
              <div className="overflow-x-auto max-w-full">
                <SegmentedControl<AppSettingsState["ttsProvider"]>
                  label="ผู้ให้บริการเสียงพากย์"
                  value={store.settings.ttsProvider}
                  onChange={(ttsProvider) => updateSettings({ ttsProvider })}
                  options={[
                    { value: "elevenlabs", label: "ElevenLabs" },
                    { value: "azure", label: "Azure TTS" },
                    { value: "local_open", label: "Local Open TTS" },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 min-w-0">
                <TextInput label="ชื่อเสียงพากย์เริ่มต้น" value={voiceInput} onChange={(e) => setVoiceInput(e.target.value)} />
              </div>
              <Button size="md" variant="secondary" onClick={() => updateSettings({ ttsVoiceName: voiceInput })}>
                บันทึกชื่อเสียง
              </Button>
            </div>

            <ul className="space-y-2">
              {store.settings.apiKeys.map((k) => (
                <li
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-text">{k.provider}</p>
                    <p className="text-text-muted">{k.label}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-text-muted">••••{k.last4}</span>
                    <StatusBadge tone={k.configured ? "success" : "neutral"}>
                      {k.configured ? "พร้อมใช้" : "ยังไม่ได้ตั้ง"}
                    </StatusBadge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="lg:col-span-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <Switch
                label="แสดงผู้ช่วย Mascot ในหน้าจอทำงาน"
                description="สถานะ 6 ท่าทางสะอาดปลอดไฟล์ลิขสิทธิ์จากต้นทาง"
                checked={store.settings.mascotEnabled}
                onChange={(mascotEnabled) => updateSettings({ mascotEnabled })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate("/design")}>
                <Palette className="h-4 w-4" aria-hidden="true" />
                ดู Design Primitives
              </Button>
              <Button size="sm" variant="danger" onClick={resetDemoData}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                รีเซ็ตข้อมูลตัวอย่าง
              </Button>
            </div>
          </Card>
        </div>
      </ScreenStateFrame>

      <Dialog
        open={keyOpen}
        title="บันทึก BYOK API Key"
        description="คีย์จริงถูกเข้ารหัส AES-256-GCM ฝั่งเซิร์ฟเวอร์ และแสดงเฉพาะ 4 ตัวท้ายบนหน้าจอ"
        onClose={() => setKeyOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setKeyOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" form="save-key-form">
              บันทึกคีย์
            </Button>
          </>
        }
      >
        <form id="save-key-form" onSubmit={handleSaveKey} className="space-y-4">
          <TextInput label="ผู้ให้บริการ" value={keyProvider} onChange={(e) => setKeyProvider(e.target.value)} />
          <TextInput label="ป้ายชื่อคีย์" value={keyLabel} onChange={(e) => setKeyLabel(e.target.value)} />
          <TextInput
            label="API Key"
            type="password"
            placeholder="วางคีย์ที่นี่..."
            value={keySecret}
            error={keyError}
            onChange={(e) => {
              setKeySecret(e.target.value);
              if (keyError) setKeyError(undefined);
            }}
          />
        </form>
      </Dialog>

      <Dialog
        open={deleteOpen}
        title="ยืนยันการลบบัญชีและข้อมูลทั้งหมด"
        description="การกระทำนี้ย้อนกลับไม่ได้ ระบบจะลบ Workspace, ช่อง, คลิป, ฟุตเทจ และไฟล์เรนเดอร์ทั้งหมดของคุณทันที"
        onClose={() => setDeleteOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await deleteAccount();
                setDeleteOpen(false);
              }}
            >
              ลบบัญชีถาวร
            </Button>
          </>
        }
      >
        <p className="text-xs text-text-muted">บัญชีที่จะถูกลบ: {currentUser?.email}</p>
      </Dialog>

      <Dialog
        open={privacyOpen}
        title="นโยบายความเป็นส่วนตัว & รายชื่อผู้ประมวลผลข้อมูล"
        description="ClipJung ประมวลผลข้อมูลผ่านบริการทางการตามรายชื่อด้านล่างเท่านั้น"
        onClose={() => setPrivacyOpen(false)}
      >
        <ul className="space-y-2 text-xs text-text-muted">
          <li>• <strong className="text-text">Stripe</strong> — จัดการการสมัครสมาชิก Stripe Checkout และ Billing Portal</li>
          <li>• <strong className="text-text">Resend</strong> — ส่งอีเมลยืนยันตัวตน, รีเซ็ตรหัสผ่าน และแจ้งเตือนระบบ</li>
          <li>• <strong className="text-text">Supabase / Neon Postgres</strong> — ฐานข้อมูลหลักพร้อม Row Level Security</li>
          <li>• <strong className="text-text">Cloudflare R2</strong> — จัดเก็บไฟล์วิดีโอที่เรนเดอร์แล้ว (เฉพาะเมื่อส่งขึ้นคิวคลาวด์)</li>
          <li>• <strong className="text-text">Vercel</strong> — โฮสต์เว็บคอมพาเนียนและ OAuth Callbacks</li>
          <li>• <strong className="text-text">Official OAuth / BYOK SDKs</strong> — YouTube, TikTok, Meta, X, Shopee, Gemini, OpenAI, Anthropic, ElevenLabs ตามที่ผู้ใช้อนุญาต</li>
        </ul>
      </Dialog>
    </AppShell>
  );
}
