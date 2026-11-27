import * as React from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Bot,
  CalendarClock,
  CheckSquare,
  Clapperboard,
  Film,
  FileText,
  Home,
  LogIn,
  Menu,
  Palette,
  Settings,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Button, cn, Dialog, SegmentedControl, StatusBadge, TextInput } from "@primitives";
import { useAppData } from "@/lib/data-layer";
import type { UiPreviewState } from "@/types/domain";
import { AgentChatDrawer } from "./AgentChatDrawer";

const NAV_ITEMS = [
  { to: "/", label: "ภาพรวม (S-01)", icon: Home, end: true },
  { to: "/accounts", label: "แชนเนล (S-02)", icon: Users },
  { to: "/footage", label: "คลังฟุตเทจ (S-05)", icon: Film },
  { to: "/studio", label: "สตูดิโอ 9:16 (S-04)", icon: Clapperboard },
  { to: "/clips", label: "คลิปและตรวจงาน (S-06)", icon: CheckSquare },
  { to: "/queue", label: "คิวเผยแพร่ (S-07)", icon: CalendarClock },
  { to: "/texts", label: "คลังข้อความ & AI (S-08)", icon: FileText },
  { to: "/agent", label: "Agent MCP (S-10)", icon: Bot },
  { to: "/settings", label: "ตั้งค่า & โควตา (S-09)", icon: Settings },
  { to: "/design", label: "Design Primitives", icon: Palette },
];

