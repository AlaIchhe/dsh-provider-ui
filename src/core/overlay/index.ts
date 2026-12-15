/**
 * Small, dependency-free overlay primitives shared by provider bundles.
 *
 * This module deliberately contains no React or DSH imports. Consumers may
 * bundle it more than once; the coordination registry is therefore stored on
 * `Symbol.for` so every copy in a page observes the same stack.
 */

export type OverlaySide = 'above' | 'below' | 'left' | 'right';
export type OverlayAlign = 'start' | 'end';

export interface OverlayViewport {
  readonly width: number;
  readonly height: number;
}

export interface OverlayRect {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  readonly width?: number;
  readonly height?: number;
}

export interface OverlaySize {
  readonly width: number;
  readonly height: number;
}

export interface OverlayPositionOptions {
  readonly side?: OverlaySide;
  readonly align?: OverlayAlign;
  readonly gap?: number;
  readonly margin?: number;
  readonly minHeight?: number;
  readonly maxHeight?: number;
}

export interface OverlayPosition {
  readonly left: number;
  readonly top: number;
  readonly maxHeight: number;
  readonly side: OverlaySide;
  readonly transformOrigin: string;
}

const ZOOM_ATTRIBUTE = 'data-dpui-page-zoom';

function parseCssZoom(raw: string | undefined): number | null {
  if (!raw || raw === 'normal') return null;
  const value = raw.endsWith('%') ? Number.parseFloat(raw) / 100 : Number.parseFloat(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Read the effective page CSS zoom factor, defaulting to 1. */
export function pageZoomFactor(
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): number {
  if (!doc) return 1;
  const attrRaw = doc.body?.getAttribute(ZOOM_ATTRIBUTE) ?? doc.documentElement?.getAttribute(ZOOM_ATTRIBUTE);
  if (attrRaw) {
    const value = Number.parseFloat(attrRaw);
    if (Number.isFinite(value) && value > 0) return value;
  }
  const win = doc.defaultView ?? (typeof window === 'undefined' ? undefined : window);
  if (win && typeof win.getComputedStyle === 'function') {
    const bodyZoom = doc.body ? parseCssZoom(win.getComputedStyle(doc.body).zoom) : null;
    if (bodyZoom !== null && bodyZoom !== 1) return bodyZoom;
    const rootZoom = doc.documentElement ? parseCssZoom(win.getComputedStyle(doc.documentElement).zoom) : null;
    if (rootZoom !== null && rootZoom !== 1) return rootZoom;
  }
  return 1;
}

/** Convert a DOMRect from viewport CSS pixels into the page's fixed-position coordinate space. */
export function inPageRect(rect: OverlayRect, factor = pageZoomFactor()): OverlayRect {
  if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return rect;
  return {
    top: rect.top / factor,
    right: rect.right / factor,
    bottom: rect.bottom / factor,
    left: rect.left / factor,
    width: rect.width === undefined ? undefined : rect.width / factor,
    height: rect.height === undefined ? undefined : rect.height / factor,
  };
}

/** Convert a viewport size into the page's fixed-position coordinate space. */
export function inPageViewport(viewport: OverlayViewport, factor = pageZoomFactor()): OverlayViewport {
  const safeFactor = Number.isFinite(factor) && factor > 0 ? factor : 1;
  return {
    width: viewport.width / safeFactor,
    height: viewport.height / safeFactor,
  };
}

/** Return the viewport in the page's fixed-position coordinate space. */
export function pageViewport(
  win: Window | undefined = typeof window === 'undefined' ? undefined : window,
  factor = pageZoomFactor(win?.document),
): OverlayViewport {
  return inPageViewport(
    { width: win?.innerWidth ?? 0, height: win?.innerHeight ?? 0 },
    factor,
  );
}

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Resolve an anchored overlay position. The requested side is preferred,
 * then the opposite side is tried when it has more room; both axes are
 * clamped to the viewport margin. `maxHeight` caps vertical growth to the
 * available room on the selected side so overlays scroll instead of clipping.
 */
export function resolveOverlayPosition(
  anchor: OverlayRect,
  overlay: OverlaySize,
  viewport: OverlayViewport,
  options: OverlayPositionOptions = {},
): OverlayPosition {
  const margin = Math.max(0, finite(options.margin ?? 12, 12));
  const gap = Math.max(0, finite(options.gap ?? 8, 8));
  const requested = options.side ?? 'above';
  const align = options.align ?? 'end';
  const width = Math.max(0, finite(overlay.width, 0));
  const height = Math.max(0, finite(overlay.height, 0));
  const vw = Math.max(0, finite(viewport.width, 0));
  const vh = Math.max(0, finite(viewport.height, 0));

  const space: Record<OverlaySide, number> = {
    above: Math.max(0, anchor.top - gap - margin),
    below: Math.max(0, vh - anchor.bottom - gap - margin),
    left: Math.max(0, anchor.left - gap - margin),
    right: Math.max(0, vw - anchor.right - gap - margin),
  };

  const opposite: Record<OverlaySide, OverlaySide> = {
    above: 'below',
    below: 'above',
    left: 'right',
    right: 'left',
  };
  const primaryNeed = requested === 'left' || requested === 'right' ? width : height;
  const alternate = opposite[requested];
  const side: OverlaySide =
    space[requested] >= primaryNeed || space[requested] >= space[alternate]
      ? requested
      : alternate;

  const minHeight = Math.max(0, finite(options.minHeight ?? 120, 120));
  const maxAvailable =
    side === 'above' || side === 'below'
      ? space[side]
      : Math.max(0, vh - margin * 2);
  const effectiveCap = Math.min(options.maxHeight ?? 520, Math.max(minHeight, maxAvailable));
  const maxHeight = Math.max(0, Math.min(effectiveCap, Math.max(minHeight, vh - margin * 2)));
  const clampedHeight = Math.min(height, maxHeight);

  const horizontalAlignLeft = align === 'end' ? anchor.right - width : anchor.left;
  const horizontalOrigin = align === 'end' ? 'right' : 'left';

  let left = horizontalAlignLeft;
  let top = anchor.bottom + gap;
  let transformOrigin = `${horizontalOrigin} top`;

  if (side === 'above') {
    left = horizontalAlignLeft;
    top = anchor.top - clampedHeight - gap;
    transformOrigin = `${horizontalOrigin} bottom`;
  } else if (side === 'below') {
    left = horizontalAlignLeft;
    top = anchor.bottom + gap;
    transformOrigin = `${horizontalOrigin} top`;
  } else if (side === 'left') {
    left = anchor.left - width - gap;
    top = anchor.bottom - clampedHeight;
    transformOrigin = 'right bottom';
  } else {
    left = anchor.right + gap;
    top = anchor.bottom - clampedHeight;
    transformOrigin = 'left bottom';
  }

  const maxLeft = Math.max(margin, vw - width - margin);
  const maxTop = Math.max(margin, vh - clampedHeight - margin);
  left = Math.min(Math.max(margin, left), maxLeft);
  top = Math.min(Math.max(margin, top), maxTop);

  return { left, top, maxHeight, side, transformOrigin };
}

interface OverlayEntry {
  readonly id: string;
  readonly close: () => void;
}

interface OverlayRegistry {
  readonly popovers: Map<string, OverlayEntry>;
  modals: OverlayEntry[];
}

const REGISTRY_KEY = Symbol.for('dsh-provider-ui.overlay-registry.v2');
const globalObject = globalThis as typeof globalThis & { [REGISTRY_KEY]?: OverlayRegistry };

function registry(): OverlayRegistry {
  const existing = globalObject[REGISTRY_KEY];
  if (existing) return existing;
  const created: OverlayRegistry = { popovers: new Map(), modals: [] };
  globalObject[REGISTRY_KEY] = created;
  return created;
}

/** Open one popover and close all popovers owned by other static copies. */
export function acquirePopover(id: string, close: () => void): () => void {
  const state = registry();
  for (const [key, entry] of Array.from(state.popovers.entries())) {
    if (key !== id) entry.close();
  }
  state.popovers.set(id, { id, close });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = state.popovers.get(id);
    if (current?.close === close) state.popovers.delete(id);
  };
}

/** Push a modal onto the shared nested stack. */
export function acquireModal(id: string, close: () => void): () => void {
  const state = registry();
  state.modals = state.modals.filter((entry) => entry.id !== id);
  state.modals.push({ id, close });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const index = state.modals.findIndex((entry) => entry.id === id && entry.close === close);
    if (index >= 0) state.modals.splice(index, 1);
  };
}

export function isTopModal(id: string): boolean {
  const entries = registry().modals;
  return entries.length > 0 && entries[entries.length - 1]?.id === id;
}

export function closeTopModal(): void {
  const entry = registry().modals.at(-1);
  entry?.close();
}

export function overlayRegistrySize(): { popovers: number; modals: number } {
  const state = registry();
  return { popovers: state.popovers.size, modals: state.modals.length };
}
