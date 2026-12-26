import { useId, useInsertionEffect, useState } from 'react';
import type React from 'react';
import { mountProviderUiStyles } from '../../core/index.js';

const join = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

function useMenuStyles() {
  useInsertionEffect(() => mountProviderUiStyles(), []);
}

function ChevronRightIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 2.5L8 6L4.5 9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.75 7.25L5.5 10L11.25 4.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface MenuGroupProps extends React.HTMLAttributes<HTMLElement> {
  /** Optional group heading matching DSH MenuGroup typography. */
  readonly label?: React.ReactNode;
  /** Keep the heading pinned to the top of a scrolling menu container. */
  readonly sticky?: boolean;
}

export function MenuGroup({
  label,
  sticky = false,
  className,
  children,
  ...rest
}: MenuGroupProps) {
  useMenuStyles();
  const headingId = useId();
  return (
    <section
      {...rest}
      role="group"
      aria-labelledby={label !== undefined ? headingId : undefined}
      data-menu-group=""
      className={join('dp2-menu-group', className)}
      data-sticky={sticky ? 'true' : undefined}
    >
      {label !== undefined ? (
        <>
          <span aria-hidden="true" data-menu-group-start="" className="dp2-menu-group-start" />
          <div id={headingId} data-menu-group-heading="" className="dp2-menu-group-label">
            {label}
          </div>
        </>
      ) : null}
      {children}
    </section>
  );
}

export type MenuItemTone = 'default' | 'danger';

export interface MenuItemProps extends Omit<React.ComponentPropsWithRef<'button'>, 'value'> {
  /** Primary label; falls back to `children` when omitted. */
  readonly label?: React.ReactNode;
  /** Optional secondary line under the label. */
  readonly description?: React.ReactNode;
  /** Right-aligned muted value (e.g. current selection summary in model-menu root rows). */
  readonly value?: React.ReactNode;
  /** Optional leading icon slot. */
  readonly icon?: React.ReactNode;
  /** Optional trailing content rendered before any submenu chevron. */
  readonly trailing?: React.ReactNode;
  /** Show a trailing right chevron indicating a drilled pane or submenu. Defaults to `true` when `paneKey` is set. */
  readonly submenu?: boolean;
  /**
   * Key matching a registered `conversation.input.model.pane` entry.
   * Sets `data-model-menu-pane` so DSH restores keyboard focus to this row when leaving the pane.
   */
  readonly paneKey?: string;
  readonly tone?: MenuItemTone;
}

export function MenuItem({
  label,
  description,
  value,
  icon,
  trailing,
  submenu,
  paneKey,
  tone = 'default',
  className,
  type = 'button',
  children,
  ref,
  ...rest
}: MenuItemProps) {
  useMenuStyles();
  const content = label ?? children;
  const showChevron = submenu ?? paneKey !== undefined;

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      role="menuitem"
      data-model-menu-pane={paneKey}
      data-tone={tone !== 'default' ? tone : undefined}
      className={join('dp2-menu-item', className)}
    >
      {icon !== undefined ? (
        <span className="dp2-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="dp2-menu-item-copy">
        <span className="dp2-menu-item-label">{content}</span>
        {description !== undefined ? (
          <span className="dp2-menu-item-desc">{description}</span>
        ) : null}
      </span>
      {value !== undefined ? (
        <span className="dp2-menu-item-value" title={typeof value === 'string' ? value : undefined}>
          {value}
        </span>
      ) : null}
      {trailing !== undefined ? (
        <span className="dp2-menu-item-trailing">{trailing}</span>
      ) : null}
      {showChevron ? (
        <span className="dp2-menu-item-chevron" aria-hidden="true">
          <ChevronRightIcon />
        </span>
      ) : null}
    </button>
  );
}

export interface MenuRadioItemProps extends React.ComponentPropsWithRef<'button'> {
  readonly checked: boolean;
  /** Primary label; falls back to `children` when omitted. */
  readonly label?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly icon?: React.ReactNode;
  readonly trailing?: React.ReactNode;
  /** Show a subtle in-flight indicator instead of the checkmark while switching. */
  readonly loading?: boolean;
}

export function MenuRadioItem({
  checked,
  label,
  description,
  icon,
  trailing,
  loading = false,
  className,
  type = 'button',
  disabled,
  children,
  ref,
  ...rest
}: MenuRadioItemProps) {
  useMenuStyles();
  const content = label ?? children;

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      role="menuitemradio"
      aria-checked={checked}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      data-checked={checked ? 'true' : undefined}
      data-loading={loading ? 'true' : undefined}
      className={join('dp2-menu-item', 'dp2-menu-radio-item', className)}
    >
      {icon !== undefined ? (
        <span className="dp2-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="dp2-menu-item-copy">
        <span className="dp2-menu-item-label">{content}</span>
        {description !== undefined ? (
          <span className="dp2-menu-item-desc">{description}</span>
        ) : null}
      </span>
      {trailing !== undefined ? (
        <span className="dp2-menu-item-trailing">{trailing}</span>
      ) : null}
      <span className="dp2-menu-item-check" aria-hidden="true">
        {loading ? <span className="dp2-menu-item-spinner" /> : checked ? <CheckIcon /> : null}
      </span>
    </button>
  );
}

export interface MenuSwitchItemProps
  extends Omit<React.ComponentPropsWithRef<'button'>, 'onChange'> {
  readonly checked: boolean;
  readonly onCheckedChange?: (checked: boolean) => void;
  /** Primary label; falls back to `children` when omitted. */
  readonly label?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly icon?: React.ReactNode;
}

export function MenuSwitchItem({
  checked,
  onCheckedChange,
  label,
  description,
  icon,
  disabled,
  className,
  type = 'button',
  onClick,
  children,
  ref,
  ...rest
}: MenuSwitchItemProps) {
  useMenuStyles();
  const [moved, setMoved] = useState(false);
  const content = label ?? children;

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      data-checked={checked ? 'true' : 'false'}
      data-moved={moved ? 'true' : undefined}
      className={join('dp2-menu-item', 'dp2-menu-switch-item', className)}
      onClick={(event) => {
        if (disabled) return;
        setMoved(true);
        onClick?.(event);
        if (!event.defaultPrevented) {
          onCheckedChange?.(!checked);
        }
      }}
    >
      {icon !== undefined ? (
        <span className="dp2-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="dp2-menu-item-copy">
        <span className="dp2-menu-item-label">{content}</span>
        {description !== undefined ? (
          <span className="dp2-menu-item-desc">{description}</span>
        ) : null}
      </span>
      <span className="dp2-menu-switch-track" aria-hidden="true">
        <span className="dp2-menu-switch-thumb" />
      </span>
    </button>
  );
}

export function MenuDivider({ className, ...rest }: React.HTMLAttributes<HTMLHRElement>) {
  useMenuStyles();
  // oxlint-disable-next-line jsx-a11y/no-redundant-roles
  return <hr {...rest} role="separator" className={join('dp2-menu-divider', className)} />;
}
