import type React from 'react';

export type Tone = 'default' | 'brand' | 'ok' | 'warn' | 'error' | 'idle';

export type NoticeKind = 'info' | 'ok' | 'warn' | 'error' | 'busy';

export type ButtonVariant = 'default' | 'primary' | 'danger';

export type ButtonSize = 'sm' | 'md';

export interface TabItem<T extends string = string> {
  readonly id: T;
  readonly label: React.ReactNode;
  readonly badge?: React.ReactNode;
  readonly disabled?: boolean;
  readonly content: React.ReactNode;
  /** Keep panel mounted when hidden so child effects/state survive tab switches. */
  readonly keepMounted?: boolean;
}

export interface SegmentOption<T extends string = string> {
  readonly value: T;
  readonly label: React.ReactNode;
  readonly disabled?: boolean;
}

export interface ModelBadge {
  readonly label: string;
  readonly tone?: Tone;
}

export interface ModelListItem {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  /** Optional group label; when any item defines a group, items render grouped. */
  readonly group?: string;
  readonly enabled: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly badges?: readonly ModelBadge[];
  readonly meta?: readonly string[];
}

export interface QuotaMiniBar {
  readonly pct?: number;
  readonly disabled?: boolean;
  readonly label: string;
  readonly tone?: Tone;
}

export interface SlotsServiceLike {
  inject(name: string, factory: () => () => void): () => void;
  register(meta: Record<string, unknown>, component: unknown): () => void;
}

export interface EffectContextLike {
  effect(fn: () => (() => void) | void, label?: string): unknown;
}
