import { cloneElement, isValidElement } from 'react';
import type React from 'react';

export const join = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

export function toAriaLabel(label: React.ReactNode, fallback: string): string {
  return typeof label === 'string' && label.length > 0 ? label : fallback;
}

interface ControlSemantics {
  id?: string; labelledBy?: string; describedBy?: string;
  invalid?: boolean; required?: boolean; disabled?: boolean;
}

type ControlProps = {
  id?: string; required?: boolean; disabled?: boolean;
  'aria-label'?: string; 'aria-labelledby'?: string;
  'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false';
};

/** Connect a single control without replacing caller-supplied accessible names. */
export function connectControl(control: React.ReactNode, semantics: ControlSemantics): React.ReactNode {
  if (!isValidElement<ControlProps>(control)) return control;
  const props = control.props;
  return cloneElement(control, {
    id: props.id ?? semantics.id,
    'aria-labelledby': props['aria-label'] || props['aria-labelledby']
      ? props['aria-labelledby'] : semantics.labelledBy,
    'aria-describedby': join(props['aria-describedby'], semantics.describedBy) || undefined,
    'aria-invalid': semantics.invalid ? true : props['aria-invalid'],
    required: props.required || semantics.required,
    disabled: props.disabled || semantics.disabled,
  });
}