export function AppShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const {
    store,
    activeSpace,
    setActiveSpace,
    previewState,
    setPreviewState,
    setAgentDrawerOpen,
    toasts,
    dismissToast,
    backendMode,
    currentUser,
    workspacePlan,
    authDialogOpen,
    setAuthDialogOpen,
    login,
    signup,
    demoLogin,
    logout,
    pushToast,
  } = useAppData();

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [authTab, setAuthTab] = React.useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = React.useState("");
  const [authPassword, setAuthPassword] = React.useState("");
  const [authName, setAuthName] = React.useState("");
  const [authError, setAuthError] = React.useState<string | undefined>();
  const [authBusy, setAuthBusy] = React.useState(false);
  const location = useLocation();

  React.useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(undefined);
    setAuthBusy(true);
    try {
      if (authTab === "login") {
        await login(authEmail, authPassword);
      } else {
        await signup(authEmail, authPassword, authName);
      }
      setAuthPassword("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการยืนยันตัวตน");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDemoLogin = async () => {
    setAuthError(undefined);
    setAuthBusy(true);
    try {
      await demoLogin();
    } catch (err) {
      pushToast("danger", err instanceof Error ? err.message : "Demo login ไม่สำเร็จ");
    } finally {
      setAuthBusy(false);
    }
  };

  const navContent = (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center gap-2.5 px-2 py-2 border-b border-border">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent font-display font-bold">
          CJ
        </div>
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-text truncate">ClipJung Studio</p>
          <p className="text-xs text-text-muted truncate">{store.workspaceName}</p>
        </div>
      </div>

      <nav aria-label="เมนูหลัก" className="flex-1 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-fast",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  isActive ? "bg-surface-3 text-text" : "text-text-muted hover:bg-surface-2 hover:text-text",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                  {isActive && <span className="sr-only">(หน้าปัจจุบัน)</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border pt-3 space-y-2">
        <label htmlFor="space-select" className="block text-xs font-medium text-text-muted">
          แชนเนลที่เลือกอยู่
        </label>
        <select
          id="space-select"
          value={activeSpace.id}
          onChange={(e) => setActiveSpace(e.target.value)}
          className="h-9 w-full rounded-md border border-border-input bg-surface-2 px-2.5 text-xs text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {store.spaces.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg text-text flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-on-accent"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <aside className="hidden lg:block w-sidebar shrink-0 border-r border-border bg-bg-rail">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-bg/80"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="relative h-full w-64 border-r border-border bg-bg-rail shadow-modal">
            <button
              type="button"
              aria-label="ปิดเมนู"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-2 top-2 rounded-sm p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="เปิดเมนู"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md border border-border-input bg-surface-2 p-2 text-text lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-text truncate">{title}</h1>
              {subtitle && <p className="hidden sm:block text-xs text-text-muted truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="ui-state-select" className="sr-only">
              โหมดทดสอบสถานะ UI
            </label>
            <select
              id="ui-state-select"
              value={previewState}
              onChange={(e) => setPreviewState(e.target.value as UiPreviewState)}
              className="hidden sm:block h-8 rounded-sm border border-border-input bg-surface-2 px-2 text-xs text-text"
            >
              <option value="filled">State: Normal</option>
              <option value="empty">State: Empty</option>
              <option value="loading">State: Loading</option>
              <option value="error">State: Error</option>
              <option value="noperm">State: No Permission</option>
              <option value="long">State: Long Text (60+)</option>
            </select>
            {backendMode === "live" && (
              currentUser ? (
                <Button size="sm" variant="secondary" onClick={() => setAuthDialogOpen(true)}>
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">{currentUser.email}</span>
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={() => setAuthDialogOpen(true)}>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">เข้าสู่ระบบ</span>
                </Button>
              )
            )}
            <Button size="sm" variant="secondary" onClick={() => setAgentDrawerOpen(true)}>
              <Bot className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Agent</span>
            </Button>
          </div>
        </header>

        {backendMode === "live" && !currentUser && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 text-xs">
            <span className="text-text-muted">
              เชื่อมต่อเซิร์ฟเวอร์แล้ว · กรุณาเข้าสู่ระบบหรือใช้บัญชี Demo เพื่อบันทึกข้อมูลจริงลงฐานข้อมูล SQLite
            </span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" loading={authBusy} onClick={handleDemoLogin}>
                ทดลองบัญชี Demo (Dev)
              </Button>
              <Button size="sm" onClick={() => setAuthDialogOpen(true)}>
                เข้าสู่ระบบ / สมัครสมาชิก
              </Button>
            </div>
          </div>
        )}

        <main id="main-content" className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>

      <AgentChatDrawer />

      <Dialog
        open={authDialogOpen}
        title={currentUser ? "บัญชีผู้ใช้งาน ClipJung" : "เข้าสู่ระบบ / สมัครสมาชิก"}
        description={
          currentUser
            ? `ลงชื่อเข้าใช้ด้วย ${currentUser.email} · แพ็กเกจปัจจุบัน: ${workspacePlan.toUpperCase()}`
            : "ใช้ Email/Password หรือ Google OAuth ผ่าน HttpOnly Secure Cookie"
        }
        onClose={() => setAuthDialogOpen(false)}
      >
        {currentUser ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-md border border-border bg-surface-2 p-3 text-xs">
              <div>
                <p className="font-semibold text-text">{currentUser.name}</p>
                <p className="text-text-muted">{currentUser.email}</p>
              </div>
              <StatusBadge tone="success">{workspacePlan.toUpperCase()}</StatusBadge>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setAuthDialogOpen(false)}>
                ปิด
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await logout();
                  setAuthDialogOpen(false);
                }}
              >
                ออกจากระบบ
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <SegmentedControl
              label="เลือกเข้าสู่ระบบหรือสมัครสมาชิก"
              value={authTab}
              onChange={(v) => {
                setAuthTab(v);
                setAuthError(undefined);
              }}
              options={[
                { value: "login", label: "เข้าสู่ระบบ" },
                { value: "signup", label: "สมัครสมาชิกใหม่" },
              ]}
            />
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authTab === "signup" && (
                <TextInput
                  label="ชื่อผู้ใช้"
                  placeholder="เช่น กฤต ศิริ"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                />
              )}
              <TextInput
                label="อีเมล"
                type="email"
                placeholder="you@example.com"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
              />
              <TextInput
                label="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)"
                type="password"
                value={authPassword}
                error={authError}
                onChange={(e) => setAuthPassword(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="secondary" loading={authBusy} onClick={handleDemoLogin}>
                    เข้าใช้ Demo (Dev)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      window.location.href = "/api/auth/google/start";
                    }}
                  >
                    Google OAuth
                  </Button>
                </div>
                <Button type="submit" loading={authBusy}>
                  {authTab === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>

      {toasts.length > 0 && (
        <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full">
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.tone === "danger" ? "alert" : "status"}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3.5 py-2.5 text-xs text-text shadow-pop"
            >
              <span className="break-words">{t.message}</span>
              <button
                type="button"
                aria-label="ปิดการแจ้งเตือน"
                onClick={() => dismissToast(t.id)}
                className="text-text-muted hover:text-text"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
