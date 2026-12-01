import React from 'react';
import type { ButtonSize, ButtonVariant, NoticeKind, Tone } from '../types.js';

function joinClass(...parts: Array<string | undefined | false>): string {
  return parts.filter(Boolean).join(' ');
}

function hasRenderable(value: React.ReactNode): boolean {
  return value !== undefined && value !== null && value !== '' && value !== false;
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly confirming?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', size = 'md', confirming, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={joinClass('dpui-btn', className)}
      data-variant={variant === 'default' ? undefined : variant}
      data-size={size === 'md' ? undefined : size}
      data-confirm={confirming ? 'true' : undefined}
      {...rest}
    />
  );
});

export interface ConfirmButtonProps
  extends Omit<ButtonProps, 'onClick' | 'children' | 'confirming'> {
  readonly label: React.ReactNode;
  readonly confirmLabel: React.ReactNode;
  readonly onConfirm: () => void;
  readonly resetMs?: number;
}

export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  resetMs = 3_000,
  variant = 'danger',
  onKeyDown,
  ...rest
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clearTimer = React.useCallback(() => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  React.useEffect(() => clearTimer, [clearTimer]);

  React.useEffect(() => {
    if (disabled && confirming) {
      setConfirming(false);
      clearTimer();
    }
  }, [disabled, confirming, clearTimer]);

  const handleClick = () => {
    if (disabled) return;
    if (confirming) {
      clearTimer();
      setConfirming(false);
      onConfirm();
      return;
    }
    setConfirming(true);
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      setConfirming(false);
    }, resetMs);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (confirming && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      clearTimer();
      setConfirming(false);
    }
    onKeyDown?.(event);
  };

  return (
    <Button
      variant={variant}
      confirming={confirming}
      disabled={disabled}
      aria-live="polite"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {confirming ? confirmLabel : label}
    </Button>
  );
}

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  readonly active?: boolean;
  readonly as?: 'div' | 'section' | 'article';
}

export const Card = React.forwardRef<HTMLElement, CardProps>(function Card(
  { active, as = 'section', className, children, ...rest },
  ref,
) {
  return React.createElement(
    as,
    {
      ...rest,
      ref,
      className: joinClass('dpui-card', className),
      'data-active': active ? 'true' : undefined,
    },
    children,
  );
});

export interface SectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  readonly title?: React.ReactNode;
  readonly actions?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly children: React.ReactNode;
}

export function Section({
  title,
  actions,
  description,
  className,
  children,
  ...rest
}: SectionProps) {
  const showTitle = hasRenderable(title);
  const showActions = hasRenderable(actions);
  return (
    <section className={joinClass('dpui-section', className)} {...rest}>
      {showTitle || showActions ? (
        <div className="dpui-section-head">
          {showTitle ? <h3 className="dpui-section-title">{title}</h3> : <span />}
          {showActions ? <div className="dpui-row">{actions}</div> : null}
        </div>
      ) : null}
      {hasRenderable(description) ? <p className="dpui-muted">{description}</p> : null}
      {children}
    </section>
  );
}

export interface RowProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly between?: boolean;
}

export function Row({ between = false, className, ...rest }: RowProps) {
  return (
    <div
      className={joinClass(between ? 'dpui-row-between' : 'dpui-row', className)}
      {...rest}
    />
  );
}

export type GridProps = React.HTMLAttributes<HTMLDivElement>;

export function Grid({ className, ...rest }: GridProps) {
  return <div className={joinClass('dpui-grid-2', className)} {...rest} />;
}

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: Tone;
  readonly children: React.ReactNode;
}

export function Tag({ tone = 'default', className, children, ...rest }: TagProps) {
  return (
    <span
      className={joinClass('dpui-tag', className)}
      data-tone={tone === 'default' ? undefined : tone}
      {...rest}
    >
      {children}
    </span>
  );
}

export interface StatusDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: Tone;
}

export function StatusDot({ tone = 'idle', className, ...rest }: StatusDotProps) {
  return (
    <span
      aria-hidden={true}
      className={joinClass('dpui-dot', className)}
      data-tone={tone === 'idle' ? undefined : tone}
      {...rest}
    />
  );
}

export interface NoticeProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly kind?: NoticeKind;
  readonly children: React.ReactNode;
}

