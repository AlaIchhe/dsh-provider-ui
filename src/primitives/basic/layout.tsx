import type React from 'react';
import { join } from './utils.js';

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
