/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT DIRECTLY */
export const PROVIDER_UI_STYLE_VERSION = "v2" as const;
export const PROVIDER_UI_STYLE_REVISION = "2026-12-14.1" as const;

export const DSH_OFFICIAL_THEME_TOKENS = [
  "--dsw-alias-bg-base",
  "--dsw-alias-bg-layer-1",
  "--dsw-alias-bg-layer-2",
  "--dsw-alias-bg-overlay",
  "--dsw-alias-border-l1",
  "--dsw-alias-border-l2",
  "--dsw-alias-brand-primary",
  "--dsw-alias-label-primary",
  "--dsw-alias-label-secondary",
  "--dsw-alias-state-error-primary",
  "--dsw-alias-state-idle-primary",
  "--dsw-alias-state-success-primary",
  "--dsw-alias-state-warn-primary",
  "--dsw-specific-sidebar-fill"
] as const;

export const MOTION_DURATION_MS = {
  "instant": 80,
  "feedback": 120,
  "exit": 140,
  "open": 200,
  "slide": 220,
  "bounce": 280
} as const;

export type MotionDurationName = keyof typeof MOTION_DURATION_MS;

export const MOTION_DURATION_VARS: Readonly<Record<MotionDurationName, string>> = {
  instant: '--dpui-dur-instant',
  feedback: '--dpui-dur-feedback',
  exit: '--dpui-dur-exit',
  open: '--dpui-dur-open',
  slide: '--dpui-dur-slide',
  bounce: '--dpui-dur-bounce',
};

export const LAYER_Z_INDEX = {
  "sticky": 10,
  "popover": 10000,
  "modal": 10100,
  "tooltip": 10200
} as const;
