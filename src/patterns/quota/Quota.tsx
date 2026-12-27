import { useId, useState } from 'react';
import type React from 'react';
import { UiRoot, useUi } from '../../context/index.js';
import type { Tone } from '../../core/types.js';
import { Button, StatusDot, Tag } from '../../primitives/basic/index.js';
import { Popover, type OverlayAlign, type OverlaySide } from '../../primitives/overlay/index.js';

export type QuotaGridProps = React.HTMLAttributes<HTMLDivElement>;

/** One or two columns based on available space, independent of the viewport. */
export function QuotaGrid({ className, ...rest }: QuotaGridProps) {
  return <div className={className ? `dp2-quota-grid ${className}` : 'dp2-quota-grid'} {...rest} />;
}

export interface QuotaGroupProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  readonly title: React.ReactNode;
}

export function QuotaGroup({ title, children, className, ...rest }: QuotaGroupProps) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={className ? `dp2-quota-group ${className}` : 'dp2-quota-group'} {...rest}>
      <div id={id} className="dp2-quota-group-title">{title}</div>
      {children}
    </div>
  );
}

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
  const percentText = clamped > 0 && clamped < 1 ? '<1%' : `${Math.round(clamped)}%`;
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
            {valueText ?? (known ? percentText : stateLabel)}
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
        aria-valuenow={known ? clamped : undefined}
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
  /**
   * Compact pill presentation for narrow composer bars (defaults to `false`):
   * `'auto'` collapses pill text and stale badge when `useUi().isMobile` is true and mini bars are present;
   * `true` always collapses pill text/stale badge while preserving accessible `aria-label` and bars.
   */
  readonly compact?: boolean | 'auto';
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  /** Where to place the built-in refresh button. Defaults to `'footer'`. */
  readonly refreshPlacement?: 'footer' | 'header' | 'none';
  /** Optional quick action inside the popover footer to open this provider's settings (e.g. via `ctx.pluginNavigation.openBundle`). */
  readonly onOpenSettings?: () => void;
  readonly settingsLabel?: React.ReactNode;
  /** Whether to render the popover header close button. Defaults to `true`. */
  readonly showClose?: boolean;
  /** Optional control rendered in the popover header before the close button. */
  readonly headerAction?: React.ReactNode;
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
  compact = false,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onRefresh,
  refreshing = false,
  refreshLabel,
  refreshPlacement = 'footer',
  onOpenSettings,
  settingsLabel,
  showClose = true,
  headerAction,
  closeLabel,
  side = 'above',
  align = 'end',
  ariaLabel,
  className,
  popoverClassName,
  children,
}: ComposerQuotaPillProps) {
  const ui = useUi();
  const { messages } = ui;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const resolvedOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const handleOpenChange = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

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
  const isCompact = compact === true || (compact === 'auto' && ui.isMobile && pillBars.length > 0);
  const compactHideLabel = isCompact && pillBars.length > 0;
  const fallbackLabel =
    typeof label === 'string'
      ? label
      : typeof title === 'string'
        ? title
        : undefined;
  const resolvedAriaLabel = ariaLabel ?? (compactHideLabel ? fallbackLabel : undefined);

  const pillTrigger = (
    <button
      type="button"
      className={className ? `dp2-quota-pill ${className}` : 'dp2-quota-pill'}
      data-tone={resolvedTone}
      data-stale={stale ? 'true' : undefined}
      data-unavailable={unavailable ? 'true' : undefined}
      data-compact={isCompact ? 'true' : undefined}
      disabled={disabled}
      aria-label={resolvedAriaLabel}
      title={isCompact ? fallbackLabel : undefined}
    >
      <StatusDot tone={resolvedTone} />
      {!compactHideLabel ? <span className="dp2-quota-pill-label">{label}</span> : null}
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
      {stale && !isCompact ? <span className="dp2-quota-pill-flag">{messages.stale}</span> : null}
    </button>
  );

  const refreshButton = onRefresh ? (
    <Button
      size="sm"
      variant={refreshPlacement === 'header' && showClose ? 'ghost' : 'subtle'}
      loading={refreshing}
      onClick={onRefresh}
    >
      {refreshing ? messages.refreshing : refreshLabel ?? messages.refresh}
    </Button>
  ) : null;
  const settingsButton = onOpenSettings ? (
    <Button
      size="sm"
      variant="ghost"
      className="dp2-quota-settings-btn"
      onClick={() => {
        handleOpenChange(false);
        onOpenSettings();
      }}
    >
      {settingsLabel ?? messages.settings}
    </Button>
  ) : null;
  const showFooterRefresh = refreshPlacement === 'footer' && refreshButton !== null;
  const showFooter = showFooterRefresh || settingsButton !== null;
  const resolvedHeaderAction =
    refreshPlacement === 'header' && refreshButton ? (
      headerAction !== undefined ? (
        <>
          {headerAction}
          {refreshButton}
        </>
      ) : (
        refreshButton
      )
    ) : (
      headerAction
    );

  return (
    <UiRoot contents>
      <Popover
        trigger={pillTrigger}
        title={title}
        open={resolvedOpen}
        onOpenChange={handleOpenChange}
        closeLabel={closeLabel}
        showClose={showClose}
        headerAction={resolvedHeaderAction}
        side={side}
        align={align}
        className={popoverClassName ? `dp2-quota-popover ${popoverClassName}` : 'dp2-quota-popover'}
      >
        <div className="dp2-quota-popover-body">
          {children}
          {showFooter ? (
            <div
              className="dp2-quota-popover-footer"
              data-split={settingsButton && showFooterRefresh ? 'true' : undefined}
            >
              {settingsButton}
              {showFooterRefresh ? refreshButton : null}
            </div>
          ) : null}
        </div>
      </Popover>
    </UiRoot>
  );
}

