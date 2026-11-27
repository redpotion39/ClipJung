# ClipJung Design System & Component Specifications

> Clean-room UI specification generated from measured Cutpang desktop layout geometry (`252px` sidebar, 5-level dark surface stack, `14px/1.6` Thai+Latin sans, `tabular-nums`, `9:16` studio canvas) with **Lucide (MIT)** icons, **SIL OFL** open fonts (`IBM Plex Sans Thai`, `Inter`, `Kanit`, `JetBrains Mono`), and a neutral placeholder accent ready for `/replica-brand`.

## Measured Design System Rules

- **Surface Hierarchy (5 Dark Greys):** `bg` -> `bg-rail` -> `surface` -> `surface-2` -> `surface-3` separated by 1px `border`, reserving `border-input` (`>= 3.0:1` UI contrast) for form controls.
- **Typography Scale:** `xs` (`12/16`, weight `500`), `sm` (`14/20`, default UI body `400`), `base` (`16/24`, `400`), `lg` (`20/28`, `600`), `xl` (`28/34`, `700`), `display` (`40/44`, `700`). Numeric counters apply `.tabular-nums`.
- **Spacing (4/8 Scale):** `[0, 4, 8, 12, 16, 24, 32, 48, 64]` px.
- **Layout:** `sidebarWidth = 252px`, `topbarHeight = 56px`, `maxContentWidth = 1440px`, `studioPreviewWidth = 340px`, breakpoints at `900 / 1100 / 1280 / 1500 px`.
- **WCAG 2.2 Gate:** See [contrast-report.txt](./contrast-report.txt) (`0 failing AA` across all 26 tested pairs).

---

## Component Specifications (18 Components covering `S-01` – `S-10`)

