import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import type { Tone } from '../../core/types.js';
import { Button } from './button.js';
import { join, toAriaLabel } from './utils.js';

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: Tone;
}

export function Tag({ tone = 'default', className, ...rest }: TagProps) {
  return <span {...rest} className={join('dp2-tag', className)} data-tone={tone} />;
}

export interface ChipProps extends React.ComponentPropsWithRef<'button'> {
  readonly active?: boolean;
}

export function Chip({ active = false, className, ref, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={join('dp2-chip', className)}
      aria-pressed={active}
      data-active={active ? 'true' : undefined}
    />
  );
}

export interface StatusDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: Tone;
}

export function StatusDot({ tone = 'idle', className, ...rest }: StatusDotProps) {
  return <span {...rest} aria-hidden="true" className={join('dp2-status-dot', className)} data-tone={tone} />;
}

export type NoticeKind = 'info' | 'ok' | 'warn' | 'error' | 'busy';

export interface NoticeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  readonly kind?: NoticeKind;
  /** Optional leading icon rendered beside the notice body. */
  readonly icon?: React.ReactNode;
  /** Optional heading rendered above the body content. */
  readonly title?: React.ReactNode;
  /** Optional trailing action slot (e.g. Retry button) aligned with the dismiss button. */
  readonly action?: React.ReactNode;
  /** Render a compact dismiss button. Uncontrolled when `onDismiss` is omitted. */
  readonly dismissible?: boolean;
  readonly onDismiss?: () => void;
  readonly dismissLabel?: React.ReactNode;
}

export function Notice({
  kind = 'info',
  icon,
  title,
  action,
  dismissible = false,
  onDismiss,
  dismissLabel,
  role,
  className,
  children,
  ...rest
}: NoticeProps) {
  const { messages } = useUi();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const resolvedDismissLabel = dismissLabel ?? messages.dismiss;
  const resolvedDismissAria = toAriaLabel(dismissLabel, messages.dismiss);
  const hasActions = action !== undefined || dismissible;

  return (
    <div
      {...rest}
      className={join('dp2-notice', className)}
      data-kind={kind}
      data-has-title={title !== undefined ? 'true' : undefined}
      data-dismissible={dismissible ? 'true' : undefined}
      role={role ?? (kind === 'error' ? 'alert' : 'status')}
    >
      {icon !== undefined ? (
        <span className="dp2-notice-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <div className="dp2-notice-body">
        {title !== undefined ? <div className="dp2-notice-title">{title}</div> : null}
        {children !== undefined ? <div className="dp2-notice-content">{children}</div> : null}
      </div>
      {hasActions ? (
        <div className="dp2-notice-actions">
          {action}
          {dismissible ? (
            <button
              type="button"
              className="dp2-notice-dismiss"
              aria-label={resolvedDismissAria}
              onClick={() => {
                if (!onDismiss) setDismissed(true);
                onDismiss?.();
              }}
            >
              <span aria-hidden="true">{resolvedDismissLabel}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface CodeBlockProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onCopy'> {
  readonly copyText?: string;
  readonly copyLabel?: React.ReactNode;
  readonly copiedLabel?: React.ReactNode;
  readonly copyFailedLabel?: React.ReactNode;
  readonly onCopy?: (text: string) => void;
  readonly onCopyError?: (error: unknown) => void;
}

export function CodeBlock({
  copyText,
  copyLabel,
  copiedLabel,
  copyFailedLabel,
  onCopy,
  onCopyError,
  children,
  className,
  ...rest
}: CodeBlockProps) {
  const { messages } = useUi();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const text = copyText ?? (typeof children === 'string' ? children : '');

  const reset = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 1_500);
  };

  const copyValue = async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('clipboard-unavailable');
      }
      await navigator.clipboard.writeText(text);
      setState('copied');
      onCopy?.(text);
    } catch (error) {
      setState('failed');
      onCopyError?.(error);
    }
    reset();
  };

  const label =
    state === 'copied'
      ? copiedLabel ?? messages.copied
      : state === 'failed'
        ? copyFailedLabel ?? messages.copyFailed
        : copyLabel ?? messages.copy;

  return (
    <div className="dp2-code-block-wrap">
      <pre className={join('dp2-code-block', className)} {...rest}>
        <code>{children}</code>
      </pre>
      <Button
        size="sm"
        variant="subtle"
        className="dp2-code-block-copy"
        data-copy-state={state}
        onClick={() => void copyValue()}
        aria-live="polite"
      >
        {label}
      </Button>
    </div>
  );
}

export interface KeyValueRowProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly label: React.ReactNode;
  readonly value: React.ReactNode;
}

export function KeyValueRow({ label, value, className, ...rest }: KeyValueRowProps) {
  return (
    <div {...rest} className={join('dp2-key-value', className)}>
      <span className="dp2-key-value-label">{label}</span>
      <span className="dp2-key-value-value" title={typeof value === 'string' ? value : undefined}>
        {value}
      </span>
    </div>
  );
}
