/**
 * Idempotent, version-scoped stylesheet for dsh-provider-ui.
 *
 * Uses only DSH's existing `--dsw-alias-*` semantic tokens — no custom token
 * system and no plugin-specific identifiers. Multiple plugins sharing the same
 * major style version reuse a single `<style>` element via reference counting,
 * and newer minor revisions upgrade the shared sheet in place.
 */

export const PROVIDER_UI_STYLE_VERSION = 'v1';
export const PROVIDER_UI_STYLE_REVISION = 2;
const STYLE_ATTR = 'data-dpui-style';
const REF_ATTR = 'data-dpui-refs';
const REV_ATTR = 'data-dpui-rev';

export const PROVIDER_UI_STYLES = `
[data-dpui="v1"] {
  display: grid;
  gap: 14px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-shell {
  max-width: 760px;
  box-sizing: border-box;
}
.dpui-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.dpui-header-text {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.dpui-title {
  margin: 0;
  font-size: 15px;
  line-height: 1.35;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-subtitle,
.dpui-muted {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dpui-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  padding-bottom: 8px;
}
.dpui-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}
.dpui-tab:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .12));
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-tab[aria-selected="true"] {
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .16));
  border-color: var(--dsw-alias-border-l2, rgba(128, 128, 128, .28));
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-tab:disabled {
  opacity: .45;
  cursor: not-allowed;
}
.dpui-tabpanel {
  display: grid;
  gap: 12px;
}
.dpui-tabpanel[hidden] {
  display: none;
}
.dpui-segmented {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .08));
  box-sizing: border-box;
}
.dpui-seg-btn {
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 4px 10px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}
.dpui-seg-btn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-seg-btn[aria-selected="true"],
.dpui-seg-btn[aria-checked="true"] {
  background: var(--dsw-alias-bg-layer-1, rgba(128, 128, 128, .18));
  border-color: var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 600;
}
.dpui-seg-btn:disabled {
  opacity: .45;
  cursor: not-allowed;
}
.dpui-card {
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  border-radius: 10px;
  padding: 12px 14px;
  display: grid;
  gap: 10px;
  background: var(--dsw-alias-bg-layer-1, transparent);
}
.dpui-card[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 55%, transparent);
}
.dpui-section {
  display: grid;
  gap: 10px;
}
.dpui-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.dpui-section-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.dpui-row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.dpui-kv {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  line-height: 1.5;
}
.dpui-kv-label {
  flex: none;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dpui-kv-value {
  min-width: 0;
  overflow-wrap: anywhere;
  text-align: right;
  color: var(--dsw-alias-label-primary, inherit);
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}
.dpui-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 12px;
  min-height: 28px;
  box-sizing: border-box;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .3));
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.dpui-btn[data-size="sm"] {
  padding: 3px 8px;
  min-height: 24px;
  font-size: 11px;
}
.dpui-btn:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .12));
}
.dpui-btn:disabled {
  cursor: not-allowed;
  opacity: .5;
}
.dpui-btn[data-variant="primary"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 14%, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 600;
}
.dpui-btn[data-variant="primary"]:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 22%, transparent);
}
.dpui-btn[data-variant="danger"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 55%, transparent);
  color: var(--dsw-alias-state-error-primary, #e5534b);
}
.dpui-btn[data-variant="danger"]:hover:not(:disabled),
.dpui-btn[data-variant="danger"][data-confirm="true"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 15%, transparent);
}
.dpui-btn[data-variant="danger"][data-confirm="true"] {
  font-weight: 600;
}
.dpui-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  min-height: 26px;
  box-sizing: border-box;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .28));
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}
.dpui-chip:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .12));
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-chip[aria-pressed="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 12%, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 600;
}
.dpui-chip:disabled {
  opacity: .5;
  cursor: not-allowed;
}
.dpui-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1.5;
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .14));
  color: var(--dsw-alias-label-secondary, inherit);
  white-space: nowrap;
}
.dpui-tag[data-tone="brand"] {
  color: var(--dsw-alias-brand-primary, #1677ff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 14%, transparent);
}
.dpui-tag[data-tone="ok"] {
  color: var(--dsw-alias-state-success-primary, #25b879);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #25b879) 14%, transparent);
}
.dpui-tag[data-tone="warn"] {
  color: var(--dsw-alias-state-warn-primary, #d99b28);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99b28) 14%, transparent);
}
.dpui-tag[data-tone="error"] {
  color: var(--dsw-alias-state-error-primary, #e5534b);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 14%, transparent);
}
.dpui-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
  background: var(--dsw-alias-state-idle-primary, #8b909a);
}
.dpui-dot[data-tone="ok"] { background: var(--dsw-alias-state-success-primary, #25b879); }
.dpui-dot[data-tone="warn"] { background: var(--dsw-alias-state-warn-primary, #d99b28); }
.dpui-dot[data-tone="error"] { background: var(--dsw-alias-state-error-primary, #e5534b); }
.dpui-dot[data-tone="brand"] { background: var(--dsw-alias-brand-primary, #1677ff); }
@keyframes dpui-busy-pulse {
  0%, 100% {
    border-left-color: var(--dsw-alias-brand-primary, #1677ff);
  }
  50% {
    border-left-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 32%, transparent);
  }
}
.dpui-notice {
  box-sizing: border-box;
  margin: 0;
  padding: 9px 12px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  border-left: 3px solid var(--dsw-alias-brand-primary, #1677ff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 9%, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-notice[data-kind="ok"] {
  border-left-color: var(--dsw-alias-state-success-primary, #25b879);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #25b879) 10%, transparent);
}
.dpui-notice[data-kind="warn"] {
  border-left-color: var(--dsw-alias-state-warn-primary, #d99b28);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99b28) 10%, transparent);
}
.dpui-notice[data-kind="busy"] {
  border-left-color: var(--dsw-alias-brand-primary, #1677ff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1677ff) 12%, transparent);
  animation: dpui-busy-pulse 1.8s ease-in-out infinite;
}
.dpui-notice[data-kind="error"] {
  border-left-color: var(--dsw-alias-state-error-primary, #e5534b);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 10%, transparent);
}
.dpui-field {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.dpui-field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-field-desc {
  font-size: 11px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dpui-field-desc[data-error="true"] {
  color: var(--dsw-alias-state-error-primary, #e5534b);
}
.dpui-field-desc[data-warn="true"] {
  color: var(--dsw-alias-state-warn-primary, #d99b28);
}
.dpui-input,
.dpui-textarea,
.dpui-select {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 10px;
  min-height: 30px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .32));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12px;
}
.dpui-textarea {
  min-height: 72px;
  line-height: 1.5;
  resize: vertical;
}
.dpui-input[aria-invalid="true"],
.dpui-textarea[aria-invalid="true"],
.dpui-select[aria-invalid="true"] {
  border-color: var(--dsw-alias-state-error-primary, #e5534b);
}
.dpui-input:disabled,
.dpui-textarea:disabled,
.dpui-select:disabled {
  opacity: .55;
  cursor: not-allowed;
}
.dpui-secret-wrap {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
}
.dpui-secret-wrap .dpui-input {
  flex: 1 1 auto;
  min-width: 0;
}
.dpui-switch-row {
  box-sizing: border-box;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .22));
  background: var(--dsw-alias-bg-layer-1, transparent);
}
.dpui-switch-row label.dpui-field-label {
  cursor: pointer;
}
.dpui-switch-row[data-disabled="true"] label.dpui-field-label {
  cursor: not-allowed;
}
.dpui-switch {
  flex: none;
  width: 34px;
  height: 20px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .35));
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .24));
  padding: 2px;
  box-sizing: border-box;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  transition: background 140ms ease, border-color 140ms ease;
}
.dpui-switch[aria-checked="true"] {
  background: var(--dsw-alias-state-success-primary, #25b879);
  border-color: var(--dsw-alias-state-success-primary, #25b879);
}
.dpui-switch:disabled {
  opacity: .5;
  cursor: not-allowed;
}
.dpui-switch-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .24);
  transform: translateX(0);
  transition: transform 140ms ease;
}
.dpui-switch[aria-checked="true"] .dpui-switch-thumb {
  transform: translateX(14px);
}
.dpui-dirty-bar {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .28));
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .1));
}
.dpui-dirty-bar[data-sticky="true"] {
  position: sticky;
  bottom: 0;
  z-index: 5;
  backdrop-filter: blur(8px);
}
.dpui-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}
.dpui-code {
  box-sizing: border-box;
  display: block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .12));
  color: var(--dsw-alias-label-primary, inherit);
  user-select: all;
}
.dpui-code-wrap {
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.dpui-code-wrap .dpui-code {
  flex: 1 1 auto;
  min-width: 0;
}
.dpui-model-list {
  display: grid;
  gap: 10px;
}
.dpui-model-scroll {
  display: grid;
  gap: 10px;
  max-height: 360px;
  overflow-y: auto;
  padding-right: 2px;
}
.dpui-model-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.dpui-model-group {
  display: grid;
  gap: 6px;
}
.dpui-model-group-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}
.dpui-model-row {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, .2));
  background: var(--dsw-alias-bg-layer-1, transparent);
  transition: opacity 120ms ease;
}
.dpui-model-row[data-enabled="false"] {
  opacity: .62;
}
.dpui-model-info {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.dpui-model-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
  overflow-wrap: anywhere;
}
.dpui-model-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dpui-progress {
  display: block;
  width: 100%;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .22));
  overflow: hidden;
}
.dpui-progress-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--dsw-alias-state-success-primary, #25b879);
  transition: width 160ms ease;
}
.dpui-progress-fill[data-tone="brand"] { background: var(--dsw-alias-brand-primary, #1677ff); }
.dpui-progress-fill[data-tone="warn"] { background: var(--dsw-alias-state-warn-primary, #d99b28); }
.dpui-progress-fill[data-tone="error"] { background: var(--dsw-alias-state-error-primary, #e5534b); }
.dpui-progress-fill[data-tone="idle"] { background: var(--dsw-alias-state-idle-primary, #8b909a); }
.dpui-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  min-height: 26px;
  box-sizing: border-box;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .3));
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  max-width: min(52vw, 260px);
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}
.dpui-pill:not([data-interactive="false"]):hover {
  background: var(--dsw-alias-bg-layer-2, rgba(128, 128, 128, .12));
}
.dpui-pill[data-interactive="false"] {
  cursor: default;
}
.dpui-pill[data-stale="true"] {
  opacity: .72;
}
.dpui-pill[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99b28) 50%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d99b28) 12%, transparent);
}
.dpui-pill[data-tone="error"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 50%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #e5534b) 12%, transparent);
}
.dpui-pill-label {
  overflow: hidden;
  text-overflow: ellipsis;
}
.dpui-pill-value {
  font-variant-numeric: tabular-nums;
}
.dpui-pill-bars {
  display: grid;
  gap: 2px;
}
.dpui-pill-bars[data-sparse="true"] {
  gap: 3px;
}
.dpui-popover {
  box-sizing: border-box;
  position: fixed;
  z-index: 10000;
  width: min(320px, calc(100vw - 24px));
  max-height: min(70vh, 420px);
  overflow-y: auto;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, .3));
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #1e1f24));
  color: var(--dsw-alias-label-primary, inherit);
  box-shadow: 0 10px 28px rgba(0, 0, 0, .28);
  display: grid;
  gap: 10px;
  font-size: 12px;
  line-height: 1.5;
}
[data-dpui="v1"] :is(button, a, input, select, textarea):focus-visible,
.dpui-pill:focus-visible,
.dpui-popover :is(button, a, input, select, textarea):focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4a90e2);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-dpui="v1"] *,
  .dpui-pill,
  .dpui-pill *,
  .dpui-popover,
  .dpui-popover * {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
`;

