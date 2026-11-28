import React from 'react';
import { renderInBodyPortal } from '../portal.js';
import { mountProviderUiStyles } from '../styles.js';
import type { QuotaMiniBar, Tone } from '../types.js';
import { Button, StatusDot } from './Primitives.js';

export function resolveQuotaTone(pct: number | undefined, disabled = false): Tone {
  if (disabled || pct === undefined) return 'idle';
  if (pct <= 10) return 'error';
  if (pct <= 25) return 'warn';
  return 'ok';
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
  const clamped =
    disabled || pct === undefined || !Number.isFinite(pct)
      ? 0
      : Math.max(0, Math.min(100, pct));
  const resolvedTone = tone ?? resolveQuotaTone(pct, disabled);
  const h = height ?? (mini ? 4 : 6);

  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct === undefined || !Number.isFinite(pct) ? undefined : Math.round(pct)}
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
  React.useEffect(() => mountProviderUiStyles(), []);

  const [open, setOpen] = React.useState(false);
  const [popoverPos, setPopoverPos] = React.useState({ left: 16, bottom: 72 });
  const pillRef = React.useRef<HTMLButtonElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);

  const setOpenSafe = React.useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setOpen((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        if (resolved !== prev) onOpenChange?.(resolved);
        return resolved;
      });
    },
    [onOpenChange],
  );

  const updatePopoverPosition = React.useCallback(() => {
    const el = pillRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(320, Math.max(200, window.innerWidth - 24));
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const bottom = Math.max(12, window.innerHeight - rect.top + 8);
    setPopoverPos({ left, bottom });
  }, []);

  React.useEffect(() => {
    if (!open || typeof document === 'undefined' || typeof window === 'undefined') return;
    updatePopoverPosition();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (pillRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpenSafe(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenSafe(false);
    };
    const onReposition = () => updatePopoverPosition();
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, updatePopoverPosition, setOpenSafe]);

  const bars = miniBars?.slice(0, 5) ?? [];
  const barHeight = bars.length <= 1 ? 6 : bars.length === 2 ? 5 : bars.length === 3 ? 4 : 3;
  const hasPopover = Boolean(children || popoverTitle || onRefresh);
  const pillTone = tone === 'warn' || tone === 'error' ? tone : undefined;

  const popover =
    open && hasPopover
      ? renderInBodyPortal(
          <div
            ref={popoverRef}
            className="dpui-popover"
            role="dialog"
            aria-label={popoverAriaLabel ?? (typeof popoverTitle === 'string' ? popoverTitle : ariaLabel)}
            style={{ left: `${popoverPos.left}px`, bottom: `${popoverPos.bottom}px` }}
          >
            <div className="dpui-row-between">
              <strong>{popoverTitle ?? label}</strong>
              <div className="dpui-row">
                {onRefresh ? (
                  <Button disabled={refreshing} onClick={onRefresh}>
                    {refreshing ? refreshingLabel : refreshLabel}
                  </Button>
                ) : null}
                <Button onClick={() => setOpenSafe(false)}>{closeLabel}</Button>
              </div>
            </div>
            {children}
          </div>,
        )
      : null;

  return (
    <>
      <button
        ref={pillRef}
        type="button"
        className={className ? `dpui-pill ${className}` : 'dpui-pill'}
        data-tone={pillTone}
        style={stale ? { opacity: 0.72 } : undefined}
        aria-label={ariaLabel}
        aria-haspopup={hasPopover ? 'dialog' : undefined}
        aria-expanded={hasPopover ? open : undefined}
        title={title ?? ariaLabel}
        onClick={() => {
          if (hasPopover) setOpenSafe((prev) => !prev);
        }}
      >
        {dot ? <StatusDot tone={tone === 'default' ? 'ok' : tone} /> : null}
        <span className="dpui-pill-label">{label}</span>
        <span className="dpui-pill-value">{value}</span>
        {bars.length > 0 ? (
          <span
            aria-hidden={true}
            style={{ display: 'grid', gap: bars.length <= 2 ? '3px' : '2px' }}
          >
            {bars.map((bar, idx) => (
              <QuotaProgressBar
                key={idx}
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
