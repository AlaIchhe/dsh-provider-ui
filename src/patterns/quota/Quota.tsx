import type React from 'react';
import { UiRoot, useUi } from '../../context/index.js';
import type { Tone } from '../../core/types.js';
import { Button, StatusDot, Tag } from '../../primitives/basic/index.js';
import { Popover, type OverlayAlign, type OverlaySide } from '../../primitives/overlay/index.js';

export interface ResolveQuotaToneOptions {
  readonly stale?: boolean;
  readonly disabled?: boolean;
  readonly warnThreshold?: number;
  readonly errorThreshold?: number;
}

/**
 * Resolve a semantic quota tone from remaining percentage (0..100).
 * Explicitly distinguishes real `0` (`'error'`) from unknown `null`/`undefined`/`NaN` (`'idle'`),
 * as well as `disabled` (`'idle'`) and `stale` (`'warn'`).
 */
export function resolveQuotaTone(
  remainingPercent: number | null | undefined,
  options: ResolveQuotaToneOptions = {},
): Tone {
  if (options.disabled) return 'idle';
  if (options.stale) return 'warn';
  if (remainingPercent === null || remainingPercent === undefined || !Number.isFinite(remainingPercent)) {
    return 'idle';
  }
  const errorAt = options.errorThreshold ?? 10;
  const warnAt = options.warnThreshold ?? 30;
  if (remainingPercent <= errorAt) return 'error';
  if (remainingPercent <= warnAt) return 'warn';
  return 'ok';
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export interface QuotaProgressBarProps {
  readonly label?: React.ReactNode;
  readonly valueText?: React.ReactNode;
  readonly subtitle?: React.ReactNode;
  /** Remaining percentage in [0, 100]; null/undefined marks unknown state. */
  readonly percent?: number | null;
  readonly tone?: Tone;
  readonly stale?: boolean;
  readonly disabled?: boolean;
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

export function QuotaProgressBar({
  label,
  valueText,
  subtitle,
  percent,
  tone,
  stale = false,
  disabled = false,
  size = 'md',
  className,
}: QuotaProgressBarProps) {
  const { messages } = useUi();
  const known = percent !== null && percent !== undefined && Number.isFinite(percent);
  const clamped = known ? clampPercent(percent) : 0;
  const resolvedTone = tone ?? resolveQuotaTone(percent, { stale, disabled });
  const stateLabel = disabled
    ? messages.disabled
    : stale
      ? messages.stale
      : !known
        ? messages.unavailable
        : undefined;

  return (
    <div
      className={className ? `dp2-quota-bar ${className}` : 'dp2-quota-bar'}
      data-size={size}
      data-tone={resolvedTone}
      data-known={known ? 'true' : 'false'}
      data-stale={stale ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
    >
      {label !== undefined || valueText !== undefined || stateLabel !== undefined ? (
        <div className="dp2-quota-bar-head">
          <span className="dp2-quota-bar-label">{label}</span>
          <span className="dp2-quota-bar-value">
            {valueText ?? (known ? `${Math.round(clamped)}%` : stateLabel)}
            {stale && valueText !== undefined ? (
              <Tag tone="warn" className="dp2-quota-bar-badge">
                {messages.stale}
              </Tag>
            ) : null}
          </span>
        </div>
      ) : null}
      <div
        className="dp2-quota-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={known ? Math.round(clamped) : undefined}
        aria-valuetext={typeof valueText === 'string' ? valueText : stateLabel}
        aria-label={typeof label === 'string' ? label : undefined}
      >
        <div
          className="dp2-quota-fill"
          data-tone={resolvedTone}
          style={{ width: known ? `${clamped}%` : '0%' }}
        />
      </div>
      {subtitle !== undefined ? <div className="dp2-quota-bar-subtitle">{subtitle}</div> : null}
    </div>
  );
}

export interface QuotaSegment {
  readonly id: string;
  readonly label: React.ReactNode;
  readonly value: number;
  readonly tone?: Tone;
  readonly valueText?: React.ReactNode;
}

export interface SegmentedQuotaBarProps {
  readonly segments: readonly QuotaSegment[];
  readonly total?: number;
  readonly label?: React.ReactNode;
  readonly valueText?: React.ReactNode;
  readonly showLegend?: boolean;
  readonly className?: string;
}

/**
 * Multi-segment proportional bar useful for visualizing multi-tier quota
 * or token consumption breakdowns.
 */
export function SegmentedQuotaBar({
  segments,
  total,
  label,
  valueText,
  showLegend = true,
  className,
}: SegmentedQuotaBarProps) {
  const safeSegments = segments.map((seg) => ({
    ...seg,
    value: Number.isFinite(seg.value) && seg.value > 0 ? seg.value : 0,
  }));
  const sum = safeSegments.reduce((acc, seg) => acc + seg.value, 0);
  const denominator = total !== undefined && Number.isFinite(total) && total > 0 ? Math.max(total, sum) : sum;

  return (
    <div className={className ? `dp2-segmented-quota ${className}` : 'dp2-segmented-quota'}>
      {label !== undefined || valueText !== undefined ? (
        <div className="dp2-quota-bar-head">
          <span className="dp2-quota-bar-label">{label}</span>
          <span className="dp2-quota-bar-value">{valueText}</span>
        </div>
      ) : null}
      <div className="dp2-segmented-quota-track" role="img" aria-label={typeof label === 'string' ? label : undefined}>
        {denominator > 0
          ? safeSegments
              .filter((seg) => seg.value > 0)
              .map((seg) => (
                <span
                  key={seg.id}
                  className="dp2-segmented-quota-slice"
                  data-tone={seg.tone ?? 'brand'}
                  style={{ width: `${(seg.value / denominator) * 100}%` }}
                />
              ))
          : null}
      </div>
      {showLegend && safeSegments.length > 0 ? (
        <div className="dp2-segmented-quota-legend">
          {safeSegments.map((seg) => (
            <span key={seg.id} className="dp2-segmented-quota-legend-item">
              <StatusDot tone={seg.tone ?? 'brand'} />
              <span className="dp2-segmented-quota-legend-label">{seg.label}</span>
              {seg.valueText !== undefined ? (
                <span className="dp2-segmented-quota-legend-value">{seg.valueText}</span>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export interface ComposerQuotaMiniBar {
  /** Remaining percentage in [0, 100]; omit or pass null for unknown state. */
  readonly percent?: number | null;
  readonly tone?: Tone;
  readonly disabled?: boolean;
  /** Optional descriptive label for the bar (bars are decorative inside the pill button). */
  readonly label?: string;
}

export interface ComposerQuotaPillProps {
  /** Concise label shown inside the composer pill button. */
  readonly label: React.ReactNode;
  /** Popover header title. */
  readonly title: React.ReactNode;
  /** Remaining percentage (0..100); omit or pass null for unknown state. */
  readonly percent?: number | null;
  /**
   * Optional compact progress bars rendered inside the pill trigger (up to 5).
   * Omit to derive a single inline bar from `percent`; pass `[]` to hide inline bars.
   */
  readonly miniBars?: readonly ComposerQuotaMiniBar[];
  readonly tone?: Tone;
  readonly stale?: boolean;
  readonly unavailable?: boolean;
  readonly disabled?: boolean;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly closeLabel?: string;
  readonly side?: OverlaySide;
  readonly align?: OverlayAlign;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly popoverClassName?: string;
  readonly children?: React.ReactNode;
}

/**
 * Compact composer-bar quota trigger + anchored popover.
 * Automatically consumes `portal` and `viewport` from `UiContext` (populated
 * by `registerComposerQuotaSlot`) and participates in cross-bundle popover
 * mutex and CSS zoom compensation.
 */
export function ComposerQuotaPill({
  label,
  title,
  percent,
  miniBars,
  tone,
  stale = false,
  unavailable = false,
  disabled = false,
  open,
  defaultOpen,
  onOpenChange,
  onRefresh,
  refreshing = false,
  refreshLabel,
  closeLabel,
  side = 'above',
  align = 'end',
  ariaLabel,
  className,
  popoverClassName,
  children,
}: ComposerQuotaPillProps) {
  const { messages } = useUi();
  const knownPercent =
    !unavailable && percent !== null && percent !== undefined && Number.isFinite(percent)
      ? clampPercent(percent)
      : undefined;
  const resolvedTone = tone ?? resolveQuotaTone(knownPercent ?? null, { stale, disabled });
  const pillBars: readonly ComposerQuotaMiniBar[] =
    miniBars !== undefined
      ? miniBars.slice(0, 5)
      : knownPercent !== undefined
        ? [{ percent: knownPercent, tone: resolvedTone }]
        : [];

  const pillTrigger = (
    <button
      type="button"
      className={className ? `dp2-quota-pill ${className}` : 'dp2-quota-pill'}
      data-tone={resolvedTone}
      data-stale={stale ? 'true' : undefined}
      data-unavailable={unavailable ? 'true' : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      <StatusDot tone={resolvedTone} />
      <span className="dp2-quota-pill-label">{label}</span>
      {pillBars.length > 0 ? (
        <span
          className="dp2-quota-pill-bars"
          data-count={pillBars.length}
          data-sparse={pillBars.length <= 2 ? 'true' : undefined}
          aria-hidden="true"
        >
          {pillBars.map((bar, idx) => {
            const barPercent =
              bar.percent !== null &&
              bar.percent !== undefined &&
              Number.isFinite(bar.percent)
                ? clampPercent(bar.percent)
                : null;
            const barTone = bar.tone ?? resolveQuotaTone(barPercent, { disabled: bar.disabled });
            return (
              <span
                key={`${bar.label ?? 'bar'}-${idx}`}
                className="dp2-quota-mini-bar"
                data-tone={barTone}
                data-disabled={bar.disabled ? 'true' : undefined}
              >
                <span
                  className="dp2-quota-mini-fill"
                  style={{ width: barPercent === null ? '0%' : `${barPercent}%` }}
                />
              </span>
            );
          })}
        </span>
      ) : null}
      {stale ? <span className="dp2-quota-pill-flag">{messages.stale}</span> : null}
    </button>
  );

  return (
    <UiRoot contents>
      <Popover
        trigger={pillTrigger}
        title={title}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        closeLabel={closeLabel}
        side={side}
        align={align}
        className={popoverClassName ? `dp2-quota-popover ${popoverClassName}` : 'dp2-quota-popover'}
      >
        <div className="dp2-quota-popover-body">
          {children}
          {onRefresh ? (
            <div className="dp2-quota-popover-footer">
              <Button size="sm" variant="subtle" loading={refreshing} onClick={onRefresh}>
                {refreshing ? messages.refreshing : refreshLabel ?? messages.refresh}
              </Button>
            </div>
          ) : null}
        </div>
      </Popover>
    </UiRoot>
  );
}
