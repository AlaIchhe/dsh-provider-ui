import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import { join } from './utils.js';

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

  if (disabled && armed) {
    setArmed(false);
  }

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => clear, [clear]);
  useEffect(() => {
    if (disabled) clear();
  }, [clear, disabled]);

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
