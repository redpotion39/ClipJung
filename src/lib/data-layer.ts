import * as React from "react";
import { useLocation } from "react-router-dom";
import type {
  AffiliateProduct,
  AppStateStore,
  AuthUserInfo,
  ClipItem,
  ClipStage,
  SocialPlatform,
  Space,
  StudioDraft,
  UiPreviewState,
  WorkspaceSummary,
} from "@/types/domain";
import { apiFetch } from "./api-client";
import { INITIAL_SEED } from "./seed";

const STORAGE_KEY = "clipjung_cleanroom_state_v1";

function loadStore(): AppStateStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStateStore;
      if (parsed && Array.isArray(parsed.spaces) && parsed.spaces.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to clean seed
  }
  return structuredClone(INITIAL_SEED);
}

function saveStore(store: AppStateStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota issue in restricted browser contexts
  }
}

export interface ToastItem {
  id: string;
  tone: "info" | "success" | "warning" | "danger";
  message: string;
}

export interface AppDataContextValue {
  store: AppStateStore;
  activeSpace: Space;
  previewState: UiPreviewState;
  setPreviewState: (next: UiPreviewState) => void;
  agentDrawerOpen: boolean;
  setAgentDrawerOpen: (open: boolean) => void;
  toasts: ToastItem[];
  pushToast: (tone: ToastItem["tone"], message: string) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
  setActiveSpace: (id: string) => void;
  createSpace: (input: { name: string; groupName: string; template: string; platforms: SocialPlatform[]; clipsPerDay: number }) => Promise<Space>;
  toggleSpaceStatus: (id: string) => Promise<void>;
  updateSpaceSettings: (id: string, patch: Partial<Space>) => Promise<void>;
  syncAffiliateProducts: (spaceId: string) => Promise<number>;
  addSampleFootage: (spaceId: string, name: string, folder: string) => Promise<void>;
  updateStudioDraft: (patch: Partial<StudioDraft>) => void;
  renderClipFromStudio: (draftPatch?: Partial<StudioDraft>) => Promise<ClipItem>;
  saveStudioTemplate: (name: string) => Promise<void>;
  transitionClipStage: (clipId: string, stage: ClipStage) => Promise<void>;
  reviseClipMeta: (clipId: string, headline: string, caption: string) => Promise<void>;
  postClipNow: (clipId: string) => Promise<void>;
  retryClipPublish: (clipId: string) => Promise<void>;
  cancelClipSchedule: (clipId: string) => Promise<void>;
  sendAgentMessage: (promptText: string) => Promise<void>;
  resolveConfirmation: (msgId: string, approved: boolean) => Promise<void>;
  updateSettings: (patch: Partial<AppStateStore["settings"]>) => Promise<void>;
  toggleFootageSelection: (footageId: string) => void;
  applyTemplateToStudio: (templateId: string) => void;
  saveApiKey: (provider: string, label: string, keyValue: string) => Promise<void>;
  togglePlatformConnection: (spaceId: string, platform: SocialPlatform) => Promise<void>;
  backendMode: "live" | "offline_demo";
  currentUser: AuthUserInfo | null;
  workspaceId: string | null;
  workspacePlan: WorkspaceSummary["plan"];
  subscriptionStatus: string;
  authDialogOpen: boolean;
  setAuthDialogOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string, workspaceName?: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  startCheckout: (plan: "pro" | "team") => Promise<void>;
  openBillingPortal: () => Promise<void>;
  cancelSubscription: () => Promise<void>;
}

const AppDataContext = React.createContext<AppDataContextValue | null>(null);

interface BootstrapPayload {
  workspace: WorkspaceSummary;
  spaces: Space[];
  footage: AppStateStore["footage"];
  products: AffiliateProduct[];
  clips: ClipItem[];
  templates: AppStateStore["templates"];
  snapshots: AppStateStore["snapshots"];
  events: AppStateStore["events"];
  agentMessages: AppStateStore["agentMessages"];
  settings: AppStateStore["settings"];
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = React.useState<AppStateStore>(loadStore);
  const [previewState, setPreviewState] = React.useState<UiPreviewState>("filled");
  const [agentDrawerOpen, setAgentDrawerOpen] = React.useState(false);
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const [backendMode, setBackendMode] = React.useState<"live" | "offline_demo">("offline_demo");
  const [currentUser, setCurrentUser] = React.useState<AuthUserInfo | null>(null);
  const [workspaceMeta, setWorkspaceMeta] = React.useState<WorkspaceSummary | null>(null);
  const [authDialogOpen, setAuthDialogOpen] = React.useState(false);