export interface TurnUsageMetric {
  readonly id?: string;
  readonly label?: React.ReactNode;
  readonly value: React.ReactNode;
  readonly tone?: Tone;
  /** Mark this metric as estimated (`≈`). */
  readonly approximate?: boolean;
  /** Native hover tooltip for this metric. */
  readonly tooltip?: string;
}

export interface TurnUsageLineProps {
  /** Ordered usage metrics rendered inline with subtle separators. */
  readonly items: readonly TurnUsageMetric[];
  /** Optional leading icon or concise label. */
  readonly leading?: React.ReactNode;
  /** Mark the line as loading (dims existing items or shows `loadingLabel`). */
  readonly loading?: boolean;
  /** Optional placeholder shown when `loading` is true and `items` is empty. */
  readonly loadingLabel?: React.ReactNode;
  /** Mark the whole line as estimated (`≈`). */
  readonly approximate?: boolean;
  /** Tooltip / accessible label describing why values are estimated. */
  readonly approximateLabel?: string;
  /** Native hover tooltip for the whole line. */
  readonly tooltip?: string;
  /** Optional refresh callback rendered as a compact trailing ghost button. */
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshLabel?: React.ReactNode;
  readonly ariaLabel?: string;
  readonly className?: string;
}

/**
 * Pure presentational single-line usage summary suitable for completed-turn
 * footers (e.g. `conversation.chat.turnTail`) and compact status strips.
 * Performs no network requests and carries no billing semantics.
 */
export function TurnUsageLine({
  items,
  leading,
  loading = false,
  loadingLabel,
  approximate = false,
  approximateLabel,
  tooltip,
  onRefresh,
  refreshing = false,
  refreshLabel,
  ariaLabel,
  className,
}: TurnUsageLineProps) {
  const { messages } = useUi();
  if (!loading && items.length === 0 && leading === undefined && !onRefresh) {
    return null;
  }
  return (
    <div
      className={className ? `dp2-turn-usage ${className}` : 'dp2-turn-usage'}
      data-loading={loading ? 'true' : undefined}
      data-approximate={approximate ? 'true' : undefined}
      title={tooltip}
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
    >
      {leading !== undefined ? (
        <span className="dp2-turn-usage-leading" aria-hidden="true">
          {leading}
        </span>
      ) : null}
      {approximate ? (
        <span
          className="dp2-turn-usage-approx"
          title={approximateLabel}
          aria-label={approximateLabel}
          aria-hidden={approximateLabel ? undefined : true}
        >
          ≈
        </span>
      ) : null}
      {items.length > 0 ? (
        <span className="dp2-turn-usage-items">
          {items.map((item, idx) => (
            <span
              key={item.id ?? `${idx}`}
              className="dp2-turn-usage-item"
              data-tone={item.tone}
              title={item.tooltip}
            >
              {item.approximate ? (
                <span className="dp2-turn-usage-approx" aria-hidden="true">
                  ≈
                </span>
              ) : null}
              {item.label !== undefined ? (
                <span className="dp2-turn-usage-label">{item.label}</span>
              ) : null}
              <span className="dp2-turn-usage-value">{item.value}</span>
            </span>
          ))}
        </span>
      ) : loading && loadingLabel !== undefined ? (
        <span className="dp2-turn-usage-loading">{loadingLabel}</span>
      ) : null}
      {onRefresh ? (
        <Button
          size="sm"
          variant="ghost"
          className="dp2-turn-usage-refresh"
          loading={refreshing}
          onClick={onRefresh}
        >
          {refreshing ? messages.refreshing : refreshLabel ?? messages.refresh}
        </Button>
      ) : null}
    </div>
  );
}
