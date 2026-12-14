import { PROVIDER_UI_STYLES } from '../generated/styles.js';
import {
  PROVIDER_UI_STYLE_REVISION,
  PROVIDER_UI_STYLE_VERSION,
} from '../tokens/generated/tokens.js';

export { PROVIDER_UI_STYLES, PROVIDER_UI_STYLE_REVISION, PROVIDER_UI_STYLE_VERSION };

const STYLE_ATTR = 'data-dpui-style';
const REV_ATTR = 'data-dpui-rev';
const REF_COUNT_KEY = Symbol.for('dsh-provider-ui.style-refcount.v2');

interface StyleRefMap {
  readonly counts: WeakMap<Document, number>;
}

const globalRef = globalThis as typeof globalThis & { [REF_COUNT_KEY]?: StyleRefMap };

function refMap(): WeakMap<Document, number> {
  if (!globalRef[REF_COUNT_KEY]) {
    globalRef[REF_COUNT_KEY] = { counts: new WeakMap() };
  }
  return globalRef[REF_COUNT_KEY].counts;
}

function compareRevisions(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true });
}

/**
 * Mount the versioned `@layer dpui` stylesheet into `doc.head`.
 * Safe across multiple bundled copies: reference-counted per Document, and
 * upgrades in-place if a newer revision mounts on the same page.
 */
export function mountProviderUiStyles(
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): () => void {
  if (!doc || !doc.head) return () => undefined;

  const counts = refMap();
  const prevCount = counts.get(doc) ?? 0;
  counts.set(doc, prevCount + 1);

  const selector = `style[${STYLE_ATTR}="${PROVIDER_UI_STYLE_VERSION}"]`;
  let styleEl = doc.head.querySelector<HTMLStyleElement>(selector);

  if (!styleEl) {
    styleEl = doc.createElement('style');
    styleEl.setAttribute(STYLE_ATTR, PROVIDER_UI_STYLE_VERSION);
    styleEl.setAttribute(REV_ATTR, PROVIDER_UI_STYLE_REVISION);
    styleEl.textContent = PROVIDER_UI_STYLES;
    doc.head.appendChild(styleEl);
  } else {
    const currentRev = styleEl.getAttribute(REV_ATTR) ?? '';
    if (compareRevisions(PROVIDER_UI_STYLE_REVISION, currentRev) > 0) {
      styleEl.setAttribute(REV_ATTR, PROVIDER_UI_STYLE_REVISION);
      styleEl.textContent = PROVIDER_UI_STYLES;
    }
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const current = counts.get(doc) ?? 0;
    if (current <= 1) {
      counts.delete(doc);
      const existing = doc.head?.querySelector<HTMLStyleElement>(selector);
      existing?.remove();
    } else {
      counts.set(doc, current - 1);
    }
  };
}