export function Notice({ kind = 'info', className, children, role, ...rest }: NoticeProps) {
  return (
    <div
      className={joinClass('dpui-notice', className)}
      data-kind={kind === 'info' ? undefined : kind}
      role={role ?? (kind === 'error' ? 'alert' : 'status')}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface SwitchProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'type' | 'role'> {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, disabled, onChange, className, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      className={joinClass('dpui-switch', className)}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      {...rest}
    >
      <span className="dpui-switch-thumb" />
    </button>
  );
});

export interface SwitchRowProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  readonly label: React.ReactNode;
  readonly ariaLabel?: string;
  readonly description?: React.ReactNode;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
}

export function SwitchRow({
  label,
  ariaLabel,
  description,
  checked,
  disabled,
  onChange,
  className,
  ...rest
}: SwitchRowProps) {
  const baseId = React.useId();
  const switchId = `${baseId}-switch`;
  const labelId = `${baseId}-label`;
  const descId = `${baseId}-desc`;
  const showDesc = hasRenderable(description);
  const explicitAria = ariaLabel ?? (typeof label === 'string' ? label : undefined);

  return (
    <div
      className={joinClass('dpui-switch-row', className)}
      data-disabled={disabled ? 'true' : undefined}
      {...rest}
    >
      <div className="dpui-field">
        <label htmlFor={switchId} id={labelId} className="dpui-field-label">
          {label}
        </label>
        {showDesc ? (
          <span id={descId} className="dpui-field-desc">
            {description}
          </span>
        ) : null}
      </div>
      <Switch
        id={switchId}
        checked={checked}
        disabled={disabled}
        aria-label={explicitAria}
        aria-labelledby={explicitAria ? undefined : labelId}
        aria-describedby={showDesc ? descId : undefined}
        onChange={onChange}
      />
    </div>
  );
}

export interface FieldProps extends React.HTMLAttributes<HTMLElement> {
  readonly label: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly error?: React.ReactNode;
  /** Associate label with a specific control id; renders a `<div>` wrapper so multiple controls stay valid HTML. */
  readonly htmlFor?: string;
  /** Override wrapper element (`label` by default when `htmlFor` is omitted). */
  readonly as?: 'label' | 'div';
  readonly children: React.ReactNode;
}

export function Field({
  label,
  description,
  error,
  htmlFor,
  as,
  className,
  children,
  ...rest
}: FieldProps) {
  const useDiv = as === 'div' || htmlFor !== undefined;
  const showError = hasRenderable(error);
  const showDesc = hasRenderable(description);
  const body = (
    <>
      {useDiv && htmlFor !== undefined ? (
        <label htmlFor={htmlFor} className="dpui-field-label">
          {label}
        </label>
      ) : (
        <span className="dpui-field-label">{label}</span>
      )}
      {children}
      {showError ? (
        <span className="dpui-field-desc" data-error="true" role="alert">
          {error}
        </span>
      ) : showDesc ? (
        <span className="dpui-field-desc">{description}</span>
      ) : null}
    </>
  );

  if (useDiv) {
    return (
      <div className={joinClass('dpui-field', className)} {...rest}>
        {body}
      </div>
    );
  }
  return (
    <label className={joinClass('dpui-field', className)} {...rest}>
      {body}
    </label>
  );
}

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function TextInput({ className, ...rest }, ref) {
  return <input ref={ref} className={joinClass('dpui-input', className)} {...rest} />;
});

export interface SecretInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  readonly defaultRevealed?: boolean;
  readonly showLabel?: React.ReactNode;
  readonly hideLabel?: React.ReactNode;
  readonly toggleAriaLabel?: string;
  readonly wrapperClassName?: string;
}

export const SecretInput = React.forwardRef<HTMLInputElement, SecretInputProps>(
  function SecretInput(
    {
      defaultRevealed = false,
      showLabel = 'Show',
      hideLabel = 'Hide',
      toggleAriaLabel,
      wrapperClassName,
      disabled,
      ...rest
    },
    ref,
  ) {
    const [revealed, setRevealed] = React.useState(defaultRevealed);
    return (
      <div className={joinClass('dpui-secret-wrap', wrapperClassName)}>
        <TextInput
          ref={ref}
          type={revealed ? 'text' : 'password'}
          disabled={disabled}
          {...rest}
        />
        <Button
          size="sm"
          disabled={disabled}
          aria-pressed={revealed}
          aria-label={toggleAriaLabel}
          onClick={() => setRevealed((prev) => !prev)}
        >
          {revealed ? hideLabel : showLabel}
        </Button>
      </div>
    );
  },
);

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={joinClass('dpui-textarea', className)} {...rest} />;
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, ...rest }, ref) {
  return <select ref={ref} className={joinClass('dpui-select', className)} {...rest} />;
});

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly active?: boolean;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { active = false, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={joinClass('dpui-chip', className)}
      aria-pressed={active}
      {...rest}
    />
  );
});

