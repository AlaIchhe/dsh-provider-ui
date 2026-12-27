import { useId, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { SegmentGroup, useSlidingHighlight } from '../../primitives/navigation/index.js';

export interface SettingsTab<T extends string = string> {
  readonly id: T;
  readonly label: React.ReactNode;
  readonly content: React.ReactNode;
  readonly disabled?: boolean;
  readonly keepMounted?: boolean;
  readonly icon?: React.ReactNode;
  readonly badge?: React.ReactNode;
}

export interface SettingsTabsProps<T extends string = string> {
  readonly tabs: readonly SettingsTab<T>[];
  readonly value?: T;
  /** Initial active tab id when uncontrolled. */
  readonly defaultValue?: T;
  readonly onChange?: (value: T) => void;
  readonly ariaLabel?: string;
  readonly className?: string;
}

function firstEnabled<T extends string>(tabs: readonly SettingsTab<T>[]): T | undefined {
  return tabs.find((tab) => !tab.disabled)?.id;
}

export function SettingsTabs<T extends string>({
  tabs,
  value,
  defaultValue,
  onChange,
  ariaLabel = 'Settings sections',
  className,
}: SettingsTabsProps<T>) {
  const valid = (id: T | undefined): id is T =>
    id !== undefined && tabs.some((tab) => tab.id === id && !tab.disabled);
  const [internalValue, setInternalValue] = useState<T | undefined>(() => {
    const candidate = value ?? defaultValue;
    return valid(candidate) ? candidate : firstEnabled(tabs);
  });
  const selectedValue = value ?? internalValue;
  const activeValue = valid(selectedValue) ? selectedValue : firstEnabled(tabs);
  if (value === undefined && activeValue !== internalValue) setInternalValue(activeValue);
  const activeIndex = tabs.findIndex((tab) => tab.id === activeValue);
  const recoverFocus = selectedValue !== undefined && !valid(selectedValue);
  const [navState, setNavState] = useState<{
    readonly index: number;
    readonly direction: 'forward' | 'back' | 'none';
  }>(() => ({ index: activeIndex, direction: 'none' }));
  const baseId = useId();
  const { ref } = useSlidingHighlight(activeValue);
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([]);
  useLayoutEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    if (recoverFocus && (!active || active === document.body || !active.isConnected || active.matches(':disabled'))) {
      buttonsRef.current[activeIndex]?.focus();
    }
  }, [activeIndex, recoverFocus]);

  // Derive directional transition purely from previous rendered index (React 19 StrictMode safe)
  let direction = navState.direction;
  if (activeIndex >= 0 && activeIndex !== navState.index) {
    const nextDir =
      navState.index >= 0 ? (activeIndex > navState.index ? 'forward' : 'back') : 'none';
    direction = nextDir;
    setNavState({ index: activeIndex, direction: nextDir });
  }

  const pick = (next: T) => {
    const nextIndex = tabs.findIndex((tab) => tab.id === next);
    if (nextIndex < 0 || tabs[nextIndex]?.disabled) return;
    if (nextIndex !== activeIndex) {
      setNavState({
        index: nextIndex,
        direction: activeIndex >= 0 ? (nextIndex >= activeIndex ? 'forward' : 'back') : 'none',
      });
    }
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  };

  const move = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step) {
      for (let offset = 1; offset <= tabs.length; offset += 1) {
        const candidate = (index + step * offset + tabs.length) % tabs.length;
        if (!tabs[candidate]?.disabled) {
          next = candidate;
          break;
        }
      }
    } else if (event.key === 'Home') {
      next = tabs.findIndex((tab) => !tab.disabled);
    } else if (event.key === 'End') {
      for (let candidate = tabs.length - 1; candidate >= 0; candidate -= 1) {
        if (!tabs[candidate]?.disabled) {
          next = candidate;
          break;
        }
      }
    }
    if (next < 0) return;
    event.preventDefault();
    buttonsRef.current[next]?.focus();
    const tab = tabs[next];
    if (tab) pick(tab.id);
  };

  return (
    <div className={className ? `dp2-settings-tabs ${className}` : 'dp2-settings-tabs'}>
      <SegmentGroup ref={ref} role="tablist" aria-label={ariaLabel} className="dp2-settings-tab-list">
        {tabs.map((tab, index) => {
          const active = tab.id === activeValue;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                buttonsRef.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-${tab.id}-tab`}
              className="dp2-segment dp2-settings-tab"
              aria-selected={active}
              aria-controls={`${baseId}-${tab.id}-panel`}
              data-active={active ? 'true' : undefined}
              tabIndex={active ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => pick(tab.id)}
              onKeyDown={(event) => move(event, index)}
            >
              {tab.icon ? (
                <span className="dp2-settings-tab-icon" aria-hidden="true">
                  {tab.icon}
                </span>
              ) : null}
              <span className="dp2-settings-tab-label">{tab.label}</span>
              {tab.badge !== undefined ? <span className="dp2-settings-tab-badge">{tab.badge}</span> : null}
            </button>
          );
        })}
      </SegmentGroup>
      <div className="dp2-settings-panels">
        {tabs.map((tab) => {
          const active = tab.id === activeValue;
          if (!active && !tab.keepMounted) return null;
          return (
            <section
              key={tab.id}
              id={`${baseId}-${tab.id}-panel`}
              aria-labelledby={`${baseId}-${tab.id}-tab`}
              className="dp2-settings-panel"
              data-active={active ? 'true' : undefined}
              data-direction={active && direction !== 'none' ? direction : undefined}
              role="tabpanel"
              aria-hidden={!active}
              hidden={!active}
              tabIndex={0}
            >
              {tab.content}
            </section>
          );
        })}
      </div>
    </div>
  );
}
