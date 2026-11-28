import React from 'react';
import type { ButtonVariant, NoticeKind, Tone } from '../types.js';

function joinClass(...parts: Array<string | undefined | false>): string {
  return parts.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly confirming?: boolean;
}

export function Button({
  variant = 'default',
  confirming,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={joinClass('dpui-btn', className)}
      data-variant={variant === 'default' ? undefined : variant}
      data-confirm={confirming ? 'true' : undefined}
      {...rest}
    />
  );
}

export interface ConfirmButtonProps {
  readonly label: React.ReactNode;
  readonly confirmLabel: React.ReactNode;
  readonly onConfirm: () => void;
  readonly disabled?: boolean;
  readonly resetMs?: number;
  readonly variant?: ButtonVariant;
  readonly className?: string;
}

export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  resetMs = 3_000,
  variant = 'danger',
  className,
}: ConfirmButtonProps) {
  const [confirming, setConfirming] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (disabled && confirming) {
      setConfirming(false);
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    }
  }, [disabled, confirming]);

  const handleClick = () => {
    if (disabled) return;
    if (confirming) {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
      setConfirming(false);
      onConfirm();
      return;
    }
    setConfirming(true);
    if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setConfirming(false);
    }, resetMs);
  };

  return (
    <Button
      variant={variant}
      confirming={confirming}
      disabled={disabled}
      className={className}
      onClick={handleClick}
    >
      {confirming ? confirmLabel : label}
    </Button>
  );
}

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  readonly active?: boolean;
  readonly as?: 'div' | 'section' | 'article';
}

export function Card({ active, as = 'section', className, children, ...rest }: CardProps) {
  return React.createElement(
    as,
    {
      ...rest,
      className: joinClass('dpui-card', className),
      'data-active': active ? 'true' : undefined,
    },
    children,
  );
}

export interface SectionProps {
  readonly title?: React.ReactNode;
  readonly actions?: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function Section({ title, actions, description, className, children }: SectionProps) {
  return (
    <section className={joinClass('dpui-section', className)}>
      {title || actions ? (
        <div className="dpui-section-head">
          {title ? <h3 className="dpui-section-title">{title}</h3> : <span />}
          {actions ? <div className="dpui-row">{actions}</div> : null}
        </div>
      ) : null}
      {description ? <p className="dpui-muted">{description}</p> : null}
      {children}
    </section>
  );
}

export interface TagProps {
  readonly tone?: Tone;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function Tag({ tone = 'default', className, children }: TagProps) {
  return (
    <span
      className={joinClass('dpui-tag', className)}
      data-tone={tone === 'default' ? undefined : tone}
    >
      {children}
    </span>
  );
}

export function StatusDot({ tone = 'idle', className }: { readonly tone?: Tone; readonly className?: string }) {
  return (
    <span
      aria-hidden={true}
      className={joinClass('dpui-dot', className)}
      data-tone={tone === 'idle' ? undefined : tone}
    />
  );
}

export interface NoticeProps {
  readonly kind?: NoticeKind;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function Notice({ kind = 'info', className, children }: NoticeProps) {
  return (
    <div
      className={joinClass('dpui-notice', className)}
      data-kind={kind === 'info' ? undefined : kind}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  );
}

export interface SwitchRowProps {
  readonly label: React.ReactNode;
  readonly ariaLabel?: string;
  readonly description?: React.ReactNode;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly className?: string;
}

export function SwitchRow({
  label,
  ariaLabel,
  description,
  checked,
  disabled,
  onChange,
  className,
}: SwitchRowProps) {
  const computedAria = ariaLabel ?? (typeof label === 'string' ? label : undefined);
  return (
    <div className={joinClass('dpui-switch-row', className)}>
      <div className="dpui-field">
        <span className="dpui-field-label">{label}</span>
        {description ? <span className="dpui-field-desc">{description}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        className="dpui-switch"
        aria-label={computedAria}
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
      >
        <span className="dpui-switch-thumb" />
      </button>
    </div>
  );
}

export interface FieldProps {
  readonly label: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly error?: React.ReactNode;
  readonly className?: string;
  readonly children: React.ReactNode;
}

export function Field({ label, description, error, className, children }: FieldProps) {
  return (
    <label className={joinClass('dpui-field', className)}>
      <span className="dpui-field-label">{label}</span>
      {children}
      {error ? (
        <span className="dpui-field-desc" data-error="true">
          {error}
        </span>
      ) : description ? (
        <span className="dpui-field-desc">{description}</span>
      ) : null}
    </label>
  );
}

export function TextInput({
  className,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={joinClass('dpui-input', className)} {...rest} />;
}

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly active?: boolean;
}

export function Chip({ active = false, className, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      className={joinClass('dpui-chip', className)}
      aria-pressed={active}
      {...rest}
    />
  );
}

export interface KeyValueRowProps {
  readonly label: React.ReactNode;
  readonly value: React.ReactNode;
  readonly className?: string;
}

export function KeyValueRow({ label, value, className }: KeyValueRowProps) {
  return (
    <div className={joinClass('dpui-kv', className)}>
      <span className="dpui-kv-label">{label}</span>
      <span className="dpui-kv-value">{value}</span>
    </div>
  );
}

export interface DirtyBarProps {
  readonly dirty: boolean;
  readonly saving?: boolean;
  readonly canSave?: boolean;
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
  hint,
  saveLabel,
  savingLabel,
  discardLabel,
  resetLabel,
  onSave,
  onDiscard,
  onReset,
}: DirtyBarProps) {
  if (!dirty && !onReset) return null;
  return (
    <div className="dpui-dirty-bar">
      <div className="dpui-row">
        {hint ? <span className="dpui-muted">{hint}</span> : null}
        {onReset && resetLabel ? (
          <Button disabled={saving} onClick={onReset}>
            {resetLabel}
          </Button>
        ) : null}
      </div>
      <div className="dpui-row">
        {dirty && onDiscard && discardLabel ? (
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

export function CodeBlock({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: React.ReactNode;
}) {
  return <code className={joinClass('dpui-code', className)}>{children}</code>;
}