export interface KeyValueRowProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly label: React.ReactNode;
  readonly value: React.ReactNode;
}

export function KeyValueRow({ label, value, className, ...rest }: KeyValueRowProps) {
  return (
    <div className={joinClass('dpui-kv', className)} {...rest}>
      <span className="dpui-kv-label">{label}</span>
      <span className="dpui-kv-value">{value}</span>
    </div>
  );
}

export interface DirtyBarProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly dirty: boolean;
  readonly saving?: boolean;
  readonly canSave?: boolean;
  readonly sticky?: boolean;
  readonly hint?: React.ReactNode;
  readonly saveLabel: React.ReactNode;
  readonly savingLabel?: React.ReactNode;
  readonly discardLabel?: React.ReactNode;
  readonly resetLabel?: React.ReactNode;
  readonly onSave: () => void;
  readonly onDiscard?: () => void;
  readonly onReset?: () => void;
}

export function DirtyBar({
  dirty,
  saving = false,
  canSave = true,
  sticky = false,
  hint,
  saveLabel,
  savingLabel,
  discardLabel,
  resetLabel,
  onSave,
  onDiscard,
  onReset,
  className,
  ...rest
}: DirtyBarProps) {
  const hasReset = Boolean(onReset && hasRenderable(resetLabel));
  if (!dirty && !hasReset) return null;
  return (
    <div
      className={joinClass('dpui-dirty-bar', className)}
      data-sticky={sticky ? 'true' : undefined}
      {...rest}
    >
      <div className="dpui-row">
        {hasRenderable(hint) ? <span className="dpui-muted">{hint}</span> : null}
        {hasReset ? (
          <Button disabled={saving} onClick={onReset}>
            {resetLabel}
          </Button>
        ) : null}
      </div>
      <div className="dpui-row">
        {dirty && onDiscard && hasRenderable(discardLabel) ? (
          <Button disabled={saving} onClick={onDiscard}>
            {discardLabel}
          </Button>
        ) : null}
        <Button
          variant="primary"
          disabled={saving || !dirty || !canSave}
          onClick={onSave}
        >
          {saving ? (savingLabel ?? saveLabel) : saveLabel}
        </Button>
      </div>
    </div>
  );
}

export interface CodeBlockProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onCopy'> {
  readonly copyable?: boolean;
  readonly copyText?: string;
  readonly copyLabel?: React.ReactNode;
  readonly copiedLabel?: React.ReactNode;
  readonly copyResetMs?: number;
  readonly onCopy?: (text: string) => void;
  readonly children: React.ReactNode;
}

export function CodeBlock({
  copyable = false,
  copyText,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
  copyResetMs = 1_800,
  onCopy,
  className,
  children,
  ...rest
}: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    };
  }, []);

  if (!copyable) {
    return (
      <code className={joinClass('dpui-code', className)} {...rest}>
        {children}
      </code>
    );
  }

  const resolvedText =
    copyText ?? (typeof children === 'string' || typeof children === 'number' ? String(children) : '');

  const handleCopy = () => {
    const finish = () => {
      setCopied(true);
      onCopy?.(resolvedText);
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = undefined;
        setCopied(false);
      }, copyResetMs);
    };
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (clipboard && typeof clipboard.writeText === 'function') {
      void clipboard.writeText(resolvedText).then(finish, () => undefined);
    } else {
      finish();
    }
  };

  return (
    <div className="dpui-code-wrap">
      <code className={joinClass('dpui-code', className)} {...rest}>
        {children}
      </code>
      <Button size="sm" aria-live="polite" onClick={handleCopy}>
        {copied ? copiedLabel : copyLabel}
      </Button>
    </div>
  );
}
