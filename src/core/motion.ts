import {
  MOTION_DURATION_MS,
  MOTION_DURATION_VARS,
  type MotionDurationName,
} from '../tokens/generated/tokens.js';

export type { MotionDurationName };
export { MOTION_DURATION_MS, MOTION_DURATION_VARS };

function parseCssTimeMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('ms')) {
    const val = Number.parseFloat(trimmed.slice(0, -2));
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  if (trimmed.endsWith('s')) {
    const val = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(val) && val >= 0 ? val * 1000 : null;
  }
  const val = Number.parseFloat(trimmed);
  return Number.isFinite(val) && val >= 0 ? val : null;
}

/**
 * Detect whether motion should be reduced, honouring both the OS media query
 * and the DSH skin convention (`body[data-dsh-claude-motion="reduced"]` or
 * `body[data-dpui-motion="reduced"]`).
 */
export function isReducedMotion(element?: Element | null): boolean {
  const doc = element?.ownerDocument ?? (typeof document === 'undefined' ? undefined : document);
  const body = doc?.body;
  if (
    body?.getAttribute('data-dsh-claude-motion') === 'reduced' ||
    body?.getAttribute('data-dpui-motion') === 'reduced'
  ) {
    return true;
  }
  const win = doc?.defaultView ?? (typeof window === 'undefined' ? undefined : window);
  if (win && typeof win.matchMedia === 'function') {
    try {
      return win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Read a motion duration in milliseconds directly from the element's computed
 * CSS custom property, falling back to the single-source token table.
 * Returns `0` when reduced motion is active.
 */
export function motionMs(element: Element | null | undefined, name: MotionDurationName): number {
  if (isReducedMotion(element)) return 0;
  const fallback = MOTION_DURATION_MS[name];
  if (!element) return fallback;
  const win = element.ownerDocument?.defaultView ?? (typeof window === 'undefined' ? undefined : window);
  if (!win || typeof win.getComputedStyle !== 'function') return fallback;
  try {
    const raw = win.getComputedStyle(element).getPropertyValue(MOTION_DURATION_VARS[name]);
    const parsed = parseCssTimeMs(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}