/**
 * Mount the shared stylesheet into `document.head` with reference counting.
 * Safe to call from multiple plugins on the same page; returns a disposer.
 * Newer style revisions within the same major version upgrade the sheet in place.
 */
export function mountProviderUiStyles(): () => void {
  if (typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') {
    return () => undefined;
  }

  let el = document.head.querySelector<HTMLStyleElement>(
    `style[${STYLE_ATTR}="${PROVIDER_UI_STYLE_VERSION}"]`,
  );

  if (!el) {
    el = document.createElement('style');
    el.setAttribute(STYLE_ATTR, PROVIDER_UI_STYLE_VERSION);
    el.setAttribute(REF_ATTR, '1');
    el.setAttribute(REV_ATTR, String(PROVIDER_UI_STYLE_REVISION));
    el.textContent = PROVIDER_UI_STYLES;
    document.head.appendChild(el);
  } else {
    const next = (Number.parseInt(el.getAttribute(REF_ATTR) ?? '0', 10) || 0) + 1;
    el.setAttribute(REF_ATTR, String(next));
    const existingRev = Number.parseInt(el.getAttribute(REV_ATTR) ?? '0', 10) || 0;
    if (PROVIDER_UI_STYLE_REVISION > existingRev) {
      el.textContent = PROVIDER_UI_STYLES;
      el.setAttribute(REV_ATTR, String(PROVIDER_UI_STYLE_REVISION));
    }
  }

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    const current = document.head?.querySelector<HTMLStyleElement>(
      `style[${STYLE_ATTR}="${PROVIDER_UI_STYLE_VERSION}"]`,
    );
    if (!current) return;
    const remaining = (Number.parseInt(current.getAttribute(REF_ATTR) ?? '1', 10) || 1) - 1;
    if (remaining <= 0) {
      current.remove();
    } else {
      current.setAttribute(REF_ATTR, String(remaining));
    }
  };
}
