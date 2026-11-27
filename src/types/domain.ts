export type SocialPlatform = "tiktok" | "facebook" | "youtube" | "instagram" | "x";
export type SpaceStatus = "active" | "paused" | "archived";
export type ClipStage = "plan" | "producing" | "review" | "scheduled" | "posted" | "dropped";
export type EditMode = "raw" | "remix" | "merge" | "talk";
export type UiPreviewState = "filled" | "empty" | "loading" | "error" | "noperm" | "long";

export interface Space {
  id: string;
  name: string;
  groupName: string;
  platforms: SocialPlatform[];
  niche: string;
  template: string;
  goalTarget: number;
  startFollowers: number;
  currentFollowers: number;
  clipsPerDay: number;
  postTimes: string[];
  windowFrom: string;
  windowTo: string;
  aheadDays: number;
  status: SpaceStatus;
  requireApproval: boolean;
  autopilotEnabled: boolean;
  voiceProvider: "elevenlabs" | "azure" | "byok";
  voiceId: string;
  imageProvider: string;
  connectedPlatforms: Record<SocialPlatform, { connected: boolean; handle: string }>;
  createdAt: string;
}

export interface FootageItem {
  id: string;
  spaceId: string;
  name: string;
  path: string;
  folder: string;
  durationSec: number;
  width: number;
  height: number;
  uses: number;
  maxUses: number;
  status: "new" | "ready" | "used" | "trashed";
  transcriptPreview: string;
  addedAt: string;
}

export interface AffiliateProduct {
  id: string;
  spaceId: string;
  externalId: string;
  sourcePlatform: "tiktok_shop" | "shopee" | "manual";
  title: string;
  shopName: string;
  category: string;
  basketLabel: string;
  priceCents: number;
  originalPriceCents: number;
  currency: "THB";
  commissionBps: number;
  commissionCents: number;
  stockCount: number;
  soldCount: number;
  sellingAngle: string;
}

export interface ClipItem {
  id: string;
  spaceId: string;
  productId?: string;
  title: string;
  headline: string;
  fomoText: string;
  subtitlePreview: string;
  stylePreset: string;
  editMode: EditMode;
  stage: ClipStage;
  progress: number;
  durationSec: number;
  caption: string;
  platforms: SocialPlatform[];
  scheduledAt?: string;
  postedAt?: string;
  postUrl?: string;
  postError?: string;
  videoUrl?: string;
  viewsCount: number;
  createdAt: string;
}

export interface AuthUserInfo {
  id: string;
  email: string;
  name: string;
  emailVerifiedAt: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  plan: "free" | "pro" | "team" | "lifetime";
  subscriptionStatus: string;
  timezone: string;
  role: string;
}

export interface AnalyticsSnapshot {
  dayLabel: string;
  views: number;
  followers: number;
  clipsPosted: number;
}

export interface EventItem {
  id: string;
  spaceId?: string;
  kind: "posted" | "review" | "idea" | "error" | "system";
  summary: string;
  detail: string;
  createdAt: string;
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  body: string;
  createdAt: string;
  confirmation?: {
    toolName: string;
    summaryTh: string;
    scopeDetail: string;
    state: "pending" | "yes" | "no" | "timeout";
    actionKind: "start_cut_queue" | "schedule_post" | "enable_autopilot";
  };
}

export interface StudioDraft {
  spaceId: string;
  productId: string;
  selectedFootageIds: string[];
  stylePreset: string;
  look: string;
  subtitleFont: string;
  subtitleAssStyle: string;
  editMode: EditMode;
  headline: string;
  priceOriginal: string;
  priceSale: string;
  fomoText: string;
  subtitlePreview: string;
  fxFlags: string[];
  grading: {
    bright: number;
    contrast: number;
    sat: number;
    warm: number;
    vig: number;
    sharp: number;
  };
}

export interface StudioTemplateItem {
  id: string;
  name: string;
  stylePreset: string;
  look: string;
  subtitleFont: string;
  updatedAt: string;
}

export interface CopyPackCategory {
  id: string;
  labelTh: string;
  headlines: string[];
  fomoLines: string[];
  voiceHooks: string[];
}

export interface AppSettingsState {
  llmProvider: "claude_cli" | "gemini" | "openai" | "anthropic";
  ttsProvider: "elevenlabs" | "azure" | "local_open";
  ttsVoiceName: string;
  parallelWorkers: number;
  mascotEnabled: boolean;
  claudeCliDetected: boolean;
  claudeQuota5h: number;
  claudeQuota7d: number;
  apiKeys: Array<{ id: string; provider: string; label: string; last4: string; configured: boolean }>;
}

export interface AppStateStore {
  workspaceName: string;
  timezone: string;
  activeSpaceId: string;
  spaces: Space[];
  footage: FootageItem[];
  products: AffiliateProduct[];
  clips: ClipItem[];
  templates: StudioTemplateItem[];
  snapshots: AnalyticsSnapshot[];
  events: EventItem[];
  agentMessages: AgentMessage[];
  studioDraft: StudioDraft;
  settings: AppSettingsState;
}
