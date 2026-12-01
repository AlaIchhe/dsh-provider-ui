/**
 * Optional `react-dom` body-portal bridge for DSH client bundles.
 *
 * DSH composer slots live inside a containing block that clips fixed overlays;
 * popovers portal into `document.body` when `react-dom` is available from the
 * host module loader (or supplied directly via `setCreatePortal`), and fall
 * back to inline rendering in headless tests.
 */
import type React from 'react';

export type OptionalRequire = (id: string) => unknown;
export type CreatePortalFn = (children: React.ReactNode, container: Element) => React.ReactPortal;

let directCreatePortal: CreatePortalFn | undefined;
let optionalRequire: OptionalRequire | undefined;
let resolvedCreatePortal: CreatePortalFn | null | undefined;

export function setCreatePortal(fn: CreatePortalFn | undefined): void {
  directCreatePortal = fn;
}

export function setPortalRequire(fn: OptionalRequire | undefined): void {
  optionalRequire = fn;
  resolvedCreatePortal = undefined;
}

function getCreatePortal(): CreatePortalFn | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (typeof directCreatePortal === 'function') return directCreatePortal;
  if (resolvedCreatePortal !== undefined) return resolvedCreatePortal;
  try {
    const mod = optionalRequire?.('react-dom') as
      | { createPortal?: CreatePortalFn; default?: { createPortal?: CreatePortalFn } }
      | undefined;
    const fn = mod?.createPortal ?? mod?.default?.createPortal;
    resolvedCreatePortal = typeof fn === 'function' ? fn : null;
  } catch {
    resolvedCreatePortal = null;
  }
  return resolvedCreatePortal;
}

export function renderInBodyPortal(children: React.ReactNode): React.ReactNode {
  if (typeof document === 'undefined' || !document.body) return children;
  const createPortal = getCreatePortal();
  return createPortal ? createPortal(children, document.body) : children;
}
