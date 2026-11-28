import React from 'react';
import { PROVIDER_UI_STYLE_VERSION, mountProviderUiStyles } from '../styles.js';
import type { SegmentOption, TabItem } from '../types.js';

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div className="dpui-segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          className="dpui-seg-btn"
          aria-selected={opt.value === value}
          disabled={opt.disabled}
          onClick={() => {
            if (!opt.disabled && opt.value !== value) onChange(opt.value);
          }}
        >
          {opt.label}
        </button>
      ))}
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
  return (
    <>
      <div className="dpui-tabs" role="tablist" aria-label={ariaLabel}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="dpui-tab"
            aria-selected={tab.id === activeTab}
            disabled={tab.disabled}
            onClick={() => {
              if (!tab.disabled) onChange(tab.id);
            }}
          >
            <span>{tab.label}</span>
            {tab.badge ? <span className="dpui-tag">{tab.badge}</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        if (!isActive && !tab.keepMounted) return null;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            style={{ display: isActive ? 'grid' : 'none', gap: '12px' }}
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
  React.useEffect(() => mountProviderUiStyles(), []);

  const [uncontrolledTab, setUncontrolledTab] = React.useState<T | undefined>(tabs?.[0]?.id);
  const currentTab = activeTab ?? uncontrolledTab ?? tabs?.[0]?.id;

  const handleTabChange = (next: T) => {
    if (onTabChange) {
      onTabChange(next);
    } else {
      setUncontrolledTab(next);
    }
  };

  return (
    <div
      className={className ? `dpui-shell ${className}` : 'dpui-shell'}
      data-dpui={PROVIDER_UI_STYLE_VERSION}
    >
      {title || subtitle || headerExtra ? (
        <header className="dpui-header">
          <div className="dpui-header-text">
            {title ? <h2 className="dpui-title">{title}</h2> : null}
            {subtitle ? <p className="dpui-subtitle">{subtitle}</p> : null}
          </div>
          {headerExtra ? <div className="dpui-row">{headerExtra}</div> : null}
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