```
AppShell
  variants  desktop-rail (fixed 252px sidebar + main scroll), drawer-mobile (<900px)
  sizes     viewport min 1100x700 desktop; topbar 56px
  states    default, sidebar-collapsed (narrow), modal-open (backdrop inert)
  tokens    bg bg, rail bg-rail, border border, font sans sm/400
  a11y      semantic <aside>, <header>, <main> landmarks; skip-to-content link
  used on   S-01, S-02, S-03, S-04, S-05, S-06, S-07, S-08, S-09, S-10

SidebarNavItem
  variants  default, with-counter-pill
  sizes     height 38px, icon 18px (Lucide), padding 8px 12px
  states    default, hover (surface-2), active (accent-tinted surface-3 + text), focus-visible (2px ring accent), disabled
  tokens    text text-muted -> active text, radius md, motion fast
  a11y      <button> or <a> with aria-current="page" when active; full keyboard tab order
  used on   S-01..S-09

Button
  variants  primary, secondary, ghost, danger
  sizes     sm 32px, md 40px, lg 48px
  states    default, hover, active, focus-visible (2px ring accent), disabled, loading
  tokens    primary: bg accent / text on-accent; secondary: bg surface-2 / border border-input; danger: bg danger / text on-danger; radius md, font sm/600
  a11y      real <button>, aria-busy="true" when loading, preserves text label + sr-only spinner description for screen readers
  used on   S-01..S-10

TextInput
  variants  single-line, search, password-secret, multiline-textarea
  sizes     md 40px, sm 34px, textarea min-height 88px
  states    default, hover, focus-visible (border-input -> accent), disabled, error (border danger + alert message), empty
  tokens    bg surface-2, border border-input, text text, placeholder text-muted, radius md
  a11y      explicit <label htmlFor>, aria-invalid on error, aria-describedby linking hint + error message
  used on   S-02, S-03, S-04, S-05, S-08, S-09, S-10

Select
  variants  native-accessible, searchable-combobox (for 32 fonts / 11 presets)
  sizes     md 40px, sm 34px
  states    default, hover, open, focus-visible, disabled, error, empty
  tokens    bg surface-2, border border-input, shadow pop, radius md
  a11y      role="combobox" / <select> with Up/Down/Escape/Enter keyboard navigation
  used on   S-03, S-04, S-05, S-08, S-09

SegmentedControl
  variants  edit-mode (raw/remix/merge/talk), stage-filter
  sizes     sm 32px, md 38px
  states    default, checked, hover, focus-visible, disabled
  tokens    track bg surface, border border, active bg surface-3 text text, radius md
  a11y      role="radiogroup" with role="radio", aria-checked, roving tabindex ArrowLeft/ArrowRight
  used on   S-04, S-05, S-06, S-07

RangeSlider
  variants  bipolar (-100..+100 grading sliders), unipolar (0..100 ducking/sharpness)
  sizes     track height 6px, thumb 16px, min touch target 32px
  states    default, hover, dragging, focus-visible, disabled
  tokens    track surface-3, fill accent, thumb bg accent / border bg, readout mono xs tabular-nums
  a11y      <input type="range"> with aria-label, aria-valuetext, double-click/Backspace resets to preset default
  used on   S-04, S-05

Switch
  variants  autopilot-toggle, layer-visibility, approval-gate
  sizes     width 40px, height 22px
  states    off, on, hover, focus-visible, disabled, loading
  tokens    off: bg surface-3 border border-input; on: bg success / thumb on-success; radius pill
  a11y      <button role="switch" aria-checked={checked}> with clear visible status text
  used on   S-03, S-04, S-09

StatusBadge
  variants  plan, producing, review, scheduled, posted, dropped, warning, info
  sizes     sm 22px, md 26px
  states    static, pulsing-dot (producing only, respects prefers-reduced-motion)
  tokens    semantic fg (text-muted/accent/warning/success/danger) on surface-2 border border, radius pill, font xs/500
  a11y      non-interactive status label; live clips announce updates via aria-live="polite"
  used on   S-01, S-02, S-06, S-07

KpiCard
  variants  stat-metric, space-overview-card
  sizes     padding 16px..20px, min-width 220px
  states    default, hover (interactive space card), loading (skeleton pulse), error, empty
  tokens    bg surface, border border, radius lg, shadow card, value display/xl tabular-nums
  a11y      semantic heading + description list; numeric deltas announce unit direction
  used on   S-01, S-02

FootageCard
  variants  grid-tile (marquee-selectable), compact-row
  sizes     9:16 thumb aspect ratio, padding 8px
  states    default, hover, selected (marquee or click: 2px accent ring), used-warning, focus-visible, empty
  tokens    bg surface, selected surface-2 + border accent, radius md
  a11y      checkbox role/aria-selected support; keyboard Space/Shift+Click multi-select compatible
  used on   S-05

StudioCanvasFrame
  variants  live-preview, overlay-safe-zone-guide
  sizes     width 340px (`aspect-ratio: 9 / 16` scaling `1080x1920`)
  states    default, drag-layer, empty (no footage), error (codec/file missing)
  tokens    bg bg, border border, radius xl, shadow modal
  a11y      aria-label describing active layers (head, product badge, price strikethrough, FOMO, subtitle safe zone)
  used on   S-04

QueueRow
  variants  scheduled-slot, failed-retryable, posted-with-link
  sizes     min-height 68px, padding 12px 16px
  states    default, hover, focused, publishing, error (inline reason + Retry CTA), empty
  tokens    bg surface, border border, radius lg, timestamp font mono xs tabular-nums
  a11y      accessible row actions (Post Now, Retry, Cancel, Open Link) clearly labelled with clip title
  used on   S-06, S-07

QuotaMeter
  variants  claude-5h-window, claude-7d-window, storage-progress
  sizes     bar height 8px, compact inline card
  states    healthy (<70% accent), warning (70-89% warning), critical (>=90% danger), unavailable
  tokens    track surface-3, fill accent/warning/danger, reset timer mono xs text-muted
  a11y      role="progressbar" with aria-valuenow, aria-valuemin=0, aria-valuemax=100, aria-label
  used on   S-09, S-10

Dialog
  variants  confirm, form-modal, onboarding-tour, changelog
  sizes     sm 420px, md 560px, lg 720px
  states    open, closing, loading-submit, error
  tokens    bg surface, border border, shadow modal, radius lg, backdrop bg/80%
  a11y      role="dialog" aria-modal="true", traps focus while open, Escape closes unless busy, returns focus to trigger
  used on   S-02, S-03, S-06, S-09, S-10

AgentConfirmationCard
  variants  pending-confirm (30m countdown), approved, denied, expired
  sizes     full drawer width (max 520px), padding 16px
  states    pending (2 action buttons: Approve / Cancel), approving (loading), resolved-yes, resolved-no, timed-out
  tokens    bg surface-2, border warning (pending) / success (yes) / border (no), radius lg
  a11y      role="region" aria-live="polite", explicit destructive/publish scope summary and keyboard-reachable Approve/Deny
  used on   S-10

Toast
  variants  info, success, warning, error
  sizes     max-width 380px, padding 12px 16px
  states    entering, visible, dismissing
  tokens    bg surface-2, border border, left indicator success/warning/danger/accent, shadow pop, radius md
  a11y      role="status" (info/success) or role="alert" (error), auto-dismiss paused on hover/focus
  used on   S-01..S-10

EmptyAndErrorState
  variants  empty-library, empty-queue, offline-cli, api-error
  sizes     compact inline banner or full panel centered (max-width 420px)
  states    empty (with primary CTA), error (role="alert" + technical cause + Retry button)
  tokens    empty: bg surface border dashed border; error: bg surface-2 border danger, radius lg
  a11y      semantic heading, alert live region for errors, clear recovery action without jargon
  used on   S-01..S-10
```
