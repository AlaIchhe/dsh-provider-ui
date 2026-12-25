import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import type { Tone } from '../../core/types.js';

const join = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

function toAriaLabel(label: React.ReactNode, fallback: string): string {
  return typeof label === 'string' && label.length > 0 ? label : fallback;
}

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'subtle' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ComponentPropsWithRef<'button'> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly loading?: boolean;
  readonly iconOnly?: boolean;
}

export function Button({
  variant = 'default',
  size = 'md',
  loading = false,
  iconOnly = false,
  disabled,
  className,
  type = 'button',
  children,
  ref,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={join('dp2-button', className)}
      data-variant={variant}
      data-size={size}
      data-icon-only={iconOnly ? 'true' : undefined}
      data-loading={loading ? 'true' : undefined}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="dp2-button-spinner" aria-hidden="true" /> : null}
      <span className={loading ? 'dp2-button-content dp2-button-content-loading' : 'dp2-button-content'}>
        {children}
      </span>
    </button>
  );
}

export interface ConfirmButtonProps
  extends Omit<ButtonProps, 'children' | 'onClick' | 'loading'> {
  readonly label?: React.ReactNode;
  readonly confirmLabel?: React.ReactNode;
  readonly onConfirm: () => void;
  readonly resetMs?: number;
}

export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  resetMs = 3_000,
  onKeyDown,
  variant = 'danger',
  ...rest
}: ConfirmButtonProps) {
  const { messages } = useUi();
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => clear, [clear]);
  useEffect(() => {
    if (disabled && armed) {
      clear();
      setArmed(false);
    }
  }, [armed, clear, disabled]);

  const click = () => {
    if (disabled) return;
    if (armed) {
      clear();
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    clear();
    timer.current = setTimeout(() => {
      timer.current = null;
      setArmed(false);
    }, resetMs);
  };

  const keyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (armed && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      clear();
      setArmed(false);
    }
    onKeyDown?.(event);
  };

  return (
    <Button
      {...rest}
      variant={variant}
      disabled={disabled}
      onClick={click}
      onKeyDown={keyDown}
      aria-live="polite"
      data-confirming={armed ? 'true' : undefined}
    >
      {armed ? confirmLabel ?? messages.confirm : label}
    </Button>
  );
}

export interface SwitchProps
  extends Omit<React.ComponentPropsWithRef<'button'>, 'onChange' | 'type' | 'role' | 'children'> {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

export function Switch({ checked, onChange, disabled, className, ref, ...rest }: SwitchProps) {
  const [moved, setMoved] = useState(false);
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      role="switch"
      className={join('dp2-switch', className)}
      aria-checked={checked}
      disabled={disabled}
      data-checked={checked ? 'true' : 'false'}
      data-moved={moved ? 'true' : undefined}
      onClick={() => {
        if (disabled) return;
        setMoved(true);
        onChange(!checked);
      }}
    >
      <span className="dp2-switch-thumb" aria-hidden="true" />
    </button>
  );
}

export interface TextInputProps extends React.ComponentPropsWithRef<'input'> {}

export function TextInput({ className, ref, ...rest }: TextInputProps) {
  return <input {...rest} ref={ref} className={join('dp2-input', className)} />;
}

export interface SecretInputProps extends Omit<TextInputProps, 'type'> {
  readonly showLabel?: React.ReactNode;
  readonly hideLabel?: React.ReactNode;
  /** Re-mask the input automatically when focus leaves both the field and toggle button. */
  readonly hideOnBlur?: boolean;
  /** Optional class applied directly to the inner `<input>` element (`className` targets the outer control box). */
  readonly inputClassName?: string;
  /** Optional style applied directly to the inner `<input>` element (`style` targets the outer control box). */
  readonly inputStyle?: React.CSSProperties;
}

