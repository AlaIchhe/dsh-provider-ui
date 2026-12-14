import { useEffect } from 'react';
import type React from 'react';

const GUTTER_ATTR = 'data-dpui-gutter';
const GUTTER_COUNT_KEY = Symbol.for('dsh-provider-ui.scroller-gutter.v2');

const globalGutter = globalThis as typeof globalThis & {
  [GUTTER_COUNT_KEY]?: WeakMap<HTMLElement, number>;
};

function gutterCounts(): WeakMap<HTMLElement, number> {
  if (!globalGutter[GUTTER_COUNT_KEY]) {
    globalGutter[GUTTER_COUNT_KEY] = new WeakMap();
  }
  return globalGutter[GUTTER_COUNT_KEY];
}

function findScrollContainer(start: HTMLElement | null): HTMLElement | null {
  let node = start?.parentElement ?? null;
  const win = start?.ownerDocument?.defaultView ?? (typeof window === 'undefined' ? undefined : window);
  if (!win || typeof win.getComputedStyle !== 'function') return null;
  while (node && node !== start?.ownerDocument?.documentElement) {
    const overflowY = win.getComputedStyle(node).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Reference-counted `scrollbar-gutter: stable` marker on the nearest vertical
 * scroll container, preventing horizontal layout jitter when switching between
 * short and tall settings tabs.
 */
export function useStableScrollerGutter(ref: React.RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const scroller = findScrollContainer(ref.current);
    if (!scroller) return;
    const counts = gutterCounts();
    const prev = counts.get(scroller) ?? 0;
    counts.set(scroller, prev + 1);
    if (prev === 0) {
      scroller.setAttribute(GUTTER_ATTR, 'stable');
    }
    return () => {
      const current = counts.get(scroller) ?? 0;
      if (current <= 1) {
        counts.delete(scroller);
        scroller.removeAttribute(GUTTER_ATTR);
      } else {
        counts.set(scroller, current - 1);
      }
    };
  }, [enabled, ref]);
}
