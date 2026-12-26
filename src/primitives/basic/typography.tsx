import type React from 'react';
import { join } from './utils.js';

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