export function SecretInput({
  showLabel,
  hideLabel,
  hideOnBlur = false,
  autoComplete = 'off',
  spellCheck = false,
  className,
  style,
  inputClassName,
  inputStyle,
  disabled,
  ref,
  ...rest
}: SecretInputProps) {
  const { messages } = useUi();
  const [visible, setVisible] = useState(false);
  const currentContent = visible ? hideLabel ?? messages.hideSecret : showLabel ?? messages.showSecret;
  const currentAria = visible
    ? toAriaLabel(hideLabel, messages.hideSecret)
    : toAriaLabel(showLabel, messages.showSecret);

  return (
    <span
      className={join('dp2-secret-input', className)}
      style={style}
      data-disabled={disabled ? 'true' : undefined}
      onBlur={(event) => {
        if (hideOnBlur && visible && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setVisible(false);
        }
      }}
    >
      <input
        {...rest}
        ref={ref}
        disabled={disabled}
        autoComplete={autoComplete}
        spellCheck={spellCheck}
        type={visible ? 'text' : 'password'}
        className={join('dp2-secret-input-field', inputClassName)}
        style={inputStyle}
      />
      <button
        type="button"
        className="dp2-secret-input-toggle"
        disabled={disabled}
        aria-label={currentAria}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        <span aria-hidden="true">{currentContent}</span>
      </button>
    </span>
  );
}

export interface TextareaProps extends React.ComponentPropsWithRef<'textarea'> {}

export function Textarea({ className, ref, ...rest }: TextareaProps) {
  return <textarea {...rest} ref={ref} className={join('dp2-textarea', className)} />;
}

export interface SelectProps extends React.ComponentPropsWithRef<'select'> {}

export function Select({ className, ref, ...rest }: SelectProps) {
  return <select {...rest} ref={ref} className={join('dp2-select', className)} />;
}

export interface FieldProps extends React.HTMLAttributes<HTMLElement> {
  readonly label?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly error?: React.ReactNode;
  readonly htmlFor?: string;
  readonly required?: boolean;
  /**
   * Wrapper element. Defaults to `<label>` when `htmlFor` is omitted so the
   * label is natively associated with its control; pass `'div'` for multiple
   * controls or custom layouts.
   */
  readonly as?: 'label' | 'div';
}

export function Field({
  label,
  description,
  error,
  htmlFor,
  required,
  as,
  children,
  className,
  ...rest
}: FieldProps) {
  const useDiv = as === 'div' || htmlFor !== undefined;
  const labelContent =
    label !== undefined ? (
      <>
        {label}
        {required ? <span className="dp2-field-required" aria-hidden="true">*</span> : null}
      </>
    ) : null;

  if (useDiv) {
    return (
      <div {...rest} className={join('dp2-field', className)} data-invalid={error !== undefined ? 'true' : undefined}>
        {labelContent !== null ? (
          htmlFor !== undefined ? (
            <label className="dp2-field-label" htmlFor={htmlFor}>{labelContent}</label>
          ) : (
            <span className="dp2-field-label">{labelContent}</span>
          )
        ) : null}
        {description !== undefined ? <div className="dp2-field-description">{description}</div> : null}
        <div className="dp2-field-control" data-field-id={htmlFor}>{children}</div>
        {error !== undefined ? <div className="dp2-field-error" role="alert">{error}</div> : null}
      </div>
    );
  }

  return (
    <label {...rest} className={join('dp2-field', className)} data-invalid={error !== undefined ? 'true' : undefined}>
      {labelContent !== null ? (
        <span className="dp2-field-label">{labelContent}</span>
      ) : null}
      {description !== undefined ? <span className="dp2-field-description">{description}</span> : null}
      {children}
      {error !== undefined ? <span className="dp2-field-error" role="alert">{error}</span> : null}
    </label>
  );
}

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

export type TextTone = 'default' | 'muted' | 'subtle' | 'caption' | 'brand' | 'ok' | 'warn' | 'error';
export type TextSize = 'xs' | 'sm' | 'md' | 'lg';
export type TextWeight = 'normal' | 'medium' | 'semibold';
export type TextElement = 'span' | 'p' | 'div' | 'strong' | 'code' | 'label';