  const updateStore = React.useCallback((updater: (prev: AppStateStore) => AppStateStore) => {
    setStore((prev) => {
      const next = updater(prev);
      saveStore(next);
      return next;
    });
  }, []);

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = React.useCallback((tone: ToastItem["tone"], message: string) => {
    const id = `ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const hydrateFromBackend = React.useCallback(async (wsId?: string) => {
    const qs = wsId ? `?workspaceId=${encodeURIComponent(wsId)}` : "";
    const boot = await apiFetch<BootstrapPayload>(`/api/workspace/bootstrap${qs}`);
    setWorkspaceMeta(boot.workspace);
    setStore((prev) => {
      const firstSpaceId = boot.spaces[0]?.id ?? prev.activeSpaceId;
      const keepActive = boot.spaces.some((s) => s.id === prev.activeSpaceId) ? prev.activeSpaceId : firstSpaceId;
      return {
        ...prev,
        workspaceName: boot.workspace.name,
        timezone: boot.workspace.timezone,
        activeSpaceId: keepActive,
        spaces: boot.spaces.length ? boot.spaces : prev.spaces,
        footage: boot.footage,
        products: boot.products,
        clips: boot.clips,
        templates: boot.templates,
        snapshots: boot.snapshots.length ? boot.snapshots : prev.snapshots,
        events: boot.events,
        agentMessages: boot.agentMessages,
        studioDraft: {
          ...prev.studioDraft,
          spaceId: keepActive,
        },
        settings: boot.settings,
      };
    });
  }, []);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        await apiFetch<{ ok: boolean }>("/api/health");
        if (!active) return;
        setBackendMode("live");
        const me = await apiFetch<{
          authenticated: boolean;
          user: AuthUserInfo | null;
          workspaces: Array<{ id: string }>;
        }>("/api/auth/me");
        if (!active) return;
        if (me.authenticated && me.user) {
          setCurrentUser(me.user);
          await hydrateFromBackend(me.workspaces[0]?.id);
        }
      } catch {
        if (active) setBackendMode("offline_demo");
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateFromBackend]);

  const activeSpace = React.useMemo(
    () => store.spaces.find((s) => s.id === store.activeSpaceId) ?? store.spaces[0],
    [store.spaces, store.activeSpaceId],
  );

  const isLiveAuthed = backendMode === "live" && Boolean(currentUser && workspaceMeta);

  const login = React.useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ user: AuthUserInfo; workspaces: Array<{ id: string }> }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setCurrentUser(res.user);
      await hydrateFromBackend(res.workspaces[0]?.id);
      setAuthDialogOpen(false);
      pushToast("success", `เข้าสู่ระบบ ${res.user.email} เรียบร้อย`);
    },
    [hydrateFromBackend, pushToast],
  );

  const signup = React.useCallback(
    async (email: string, password: string, name: string, workspaceName?: string) => {
      const res = await apiFetch<{ user: AuthUserInfo; workspaces: Array<{ id: string }> }>("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({ email, password, name, workspaceName }),
      });
      setCurrentUser(res.user);
      await hydrateFromBackend(res.workspaces[0]?.id);
      setAuthDialogOpen(false);
      pushToast("success", "สมัครสมาชิกและสร้าง Workspace เรียบร้อย (ส่งอีเมลยืนยันแล้ว)");
    },
    [hydrateFromBackend, pushToast],
  );

  const demoLogin = React.useCallback(async () => {
    const res = await apiFetch<{ user: AuthUserInfo; workspaces: Array<{ id: string }> }>("/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({}),
    });
    setCurrentUser(res.user);
    await hydrateFromBackend(res.workspaces[0]?.id);
    setAuthDialogOpen(false);
    pushToast("success", "เข้าสู่ระบบบัญชี Demo และซิงก์ข้อมูลจาก SQLite แล้ว");
  }, [hydrateFromBackend, pushToast]);

  const logout = React.useCallback(async () => {
    if (backendMode === "live") {
      await apiFetch("/api/auth/logout", { method: "POST", body: "{}" });
    }
    setCurrentUser(null);
    setWorkspaceMeta(null);
    pushToast("info", "ออกจากระบบเรียบร้อย");
  }, [backendMode, pushToast]);

  const logoutAll = React.useCallback(async () => {
    if (backendMode === "live" && currentUser) {
      await apiFetch("/api/auth/logout-all", { method: "POST", body: "{}" });
    }
    setCurrentUser(null);
    setWorkspaceMeta(null);
    pushToast("info", "ยกเลิกเซสชันทุกอุปกรณ์เรียบร้อย");
  }, [backendMode, currentUser, pushToast]);

  const deleteAccount = React.useCallback(async () => {
    if (backendMode === "live" && currentUser) {
      await apiFetch("/api/auth/account", { method: "DELETE" });
    }
    setCurrentUser(null);
    setWorkspaceMeta(null);
    const fresh = structuredClone(INITIAL_SEED);
    saveStore(fresh);
    setStore(fresh);
    pushToast("success", "ลบบัญชีและข้อมูลทั้งหมดออกจากระบบแล้ว");
  }, [backendMode, currentUser, pushToast]);

  const startCheckout = React.useCallback(
    async (plan: "pro" | "team") => {
      if (!isLiveAuthed || !workspaceMeta) {
        pushToast("warning", "กรุณาเข้าสู่ระบบขณะเชื่อมต่อ Backend ก่อนอัปเกรดแพ็กเกจ");
        return;
      }
      const res = await apiFetch<{ url: string }>("/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ workspaceId: workspaceMeta.id, plan }),
      });
      if (res.url) window.open(res.url, "_blank", "noopener");
    },
    [isLiveAuthed, pushToast, workspaceMeta],
  );

  const openBillingPortal = React.useCallback(async () => {
    if (!isLiveAuthed || !workspaceMeta) {
      pushToast("warning", "กรุณาเข้าสู่ระบบก่อนเปิด Customer Portal");
      return;
    }
    const res = await apiFetch<{ url: string }>("/api/billing/portal", {
      method: "POST",
      body: JSON.stringify({ workspaceId: workspaceMeta.id }),
    });
    if (res.url) window.open(res.url, "_blank", "noopener");
  }, [isLiveAuthed, pushToast, workspaceMeta]);

  const cancelSubscription = React.useCallback(async () => {
    if (!isLiveAuthed || !workspaceMeta) {
      pushToast("warning", "กรุณาเข้าสู่ระบบก่อนยกเลิกแพ็กเกจ");
      return;
    }
    const res = await apiFetch<{ plan: WorkspaceSummary["plan"]; subscriptionStatus: string }>("/api/billing/cancel", {
      method: "POST",
      body: JSON.stringify({ workspaceId: workspaceMeta.id }),
    });
    setWorkspaceMeta((prev) => (prev ? { ...prev, plan: res.plan, subscriptionStatus: res.subscriptionStatus } : prev));
    pushToast("info", "ยกเลิกการต่ออายุแพ็กเกจแล้ว (1-click cancel)");
  }, [isLiveAuthed, pushToast, workspaceMeta]);

  const resetDemoData = React.useCallback(() => {
    const fresh = structuredClone(INITIAL_SEED);
    saveStore(fresh);
    setStore(fresh);
    setPreviewState("filled");
    pushToast("info", "รีเซ็ตข้อมูลตัวอย่าง Clean-Room เรียบร้อย");
  }, [pushToast]);

  const setActiveSpace = React.useCallback(
    (id: string) => {
      updateStore((prev) => ({
        ...prev,
        activeSpaceId: id,
        studioDraft: { ...prev.studioDraft, spaceId: id },
      }));
    },
    [updateStore],
  );

  const createSpace = React.useCallback(
    async (input: { name: string; groupName: string; template: string; platforms: SocialPlatform[]; clipsPerDay: number }) => {
      if (isLiveAuthed && workspaceMeta) {
        const res = await apiFetch<{ space: Space }>("/api/spaces", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, ...input }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `สร้างแชนเนล '${res.space.name}' ลงฐานข้อมูลแล้ว`);
        return res.space;
      }

      const id = `sp-${Date.now().toString(36)}`;
      const created: Space = {
        id,
        name: input.name.trim(),
        groupName: input.groupName.trim() || "General",
        platforms: input.platforms.length ? input.platforms : ["tiktok"],
        niche: input.template,
        template: input.template,
        goalTarget: 10000,
        startFollowers: 0,
        currentFollowers: 0,
        clipsPerDay: input.clipsPerDay,
        postTimes: ["11:00", "18:00", "20:30"],
        windowFrom: "10:00",
        windowTo: "22:00",
        aheadDays: 3,
        status: "active",
        requireApproval: true,
        autopilotEnabled: false,
        voiceProvider: "elevenlabs",
        voiceId: "th-narration-clean",
        imageProvider: "gemini",
        connectedPlatforms: {
          tiktok: { connected: input.platforms.includes("tiktok"), handle: input.platforms.includes("tiktok") ? "@channel.new" : "" },
          youtube: { connected: input.platforms.includes("youtube"), handle: input.platforms.includes("youtube") ? "Channel Shorts" : "" },
          facebook: { connected: input.platforms.includes("facebook"), handle: "" },
          instagram: { connected: input.platforms.includes("instagram"), handle: "" },
          x: { connected: input.platforms.includes("x"), handle: "" },
        },
        createdAt: new Date().toISOString(),
      };
      updateStore((prev) => ({
        ...prev,
        activeSpaceId: id,
        spaces: [created, ...prev.spaces],
        events: [
          {
            id: `ev-${Date.now()}`,
            spaceId: id,
            kind: "system",
            summary: `สร้างแชนเนลใหม่ '${created.name}'`,
            detail: `Preset: ${created.template} · ${created.clipsPerDay} คลิป/วัน`,
            createdAt: new Date().toISOString(),
          },
          ...prev.events,
        ],
      }));
      pushToast("success", `สร้างแชนเนล '${created.name}' เรียบร้อย`);
      return created;
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const toggleSpaceStatus = React.useCallback(
    async (id: string) => {
      const target = store.spaces.find((s) => s.id === id);
      const nextStatus = target?.status === "active" ? "paused" : "active";
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/spaces/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("info", "อัปเดตสถานะแชนเนลลงฐานข้อมูลแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        spaces: prev.spaces.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)),
      }));
      pushToast("info", "อัปเดตสถานะแชนเนลแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, store.spaces, updateStore, workspaceMeta],
  );

  const updateSpaceSettings = React.useCallback(
    async (id: string, patch: Partial<Space>) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/spaces/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "บันทึกการตั้งค่าแชนเนลลงฐานข้อมูลแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        spaces: prev.spaces.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      pushToast("success", "บันทึกการตั้งค่าแชนเนลแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const syncAffiliateProducts = React.useCallback(
    async (spaceId: string) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/products/sync", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, spaceId, source: "shopee" }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "ซิงก์ข้อมูลสินค้า Affiliate ลงฐานข้อมูลแล้ว");
        return 1;
      }
      const extra: AffiliateProduct = {
        id: `pr-${Date.now()}`,
        spaceId,
        externalId: `API-${Math.floor(10000 + Math.random() * 89999)}`,
        sourcePlatform: "shopee",
        title: "โคมไฟตั้งโต๊ะไร้สายปรับแสง 3 ระดับพร้อมพอร์ต USB-C",
        shopName: "LightHome Official",
        category: "home",
        basketLabel: "โคมไฟตั้งโต๊ะไร้สาย",
        priceCents: 27900,
        originalPriceCents: 45000,
        currency: "THB",
        commissionBps: 1100,
        commissionCents: 3069,
        stockCount: 156,
        soldCount: 420,
        sellingAngle: "ถนอมสายตาและเคลื่อนย้ายได้ทุกมุมบ้าน",
      };
      updateStore((prev) => ({
        ...prev,
        products: [extra, ...prev.products],
        events: [
          {
            id: `ev-${Date.now()}`,
            spaceId,
            kind: "system",
            summary: "ซิงก์แค็ตตาล็อกสินค้าผ่าน Official Affiliate API (+1 SKU)",
            detail: extra.title,
            createdAt: new Date().toISOString(),
          },
          ...prev.events,
        ],
      }));
      pushToast("success", "ซิงก์ข้อมูลสินค้า Affiliate เรียบร้อย");
      return 1;
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const addSampleFootage = React.useCallback(
    async (spaceId: string, name: string, folder: string) => {
      const cleanName = name.trim() || `clip_${Date.now().toString().slice(-4)}.mp4`;
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/footage", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, spaceId, name: cleanName, folder: folder || "intake" }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `เพิ่มฟุตเทจ '${cleanName}' ลงฐานข้อมูลแล้ว`);
        return;
      }
      updateStore((prev) => ({
        ...prev,
        footage: [
          {
            id: `ft-${Date.now()}`,
            spaceId,
            name: cleanName,
            path: `D:\\Footage\\Intake\\${cleanName}`,
            folder: folder || "intake",
            durationSec: 15.2,
            width: 1080,
            height: 1920,
            uses: 0,
            maxUses: 3,
            status: "new",
            transcriptPreview: "เพิ่มเข้าระบบผ่านคลังฟุตเทจ / QR Phone-In",
            addedAt: new Date().toISOString(),
          },
          ...prev.footage,
        ],
      }));
      pushToast("success", `เพิ่มฟุตเทจ '${cleanName}' เข้าคลังแล้ว`);
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const updateStudioDraft = React.useCallback(
    (patch: Partial<StudioDraft>) => {
      updateStore((prev) => ({
        ...prev,
        studioDraft: { ...prev.studioDraft, ...patch },
      }));
    },
    [updateStore],
  );

  const renderClipFromStudio = React.useCallback(
    async (draftPatch?: Partial<StudioDraft>) => {
      const d = { ...store.studioDraft, ...draftPatch };
      const space = store.spaces.find((s) => s.id === d.spaceId) ?? activeSpace;
      const title = d.headline.replace(/\*\*/g, "") || "คลิปใหม่จาก Studio";

      if (isLiveAuthed && workspaceMeta) {
        const res = await apiFetch<{ clip: ClipItem; renderBytes: number }>("/api/clips", {
          method: "POST",
          body: JSON.stringify({
            workspaceId: workspaceMeta.id,
            spaceId: space.id,
            productId: d.productId || undefined,
            title,
            headline: d.headline,
            fomoText: d.fomoText,
            subtitlePreview: d.subtitlePreview,
            subtitleFont: d.subtitleFont,
            stylePreset: d.stylePreset,
            editMode: d.editMode,
            platforms: space.platforms,
            selectedFootageIds: d.selectedFootageIds,
            grading: {
              bright: d.grading.bright,
              contrast: d.grading.contrast,
              sat: d.grading.sat,
            },
          }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `เรนเดอร์ MP4 จริง (${Math.round(res.renderBytes / 1024)} KB) เข้าหน้าตรวจงานแล้ว`);
        return res.clip;
      }

      const clipId = `cl-${Date.now().toString().slice(-5)}`;
      const newClip: ClipItem = {
        id: clipId,
        spaceId: space.id,
        productId: d.productId || undefined,
        title,
        headline: d.headline,
        fomoText: d.fomoText,
        subtitlePreview: d.subtitlePreview,
        stylePreset: d.stylePreset,
        editMode: d.editMode,
        stage: "review",
        progress: 100,
        durationSec: 16,
        caption: `${title} · ${d.fomoText}`,
        platforms: space.platforms,
        viewsCount: 0,
        createdAt: new Date().toISOString(),
      };
      updateStore((prev) => ({
        ...prev,
        studioDraft: d,
        clips: [newClip, ...prev.clips],
        footage: prev.footage.map((f) =>
          d.selectedFootageIds.includes(f.id) ? { ...f, uses: f.uses + 1, status: "used" } : f,
        ),
        events: [
          {
            id: `ev-${Date.now()}`,
            spaceId: space.id,
            kind: "review",
            summary: `เรนเดอร์คลิป '${newClip.title}' เสร็จสมบูรณ์และรอตรวจ`,
            detail: `1080x1920 · Font: ${d.subtitleFont} · Mode: ${d.editMode}`,
            createdAt: new Date().toISOString(),
          },
          ...prev.events,
        ],
      }));
      pushToast("success", `เรนเดอร์คลิป '${newClip.title}' เข้าสู่หน้าตรวจงานแล้ว`);
      return newClip;
    },
    [activeSpace, hydrateFromBackend, isLiveAuthed, pushToast, store.spaces, store.studioDraft, updateStore, workspaceMeta],
  );

  const saveStudioTemplate = React.useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/templates", {
          method: "POST",
          body: JSON.stringify({
            workspaceId: workspaceMeta.id,
            name: clean,
            stylePreset: store.studioDraft.stylePreset,
            look: store.studioDraft.look,
            subtitleFont: store.studioDraft.subtitleFont,
          }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `บันทึกเทมเพลต '${clean}' ลงฐานข้อมูลแล้ว`);
        return;
      }
      updateStore((prev) => ({
        ...prev,
        templates: [
          {
            id: `tp-${Date.now()}`,
            name: clean,
            stylePreset: prev.studioDraft.stylePreset,
            look: prev.studioDraft.look,
            subtitleFont: prev.studioDraft.subtitleFont,
            updatedAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.templates,
        ],
      }));
      pushToast("success", `บันทึกเทมเพลต '${clean}' แล้ว`);
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, store.studioDraft.look, store.studioDraft.stylePreset, store.studioDraft.subtitleFont, updateStore, workspaceMeta],
  );

  const transitionClipStage = React.useCallback(
    async (clipId: string, stage: ClipStage) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/clips/${encodeURIComponent(clipId)}`, {
          method: "PATCH",
          body: JSON.stringify({ stage }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `เปลี่ยนสถานะคลิปเป็น '${stage}' แล้ว`);
        return;
      }
      const slot = new Date(Date.now() + 3600_000).toISOString();
      updateStore((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                stage,
                scheduledAt: stage === "scheduled" ? c.scheduledAt ?? slot : c.scheduledAt,
                postedAt: stage === "posted" ? new Date().toISOString() : c.postedAt,
              }
            : c,
        ),
      }));
      pushToast("success", `เปลี่ยนสถานะคลิปเป็น '${stage}' แล้ว`);
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const reviseClipMeta = React.useCallback(
    async (clipId: string, headline: string, caption: string) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/clips/${encodeURIComponent(clipId)}`, {
          method: "PATCH",
          body: JSON.stringify({ headline, caption }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "บันทึกการแก้ไขข้อความคลิปลงฐานข้อมูลแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === clipId ? { ...c, headline, title: headline.replace(/\*\*/g, ""), caption } : c,
        ),
      }));
      pushToast("success", "บันทึกการแก้ไขข้อความคลิปแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const postClipNow = React.useCallback(
    async (clipId: string) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/clips/${encodeURIComponent(clipId)}/publish`, {
          method: "POST",
          body: JSON.stringify({ idempotencyKey: `${clipId}-manual` }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "ส่งคลิปเผยแพร่และบันทึกลงฐานข้อมูลเรียบร้อย");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                stage: "posted",
                postError: undefined,
                postedAt: new Date().toISOString(),
                postUrl: `https://example.com/post/${clipId}`,
              }
            : c,
        ),
        events: [
          {
            id: `ev-${Date.now()}`,
            kind: "posted",
            summary: `เผยแพร่คลิป #${clipId} ผ่าน Official OAuth API สำเร็จ`,
            detail: "Idempotency key committed",
            createdAt: new Date().toISOString(),
          },
          ...prev.events,
        ],
      }));
      pushToast("success", "ส่งคลิปเผยแพร่เรียบร้อย");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const retryClipPublish = React.useCallback(
    async (clipId: string) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/clips/${encodeURIComponent(clipId)}/retry`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "ลองเผยแพร่ใหม่สำเร็จแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === clipId ? { ...c, postError: undefined, stage: "posted", postedAt: new Date().toISOString() } : c)),
      }));
      pushToast("success", "ลองเผยแพร่ใหม่สำเร็จแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const cancelClipSchedule = React.useCallback(
    async (clipId: string) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/clips/${encodeURIComponent(clipId)}/schedule`, { method: "DELETE" });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("info", "ยกเลิกคิวและย้ายคลิปกลับไปรอตรวจแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === clipId ? { ...c, stage: "review", scheduledAt: undefined } : c)),
      }));
      pushToast("info", "ยกเลิกคิวและย้ายคลิปกลับไปรอตรวจแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const sendAgentMessage = React.useCallback(
    async (promptText: string) => {
      const q = promptText.trim();
      if (!q) return;
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/agent/messages", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, spaceName: activeSpace.name, prompt: q }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        return;
      }
      const userId = `ag-${Date.now()}-u`;
      const botId = `ag-${Date.now()}-a`;
      const wantsSchedule = /คิว|โพสต์|schedule|post|ตัด/i.test(q);
      updateStore((prev) => ({
        ...prev,
        agentMessages: [
          ...prev.agentMessages,
          { id: userId, role: "user", body: q, createdAt: new Date().toISOString() },
          wantsSchedule
            ? {
                id: botId,
                role: "assistant",
                body: "ตรวจสอบบัญชีและสถานะคิวผ่าน MCP tool `queue_status` แล้ว กรุณายืนยันการดำเนินการที่ต้องขออนุมัติ:",
                createdAt: new Date().toISOString(),
                confirmation: {
                  toolName: "schedule_post",
                  summaryTh: "จัดตารางโพสต์คลิปรอตรวจเข้าสู่คิวถัดไป",
                  scopeDetail: `ช่อง: ${activeSpace.name} (${activeSpace.windowFrom}–${activeSpace.windowTo} UTC+7)`,
                  state: "pending",
                  actionKind: "schedule_post",
                },
              }
            : {
                id: botId,
                role: "assistant",
                body: `สรุปสถานะผ่าน \`list_accounts\` & \`queue_status\`: ช่อง **${activeSpace.name}** มีคลิปทั้งหมด ${prev.clips.filter((c) => c.spaceId === activeSpace.id).length} รายการ และฟุตเทจพร้อมใช้งาน ${prev.footage.filter((f) => f.spaceId === activeSpace.id && f.status !== "trashed").length} ไฟล์ครับ`,
                createdAt: new Date().toISOString(),
              },
        ],
      }));
    },
    [activeSpace, hydrateFromBackend, isLiveAuthed, updateStore, workspaceMeta],
  );

  const resolveConfirmation = React.useCallback(
    async (msgId: string, approved: boolean) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/agent/confirm", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, messageId: msgId, approved }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast(approved ? "success" : "info", approved ? "อนุมัติคำสั่ง MCP แล้ว" : "ยกเลิกคำสั่งแล้ว");
        return;
      }
      updateStore((prev) => {
        const target = prev.agentMessages.find((m) => m.id === msgId);
        let nextClips = [...prev.clips];
        if (approved && target?.confirmation?.actionKind === "start_cut_queue") {
          nextClips = [
            {
              id: `cl-ag-${Date.now().toString().slice(-4)}`,
              spaceId: prev.activeSpaceId,
              title: "คลิปอัตโนมัติจาก Agent Chat (Remix)",
              headline: "จัดมุมบ้านใหม่ **เห็นผลทันที**",
              fomoText: "กดดูสินค้าที่ปุ่มตะกร้า",
              subtitlePreview: "ตัดต่ออัตโนมัติพร้อมซับ Kanit ExtraBold",
              stylePreset: "home",
              editMode: "remix",
              stage: "scheduled",
              progress: 100,
              durationSec: 15,
              caption: "ตัดต่อและจัดคิวจากคำสั่ง Agent MCP",
              platforms: ["tiktok", "youtube"],
              scheduledAt: new Date(Date.now() + 7200_000).toISOString(),
              viewsCount: 0,
              createdAt: new Date().toISOString(),
            },
            ...nextClips,
          ];
        } else if (approved && target?.confirmation?.actionKind === "schedule_post") {
          nextClips = nextClips.map((c) =>
            c.stage === "review" ? { ...c, stage: "scheduled", scheduledAt: new Date(Date.now() + 5400_000).toISOString() } : c,
          );
        }
        return {
          ...prev,
          clips: nextClips,
          agentMessages: prev.agentMessages.map((m) =>
            m.id === msgId && m.confirmation
              ? { ...m, confirmation: { ...m.confirmation, state: approved ? "yes" : "no" } }
              : m,
          ),
          events: [
            {
              id: `ev-${Date.now()}`,
              spaceId: prev.activeSpaceId,
              kind: approved ? "review" : "system",
              summary: approved
                ? "อนุมัติคำสั่ง MCP และอัปเดตคิวคลิปเรียบร้อย"
                : "ผู้ใช้ยกเลิกคำสั่ง MCP จาก Confirmation Card (ไม่มีการเปลี่ยนแปลง)",
              detail: target?.confirmation?.toolName ?? "agent_confirm",
              createdAt: new Date().toISOString(),
            },
            ...prev.events,
          ],
        };
      });
      pushToast(approved ? "success" : "info", approved ? "อนุมัติคำสั่ง MCP แล้ว" : "ยกเลิกคำสั่งแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const updateSettings = React.useCallback(
    async (patch: Partial<AppStateStore["settings"]>) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch("/api/settings", {
          method: "PATCH",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, ...patch }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", "บันทึกการตั้งค่าลงฐานข้อมูลแล้ว");
        return;
      }
      updateStore((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      pushToast("success", "บันทึกการตั้งค่าระบบแล้ว");
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const toggleFootageSelection = React.useCallback(
    (footageId: string) => {
      updateStore((prev) => {
        const exists = prev.studioDraft.selectedFootageIds.includes(footageId);
        const nextIds = exists
          ? prev.studioDraft.selectedFootageIds.filter((id) => id !== footageId)
          : [...prev.studioDraft.selectedFootageIds, footageId];
        return {
          ...prev,
          studioDraft: { ...prev.studioDraft, selectedFootageIds: nextIds },
        };
      });
    },
    [updateStore],
  );

  const applyTemplateToStudio = React.useCallback(
    (templateId: string) => {
      const tpl = store.templates.find((t) => t.id === templateId);
      if (!tpl) return;
      updateStore((prev) => ({
        ...prev,
        studioDraft: {
          ...prev.studioDraft,
          stylePreset: tpl.stylePreset,
          look: tpl.look,
          subtitleFont: tpl.subtitleFont,
        },
      }));
      pushToast("success", `โหลดเทมเพลต '${tpl.name}' ลงสตูดิโอแล้ว`);
    },
    [pushToast, store.templates, updateStore],
  );

  const saveApiKey = React.useCallback(
    async (provider: string, label: string, keyValue: string) => {
      if (isLiveAuthed && workspaceMeta) {
        const res = await apiFetch<{ provider: string; last4: string }>("/api/keys", {
          method: "POST",
          body: JSON.stringify({ workspaceId: workspaceMeta.id, provider, label, apiKey: keyValue }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `เข้ารหัสและบันทึกคีย์ ${res.provider} (••••${res.last4}) แล้ว`);
        return;
      }
      const trimmed = keyValue.trim();
      const last4 = trimmed.length >= 4 ? trimmed.slice(-4).toUpperCase() : "SAVE";
      updateStore((prev) => {
        const existing = prev.settings.apiKeys.find((k) => k.provider.toLowerCase() === provider.toLowerCase());
        const apiKeys = existing
          ? prev.settings.apiKeys.map((k) =>
              k.id === existing.id
                ? { ...k, label: label.trim() || k.label, last4, configured: true }
                : k,
            )
          : [
              ...prev.settings.apiKeys,
              {
                id: `key-${Date.now().toString(36)}`,
                provider: provider.trim(),
                label: label.trim() || `${provider.trim()} BYOK`,
                last4,
                configured: true,
              },
            ];
        return {
          ...prev,
          settings: { ...prev.settings, apiKeys },
        };
      });
      pushToast("success", `บันทึกคีย์ ${provider} (••••${last4}) ในโหมด BYOK แล้ว`);
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  const togglePlatformConnection = React.useCallback(
    async (spaceId: string, platform: SocialPlatform) => {
      if (isLiveAuthed && workspaceMeta) {
        await apiFetch(`/api/spaces/${encodeURIComponent(spaceId)}/toggle-platform`, {
          method: "POST",
          body: JSON.stringify({ platform }),
        });
        await hydrateFromBackend(workspaceMeta.id);
        pushToast("success", `อัปเดตการเชื่อมต่อ Official API (${platform.toUpperCase()}) แล้ว`);
        return;
      }
      updateStore((prev) => ({
        ...prev,
        spaces: prev.spaces.map((s) => {
          if (s.id !== spaceId) return s;
          const current = s.connectedPlatforms[platform];
          const nextConnected = !current.connected;
          const cleanSlug = s.id.replace(/^sp-/, "").replace(/-\d+$/, "");
          return {
            ...s,
            platforms: nextConnected
              ? Array.from(new Set([...s.platforms, platform]))
              : s.platforms.filter((p) => p !== platform),
            connectedPlatforms: {
              ...s.connectedPlatforms,
              [platform]: {
                connected: nextConnected,
                handle: nextConnected ? current.handle || `@${cleanSlug}.${platform}` : "",
              },
            },
          };
        }),
      }));
      pushToast("success", `อัปเดตการเชื่อมต่อ Official API (${platform.toUpperCase()}) แล้ว`);
    },
    [hydrateFromBackend, isLiveAuthed, pushToast, updateStore, workspaceMeta],
  );

  return React.createElement(
    AppDataContext.Provider,
    {
      value: {
        store,
        activeSpace,
        previewState,
        setPreviewState,
        agentDrawerOpen,
        setAgentDrawerOpen,
        toasts,
        pushToast,
        dismissToast,
        resetDemoData,
        setActiveSpace,
        createSpace,
        toggleSpaceStatus,
        updateSpaceSettings,
        syncAffiliateProducts,
        addSampleFootage,
        updateStudioDraft,
        renderClipFromStudio,
        saveStudioTemplate,
        transitionClipStage,
        reviseClipMeta,
        postClipNow,
        retryClipPublish,
        cancelClipSchedule,
        sendAgentMessage,
        resolveConfirmation,
        updateSettings,
        toggleFootageSelection,
        applyTemplateToStudio,
        saveApiKey,
        togglePlatformConnection,
        backendMode,
        currentUser,
        workspaceId: workspaceMeta?.id ?? null,
        workspacePlan: workspaceMeta?.plan ?? "free",
        subscriptionStatus: workspaceMeta?.subscriptionStatus ?? "inactive",
        authDialogOpen,
        setAuthDialogOpen,
        login,
        signup,
        demoLogin,
        logout,
        logoutAll,
        deleteAccount,
        startCheckout,
        openBillingPortal,
        cancelSubscription,
      },
    },
    children,
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = React.useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside AppDataProvider");
  return ctx;
}

export function useEffectiveUiState(): UiPreviewState {
  const { previewState } = useAppData();
  const location = useLocation();
  const param = new URLSearchParams(location.search).get("state");
  if (param === "empty" || param === "loading" || param === "error" || param === "noperm" || param === "long" || param === "filled") {
    return param;
  }
  return previewState;
}
