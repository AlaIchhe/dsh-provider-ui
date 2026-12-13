import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { PROVIDER_UI_STYLE_VERSION, mountProviderUiStyles } from '../styles.js';
import type {
  DocumentPortalComponent,
  DocumentViewport,
  QuotaMiniBar,
  Tone,
} from '../types.js';
import { Button, StatusDot } from './Primitives.js';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function resolveQuotaTone(pct: number | undefined, disabled = false): Tone {
  if (disabled || pct === undefined) return 'idle';
  if (pct <= 10) return 'error';
  if (pct <= 25) return 'warn';
  return 'ok';
}

export interface PopoverPosition {
  readonly left: number;
  readonly top?: number;
  readonly bottom?: number;
  readonly maxHeight: number;
  readonly placement: 'above' | 'below';
}

export function computePopoverPosition(
  rect: Pick<DOMRect, 'top' | 'bottom' | 'right'>,
  viewportWidth: number,
  viewportHeight: number,
): PopoverPosition {
  const margin = 12;
  const gap = 8;
  const width = Math.min(320, Math.max(200, viewportWidth - margin * 2));
  const left = Math.max(margin, Math.min(rect.right - width, viewportWidth - width - margin));
  const spaceAbove = Math.max(0, rect.top - gap - margin);
  const spaceBelow = Math.max(0, viewportHeight - rect.bottom - gap - margin);
  const cap = Math.min(420, Math.floor(viewportHeight * 0.7));

  if (spaceAbove >= 180 || spaceAbove >= spaceBelow) {
    return {
      left,
      bottom: Math.max(margin, viewportHeight - rect.top + gap),
      maxHeight: Math.max(120, Math.min(cap, Math.floor(spaceAbove))),
      placement: 'above',
    };
  }
  return {
    left,
    top: Math.max(margin, rect.bottom + gap),
    maxHeight: Math.max(120, Math.min(cap, Math.floor(spaceBelow))),
    placement: 'below',
  };
}

export interface QuotaProgressBarProps {
  readonly pct?: number;
  readonly disabled?: boolean;
  readonly tone?: Tone;
  readonly mini?: boolean;
  readonly height?: number;
  readonly label: string;
}

export function QuotaProgressBar({
  pct,
  disabled = false,
  tone,
  mini = false,
  height,
  label,
}: QuotaProgressBarProps) {
  const validPct = !disabled && pct !== undefined && Number.isFinite(pct);
  const clamped = validPct ? Math.max(0, Math.min(100, pct)) : 0;
  const resolvedTone = tone ?? resolveQuotaTone(pct, disabled);
  const h = height ?? (mini ? 4 : 6);

  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={validPct ? Math.round(clamped) : undefined}
      className="dpui-progress"
      style={{
        width: mini ? '28px' : '100%',
        height: `${h}px`,
      }}
    >
      <span
        className="dpui-progress-fill"
        data-tone={resolvedTone === 'ok' ? undefined : resolvedTone}
        style={{ width: `${clamped}%` }}
      />
    </span>
  );
}

