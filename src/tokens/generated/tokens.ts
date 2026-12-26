/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT DIRECTLY */
export const PROVIDER_UI_STYLE_VERSION = "v2" as const;
export const PROVIDER_UI_STYLE_REVISION = "2026-12-26.1" as const;

export const DSH_OFFICIAL_THEME_TOKENS = [
  "--ds-font-family-code",
  "--dsw-alias-appearance-selected-border",
  "--dsw-alias-appearance-selected-fill",
  "--dsw-alias-bg-base",
  "--dsw-alias-bg-layer-1",
  "--dsw-alias-bg-layer-2",
  "--dsw-alias-bg-mask-1",
  "--dsw-alias-bg-module-platform",
  "--dsw-alias-bg-overlay",
  "--dsw-alias-border-l1",
  "--dsw-alias-border-l2",
  "--dsw-alias-border-l3",
  "--dsw-alias-brand-primary",
  "--dsw-alias-interactive-bg-active",
  "--dsw-alias-interactive-bg-hover",
  "--dsw-alias-interactive-bg-hover-danger",
  "--dsw-alias-label-caption",
  "--dsw-alias-label-on-color",
  "--dsw-alias-label-primary",
  "--dsw-alias-label-primary-foreground",
  "--dsw-alias-label-secondary",
  "--dsw-alias-label-tertiary",
  "--dsw-alias-menu-group-header-fill",
  "--dsw-alias-menu-icon",
  "--dsw-alias-scrollbar-bg-l2",
  "--dsw-alias-scrollbar-hover-l2",
  "--dsw-alias-state-business-primary",
  "--dsw-alias-state-error-primary",
  "--dsw-alias-state-idle-primary",
  "--dsw-alias-state-success-primary",
  "--dsw-alias-state-warn-primary",
  "--dsw-focus-ring-color",
  "--dsw-focus-ring-width",
  "--dsw-font-family",
  "--dsw-radius-lg",
  "--dsw-radius-md",
  "--dsw-radius-sm",
  "--dsw-radius-xs",
  "--dsw-specific-selector",
  "--dsw-specific-sidebar-fill"
] as const;

export const MOTION_DURATION_MS = {
  "none": 0,
  "instant": 80,
  "feedback": 120,
  "exit": 120,
  "open": 250,
  "slide": 220,
  "bounce": 280
} as const;

export type MotionDurationName = keyof typeof MOTION_DURATION_MS;

export const MOTION_DURATION_VARS: Readonly<Record<MotionDurationName, string>> = {
  none: '--dpui-dur-none',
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
