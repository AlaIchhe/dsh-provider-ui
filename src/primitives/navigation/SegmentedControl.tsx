import { useCallback, useLayoutEffect, useRef } from 'react';
import type React from 'react';

export interface SegmentedOption<T extends string = string> {
  readonly value: T;
  readonly label: React.ReactNode;
  readonly disabled?: boolean;
}

export interface SlidingHighlightHandle {
  readonly reflow: () => void;
  readonly release: () => void;
}

export interface SegmentGroupProps extends React.ComponentPropsWithRef<'div'> {
  readonly children?: React.ReactNode;
}

/** Shared sliding-pill track used by both SegmentedControl and SettingsTabs. */
export function SegmentGroup({ className, children, ref, ...rest }: SegmentGroupProps) {
  return (
    <div ref={ref} className={className ? `dp2-segment-group ${className}` : 'dp2-segment-group'} {...rest}>
      {children}
    </div>
  );
}

function activeElement(group: HTMLElement): HTMLElement | null {
  return group.querySelector<HTMLElement>('[data-active="true"]');
}

interface PillGeometry {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Measures the active segment and writes CSS custom properties for the sliding
 * highlight pill.
 * - Separates DOM reads from writes to avoid layout thrashing.
 * - Compensates for ancestor CSS scale transforms so pills stay aligned during
 *   modal/panel entrance transitions.
 * - Sets `data-has-highlight="true"` before enabling `data-pill-animated="true"`
 *   on the next frame so initial mount is completely still (zero fly-in from 0,0).
 */
export function useSlidingHighlight(activeKey?: string): {
  readonly ref: React.RefObject<HTMLDivElement | null>;
  readonly handle: SlidingHighlightHandle;
} {
  const groupRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastGeoRef = useRef<PillGeometry | null>(null);
  const armedRef = useRef(false);

  const cancelFrames = useCallback(() => {
    if (frameRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (animFrameRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const measureAndPlace = useCallback(() => {
    const group = groupRef.current;
    if (!group) return;

    const item = activeElement(group);
    if (!item) {
      lastGeoRef.current = null;
      armedRef.current = false;
      group.removeAttribute('data-has-highlight');
      group.removeAttribute('data-pill-animated');
      return;
    }

    // Read phase
    const groupRect = group.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    if (groupRect.width <= 0 || itemRect.width <= 0 || itemRect.height <= 0) return;

    const scale = group.offsetWidth > 0 ? groupRect.width / group.offsetWidth : 1;
    const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const x = Math.round(((itemRect.left - groupRect.left) / safeScale - group.clientLeft) * 100) / 100;
    const y = Math.round(((itemRect.top - groupRect.top) / safeScale - group.clientTop) * 100) / 100;
    const w = Math.round((itemRect.width / safeScale) * 100) / 100;
    const h = Math.round((itemRect.height / safeScale) * 100) / 100;

    const prev = lastGeoRef.current;
    if (prev && prev.x === x && prev.y === y && prev.w === w && prev.h === h) {
      return;
    }
    lastGeoRef.current = { x, y, w, h };

    // Write phase
    group.style.setProperty('--dp2-highlight-x', `${x}px`);
    group.style.setProperty('--dp2-highlight-y', `${y}px`);
    group.style.setProperty('--dp2-highlight-w', `${w}px`);
    group.style.setProperty('--dp2-highlight-h', `${h}px`);
    group.setAttribute('data-has-highlight', 'true');

    if (!armedRef.current) {
      armedRef.current = true;
      if (typeof requestAnimationFrame === 'function') {
        animFrameRef.current = requestAnimationFrame(() => {
          animFrameRef.current = null;
          groupRef.current?.setAttribute('data-pill-animated', 'true');
        });
      }
    }
  }, []);

  const reflow = useCallback(() => {
    if (typeof requestAnimationFrame !== 'function') {
      measureAndPlace();
      return;
    }
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      measureAndPlace();
    });
  }, [measureAndPlace]);

  const release = useCallback(() => {
    cancelFrames();
    lastGeoRef.current = null;
    armedRef.current = false;
    const group = groupRef.current;
    if (!group) return;
    group.removeAttribute('data-has-highlight');
    group.removeAttribute('data-pill-animated');
    group.style.removeProperty('--dp2-highlight-x');
    group.style.removeProperty('--dp2-highlight-y');
    group.style.removeProperty('--dp2-highlight-w');
    group.style.removeProperty('--dp2-highlight-h');
  }, [cancelFrames]);

  useLayoutEffect(() => {
    if (activeKey === undefined) {
      measureAndPlace();
    } else {
      measureAndPlace();
    }
  }, [activeKey, measureAndPlace]);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return release;
    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(reflow) : null;
    const observed = new Set<Element>();
    const syncChildren = () => {
      if (!resizeObserver) return;
      const current = new Set<Element>(Array.from(group.children));
      for (const node of observed) {
        if (!current.has(node)) {
          resizeObserver.unobserve(node);
          observed.delete(node);
        }
      }
      for (const child of current) {
        if (!observed.has(child)) {
          resizeObserver.observe(child);
          observed.add(child);
        }
      }
    };
    resizeObserver?.observe(group);
    syncChildren();
    const mutationObserver =
      typeof MutationObserver === 'function'
        ? new MutationObserver(() => {
            syncChildren();
            reflow();
          })
        : null;
    mutationObserver?.observe(group, { childList: true });
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) reflow();
      });
    }
    return () => {
      cancelled = true;
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      observed.clear();
      release();
    };
  }, [reflow, release]);

  return { ref: groupRef, handle: { reflow, release } };
}

function enabledIndex<T extends string>(options: readonly SegmentedOption<T>[], from: number, step: 1 | -1): number {
  for (let offset = 1; offset <= options.length; offset += 1) {
    const index = (from + step * offset + options.length) % options.length;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

function edgeIndex<T extends string>(options: readonly SegmentedOption<T>[], end: boolean): number {
  if (end) {
    for (let index = options.length - 1; index >= 0; index -= 1) {
      if (!options[index]?.disabled) return index;
    }
    return -1;
  }
  return options.findIndex((option) => !option.disabled);
}

export interface SegmentedControlProps<T extends string = string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  const { ref } = useSlidingHighlight(value);
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled);
  const focusIndex = selectedIndex >= 0 ? selectedIndex : edgeIndex(options, false);

  const move = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (disabled) return;
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = enabledIndex(options, index, 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = enabledIndex(options, index, -1);
    else if (event.key === 'Home') next = edgeIndex(options, false);
    else if (event.key === 'End') next = edgeIndex(options, true);
    if (next < 0) return;
    event.preventDefault();
    buttonsRef.current[next]?.focus();
    const option = options[next];
    if (option && !option.disabled && option.value !== value) onChange(option.value);
  };

  return (
    <SegmentGroup
      ref={ref}
      className={className}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        const itemDisabled = disabled || option.disabled;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttonsRef.current[index] = node;
            }}
            type="button"
            className="dp2-segment"
            role="radio"
            aria-checked={active}
            data-active={active ? 'true' : undefined}
            tabIndex={index === focusIndex ? 0 : -1}
            disabled={itemDisabled}
            onClick={() => {
              if (!itemDisabled && option.value !== value) onChange(option.value);
            }}
            onKeyDown={(event) => move(event, index)}
          >
            {option.label}
          </button>
        );
      })}
    </SegmentGroup>
  );
}