export interface ComposerQuotaPillProps {
  readonly label: React.ReactNode;
  readonly value: React.ReactNode;
  readonly ariaLabel: string;
  readonly title?: string;
  readonly tone?: Tone;
  readonly dot?: boolean;
  readonly miniBars?: readonly QuotaMiniBar[];
  readonly stale?: boolean;
  readonly className?: string;
  /** Portal component returned by DSH 0.3.0's `useDocumentPortal()` slot prop. */
  readonly portal?: DocumentPortalComponent;
  /** Viewport snapshot returned by DSH 0.3.0's `useDocumentViewport()` slot prop. */
  readonly viewport?: DocumentViewport;
  readonly popoverTitle?: React.ReactNode;
  readonly popoverAriaLabel?: string;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly refreshingLabel?: React.ReactNode;
  readonly closeLabel?: React.ReactNode;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

export function ComposerQuotaPill({
  label,
  value,
  ariaLabel,
  title,
  tone = 'default',
  dot = false,
  miniBars,
  stale = false,
  className,
  portal: Portal,
  viewport,
  popoverTitle,
  popoverAriaLabel,
  onRefresh,
  refreshing = false,
  refreshLabel = 'Refresh',
  refreshingLabel = 'Refreshing…',
  closeLabel = 'Close',
  onOpenChange,
  children,
}: ComposerQuotaPillProps) {
  useEffect(() => mountProviderUiStyles(), []);

  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const setOpenSafe = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const prev = openRef.current;
      const resolved = typeof next === 'function' ? next(prev) : next;
      if (resolved === prev) return;
      openRef.current = resolved;
      setOpen(resolved);
      onOpenChange?.(resolved);
    },
    [onOpenChange],
  );

  const updatePopoverPosition = useCallback(() => {
    const el = pillRef.current;
    if (!el) return;
    const vw = viewportRef.current?.width ?? (typeof window !== 'undefined' ? window.innerWidth : undefined);
    const vh = viewportRef.current?.height ?? (typeof window !== 'undefined' ? window.innerHeight : undefined);
    if (vw === undefined || vh === undefined) return;
    const rect = el.getBoundingClientRect();
    setPopoverPos(computePopoverPosition(rect, vw, vh));
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    updatePopoverPosition();
  }, [open, viewport?.width, viewport?.height, updatePopoverPosition]);

  useEffect(() => {
    if (!open || typeof document === 'undefined' || typeof window === 'undefined') return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (pillRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpenSafe(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenSafe(false);
        pillRef.current?.focus();
      }
    };
    const onReposition = () => updatePopoverPosition();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, updatePopoverPosition, setOpenSafe]);

  const bars = miniBars?.slice(0, 5) ?? [];
  const barHeight = bars.length <= 1 ? 6 : bars.length === 2 ? 5 : bars.length === 3 ? 4 : 3;
  const hasPopover = Boolean(children || popoverTitle || onRefresh);
  const pillTone = tone === 'warn' || tone === 'error' ? tone : undefined;

  const posStyle: React.CSSProperties = popoverPos
    ? {
        left: `${popoverPos.left}px`,
        ...(popoverPos.bottom !== undefined ? { bottom: `${popoverPos.bottom}px` } : {}),
        ...(popoverPos.top !== undefined ? { top: `${popoverPos.top}px` } : {}),
        maxHeight: `${popoverPos.maxHeight}px`,
      }
    : { left: '16px', bottom: '72px' };

  const popoverNode =
    open && hasPopover ? (
      <div
        ref={popoverRef}
        className="dpui-popover"
        data-dpui={PROVIDER_UI_STYLE_VERSION}
        data-placement={popoverPos?.placement ?? 'above'}
        role="dialog"
        aria-label={popoverAriaLabel ?? (typeof popoverTitle === 'string' ? popoverTitle : ariaLabel)}
        style={posStyle}
      >
        <div className="dpui-row-between">
          <strong>{popoverTitle ?? label}</strong>
          <div className="dpui-row">
            {onRefresh ? (
              <Button size="sm" disabled={refreshing} onClick={onRefresh}>
                {refreshing ? refreshingLabel : refreshLabel}
              </Button>
            ) : null}
            <Button size="sm" onClick={() => setOpenSafe(false)}>
              {closeLabel}
            </Button>
          </div>
        </div>
        {children}
      </div>
    ) : null;

  const popover = popoverNode ? (Portal ? <Portal>{popoverNode}</Portal> : popoverNode) : null;

  return (
    <>
      <button
        ref={pillRef}
        type="button"
        className={className ? `dpui-pill ${className}` : 'dpui-pill'}
        data-tone={pillTone}
        data-stale={stale ? 'true' : undefined}
        data-interactive={hasPopover ? undefined : 'false'}
        aria-label={ariaLabel}
        aria-haspopup={hasPopover ? 'dialog' : undefined}
        aria-expanded={hasPopover ? open : undefined}
        title={title ?? ariaLabel}
        onClick={() => {
          if (!hasPopover) return;
          if (!openRef.current) updatePopoverPosition();
          setOpenSafe((prev) => !prev);
        }}
      >
        {dot ? <StatusDot tone={tone === 'default' ? 'ok' : tone} /> : null}
        <span className="dpui-pill-label">{label}</span>
        <span className="dpui-pill-value">{value}</span>
        {bars.length > 0 ? (
          <span
            aria-hidden={true}
            className="dpui-pill-bars"
            data-sparse={bars.length <= 2 ? 'true' : undefined}
          >
            {bars.map((bar, idx) => (
              <QuotaProgressBar
                key={`${bar.label}-${idx}`}
                pct={bar.pct}
                disabled={bar.disabled}
                tone={bar.tone}
                mini
                height={barHeight}
                label={bar.label}
              />
            ))}
          </span>
        ) : null}
      </button>
      {popover}
    </>
  );
}
