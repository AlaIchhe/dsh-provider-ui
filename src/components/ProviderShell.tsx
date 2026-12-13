import { useEffect, useId, useRef, useState } from 'react';
import type React from 'react';
import { PROVIDER_UI_STYLE_VERSION, mountProviderUiStyles } from '../styles.js';
import type { SegmentOption, TabItem } from '../types.js';

function hasRenderable(value: React.ReactNode): boolean {
  return value !== undefined && value !== null && value !== '' && value !== false;
}

function findNextEnabledIndex(
  items: readonly { readonly disabled?: boolean }[],
  fromIndex: number,
  step: 1 | -1,
): number {
  const len = items.length;
  if (len === 0) return -1;
  for (let offset = 1; offset <= len; offset += 1) {
    const idx = (fromIndex + step * offset + len) % len;
    if (!items[idx]?.disabled) return idx;
  }
  return -1;
}

function findEdgeEnabledIndex(
  items: readonly { readonly disabled?: boolean }[],
  fromEnd: boolean,
): number {
  if (fromEnd) {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (!items[i]?.disabled) return i;
    }
    return -1;
  }
  return items.findIndex((item) => !item.disabled);
}

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel?: string;
  readonly className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const firstEnabledIdx = findEdgeEnabledIndex(options, false);
  const selectedIdx = options.findIndex((opt) => opt.value === value && !opt.disabled);
  const focusableIdx = selectedIdx !== -1 ? selectedIdx : firstEnabledIdx;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIdx = findNextEnabledIndex(options, idx, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIdx = findNextEnabledIndex(options, idx, -1);
    } else if (event.key === 'Home') {
      nextIdx = findEdgeEnabledIndex(options, false);
    } else if (event.key === 'End') {
      nextIdx = findEdgeEnabledIndex(options, true);
    }
    if (nextIdx === -1) return;
    event.preventDefault();
    btnRefs.current[nextIdx]?.focus();
    const target = options[nextIdx];
    if (target && !target.disabled && target.value !== value) {
      onChange(target.value);
    }
  };

  return (
    <div
      className={className ? `dpui-segmented ${className}` : 'dpui-segmented'}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((opt, idx) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            className="dpui-seg-btn"
            aria-checked={isSelected}
            tabIndex={idx === focusableIdx ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => {
              if (!opt.disabled && opt.value !== value) onChange(opt.value);
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export interface TabsProps<T extends string> {
  readonly tabs: readonly TabItem<T>[];
  readonly activeTab: T;
  readonly onChange: (tabId: T) => void;
  readonly ariaLabel?: string;
}

export function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
}: TabsProps<T>) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const firstEnabledIdx = findEdgeEnabledIndex(tabs, false);
  const activeIdx = tabs.findIndex((tab) => tab.id === activeTab && !tab.disabled);
  const focusableIdx = activeIdx !== -1 ? activeIdx : firstEnabledIdx;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = -1;
    if (event.key === 'ArrowRight') {
      nextIdx = findNextEnabledIndex(tabs, idx, 1);
    } else if (event.key === 'ArrowLeft') {
      nextIdx = findNextEnabledIndex(tabs, idx, -1);
    } else if (event.key === 'Home') {
      nextIdx = findEdgeEnabledIndex(tabs, false);
    } else if (event.key === 'End') {
      nextIdx = findEdgeEnabledIndex(tabs, true);
    }
    if (nextIdx === -1) return;
    event.preventDefault();
    tabRefs.current[nextIdx]?.focus();
    const target = tabs[nextIdx];
    if (target && !target.disabled && target.id !== activeTab) {
      onChange(target.id);
    }
  };

  return (
    <>
      <div className="dpui-tabs" role="tablist" aria-label={ariaLabel}>
        {tabs.map((tab, idx) => {
          const isSelected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${baseId}-tab-${idx}`}
              type="button"
              role="tab"
              className="dpui-tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${idx}`}
              tabIndex={idx === focusableIdx ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => {
                if (!tab.disabled) onChange(tab.id);
              }}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span>{tab.label}</span>
              {hasRenderable(tab.badge) ? <span className="dpui-tag">{tab.badge}</span> : null}
            </button>
          );
        })}
      </div>
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeTab;
        if (!isActive && !tab.keepMounted) return null;
        return (
          <div
            key={tab.id}
            id={`${baseId}-panel-${idx}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${idx}`}
            className="dpui-tabpanel"
            hidden={!isActive}
          >
            {tab.content}
          </div>
        );
      })}
    </>
  );
}

export interface ProviderShellProps<T extends string = string> {
  readonly title?: React.ReactNode;
  readonly subtitle?: React.ReactNode;
  readonly headerExtra?: React.ReactNode;
  readonly tabs?: readonly TabItem<T>[];
  readonly activeTab?: T;
  readonly onTabChange?: (tabId: T) => void;
  readonly tablistAriaLabel?: string;
  readonly className?: string;
  readonly children?: React.ReactNode;
}

export function ProviderShell<T extends string = string>({
  title,
  subtitle,
  headerExtra,
  tabs,
  activeTab,
  onTabChange,
  tablistAriaLabel,
  className,
  children,
}: ProviderShellProps<T>) {
  useEffect(() => mountProviderUiStyles(), []);

  const defaultTab = tabs?.find((t) => !t.disabled)?.id ?? tabs?.[0]?.id;
  const [uncontrolledTab, setUncontrolledTab] = useState<T | undefined>(defaultTab);
  const candidateTab = activeTab ?? uncontrolledTab;
  const currentTab =
    candidateTab !== undefined && tabs?.some((t) => t.id === candidateTab)
      ? candidateTab
      : defaultTab;

  const handleTabChange = (next: T) => {
    if (activeTab === undefined) {
      setUncontrolledTab(next);
    }
    onTabChange?.(next);
  };

  const showTitle = hasRenderable(title);
  const showSubtitle = hasRenderable(subtitle);
  const showHeaderExtra = hasRenderable(headerExtra);

  return (
    <div
      className={className ? `dpui-shell ${className}` : 'dpui-shell'}
      data-dpui={PROVIDER_UI_STYLE_VERSION}
    >
      {showTitle || showSubtitle || showHeaderExtra ? (
        <header className="dpui-header">
          <div className="dpui-header-text">
            {showTitle ? <h2 className="dpui-title">{title}</h2> : null}
            {showSubtitle ? <p className="dpui-subtitle">{subtitle}</p> : null}
          </div>
          {showHeaderExtra ? <div className="dpui-row">{headerExtra}</div> : null}
        </header>
      ) : null}

      {tabs && tabs.length > 0 && currentTab !== undefined ? (
        <Tabs
          tabs={tabs}
          activeTab={currentTab}
          onChange={handleTabChange}
          ariaLabel={tablistAriaLabel}
        />
      ) : null}

      {children}
    </div>
  );
}
