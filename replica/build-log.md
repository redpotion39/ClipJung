# ClipJung Build Log (`/replica-build`)

> สถานะการสร้างหน้าจอ Clean-Room บน React + TypeScript + Vite + Tailwind Design Tokens (`@primitives` + `src/lib/data-layer.ts` + `@data/*.json`)

| Screen ID | Date | Status | Missing (for `/replica-backend`) | Notes / Harder Than Expected |
| --- | --- | --- | --- | --- |
| S-01 (`DashboardScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Live Postgres `stats_snapshots` & social insights API polling | Pure token-based proportional chart renders cleanly at 390px and 1440px without external chart library overhead. |
| S-02 (`AccountsScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Supabase Auth session + Postgres multi-tenant `workspaces` API | Group filter pills, space creation modal validation, and long-text card wrapping verified across breakpoints. |
| S-03 (`AccountDetailScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Real OAuth2 redirect callbacks & Shopee/TikTok Shop API sync | Reused THB minor-unit (`*_cents`) conversion cleanly for catalog cards and direct studio handoff. |
| S-04 (`StudioScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Native Electron offscreen PNG capture & FFmpeg `1080x1920` execution; 8 secondary grading sliders | Kept `StudioCanvasFrame` hex-free while applying live CSS grading filters (`brightness`/`contrast`/`saturate`) and 14 internal TTF font names for Windows `libass`. |
| S-05 (`FootageScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Native folder watcher, `ffprobe` metadata extraction, live LAN HTTP server (`8791-8795`) | Implemented clean-room `currentColor` SVG QR matrix and guarded Windows path escaping (`\\`) in `seed.ts` and `data-layer.ts`. |
| S-06 (`ClipsScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Live FFmpeg job progress stream & R2 presigned video playback | Added two-mode switcher (Clips gallery + Studio Templates) with instant template reload into `/studio`. |
| S-07 (`QueueScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Inngest slot dispatcher, `clips_space_slot_uniq` DB lock & official OAuth2 upload workers | Enforced explicit `Asia/Bangkok` formatting and surfaced `postError` banner + one-click retry flow. |
| S-08 (`TextsScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Live BYOK SDK streaming calls (Gemini/OpenAI/Anthropic/Claude CLI) | Replaced all original copy banks with fresh Clean-Room Thai packs across 6 niches + structured generator. |
| S-09 (`SettingsScreen.tsx`) | 2026-11-28 | done (UI + seed data) | OS `safeStorage` encryption vault, live `claude.exe` quota probe & Electron 7/7 fuses wrapper | Masked API keys strictly to `last4` in UI state so raw secrets are never persisted in browser storage or rendered. |
| S-10 (`AgentScreen.tsx`) | 2026-11-28 | done (UI + seed data) | Live `claude.exe` subprocess, stdio JSON-RPC `2025-06-18` & authenticated `127.0.0.1:0` HTTP bridge | Wired interactive 5-gate `AgentConfirmationCard` mutations directly to queue/clip state updates in both Drawer and full-page view. |