export interface TextProps extends React.HTMLAttributes<HTMLElement> {
  readonly as?: TextElement;
  readonly size?: TextSize;
  readonly tone?: TextTone;
  readonly weight?: TextWeight;
  readonly mono?: boolean;
  readonly truncate?: boolean;
  readonly wrap?: 'normal' | 'anywhere';
  readonly htmlFor?: string;
}

export function Text({
  as = 'span',
  size = 'sm',
  tone = 'default',
  weight,
  mono = false,
  truncate = false,
  wrap,
  htmlFor,
  className,
  ...rest
}: TextProps) {
  const Component = as as React.ElementType;
  return (
    <Component
      {...rest}
      htmlFor={as === 'label' ? htmlFor : undefined}
      className={join('dp2-text', className)}
      data-size={size}
      data-tone={tone !== 'default' ? tone : undefined}
      data-weight={weight}
      data-mono={mono ? 'true' : undefined}
      data-truncate={truncate ? 'true' : undefined}
      data-wrap={wrap}
    />
  );
}

export type EmptyStateSurface = 'card' | 'plain';
export type EmptyStateAlign = 'center' | 'start';

export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  readonly icon?: React.ReactNode;
  readonly title: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly action?: React.ReactNode;
  /** Visual container style. Defaults to `'card'`. */
  readonly surface?: EmptyStateSurface;
  /** Content alignment. Defaults to `'center'`. */
  readonly align?: EmptyStateAlign;
  readonly compact?: boolean;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  surface = 'card',
  align = 'center',
  compact = false,
  className,
  ...rest
}: EmptyStateProps) {
  return (
    <div
      {...rest}
      className={join('dp2-empty-state', className)}
      data-surface={surface}
      data-align={align}
      data-compact={compact ? 'true' : undefined}
    >
      {icon !== undefined ? (
        <span className="dp2-empty-state-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <div className="dp2-empty-state-title">{title}</div>
      {description !== undefined ? <p className="dp2-empty-state-desc">{description}</p> : null}
      {action !== undefined ? <div className="dp2-empty-state-action">{action}</div> : null}
    </div>
  );
}

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly gap?: string;
}

export function Stack({ gap, className, style, ...rest }: StackProps) {
  return (
    <div
      {...rest}
      className={join('dp2-stack', className)}
      style={{ ...style, ...(gap ? ({ '--dp2-stack-gap': gap } as React.CSSProperties) : undefined) }}
    />
  );
}

export type RowAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';

export interface RowProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly gap?: string;
  readonly between?: boolean;
  readonly wrap?: boolean;
  readonly align?: RowAlign;
}

export function Row({
  gap,
  between = false,
  wrap = true,
  align,
  className,
  style,
  ...rest
}: RowProps) {
  return (
    <div
      {...rest}
      className={join('dp2-row', between && 'dp2-row-between', !wrap && 'dp2-row-nowrap', className)}
      data-align={align && align !== 'center' ? align : undefined}
      style={{ ...style, ...(gap ? ({ '--dp2-row-gap': gap } as React.CSSProperties) : undefined) }}
    />
  );
}

export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly gap?: string;
  readonly minColumn?: string;
}

export function Grid({ gap, minColumn, className, style, ...rest }: GridProps) {
  return (
    <div
      {...rest}
      className={join('dp2-grid', className)}
      style={{
        ...style,
        ...(gap ? ({ '--dp2-grid-gap': gap } as React.CSSProperties) : undefined),
        ...(minColumn ? ({ '--dp2-grid-min': minColumn } as React.CSSProperties) : undefined),
      }}
    />
  );
}

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  readonly as?: 'div' | 'section' | 'article';
  readonly active?: boolean;
}

export function Card({ as = 'section', active = false, className, ...rest }: CardProps) {
  const Component = as;
  return <Component {...rest} className={join('dp2-card', className)} data-active={active ? 'true' : undefined} />;
}
