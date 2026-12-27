import { isValidElement, useId, useState } from 'react';
import type React from 'react';
import { useUi } from '../../context/index.js';
import { connectControl, join, toAriaLabel } from './utils.js';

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
  /** Defaults to generated-id association, safe for composite controls. */
  readonly as?: 'label' | 'div';
}

export function Field({ label, description, error, htmlFor, required, as = 'div', children, className, ...rest }: FieldProps) {
  const baseId = useId();
  const childId = isValidElement<{ id?: string }>(children) ? children.props.id : undefined;
  const controlId = childId ?? htmlFor ?? `${baseId}-control`;
  const labelId = `${baseId}-label`, detailId = `${baseId}-description`, errorId = `${baseId}-error`;
  const Component = as, Label = as === 'div' ? 'label' : 'span';
  const content = connectControl(children, {
    id: controlId, labelledBy: label !== undefined ? labelId : undefined,
    describedBy: join(description !== undefined && detailId, error !== undefined && errorId),
    invalid: error !== undefined, required,
  });
  return (
    <Component {...rest} className={join('dp2-field', className)} data-invalid={error !== undefined ? 'true' : undefined}>
      {label !== undefined ? (
        <Label id={labelId} className="dp2-field-label" htmlFor={as === 'div' ? controlId : undefined}>
          {label}{required ? <span className="dp2-field-required" aria-hidden="true">*</span> : null}
        </Label>
      ) : null}
      {description !== undefined ? <div id={detailId} className="dp2-field-description">{description}</div> : null}
      <div className="dp2-field-control" data-field-id={controlId}>{content}</div>
      {error !== undefined ? <div id={errorId} className="dp2-field-error" role="alert">{error}</div> : null}
    </Component>
  );
}
