import type React from 'react';
import { setCreatePortal, setPortalRequire, type CreatePortalFn, type OptionalRequire } from './portal.js';
import { mountProviderUiStyles } from './styles.js';
import type { EffectContextLike, SlotsServiceLike } from './types.js';

export const SETTINGS_SECTION_SLOT = 'settings.section';
export const COMPOSER_QUOTA_SLOT = 'conversation.input.right';

export interface ProviderSettingsRegistration {
  readonly id: string;
  readonly order?: number;
  readonly label: string | (() => string);
  readonly locale?: string;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
}

export interface ComposerQuotaRegistration {
  readonly id: string;
  readonly order?: number;
  readonly locale?: string;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
  /** Optional host `require` function used to load `react-dom` for body-portaled popovers. */
  readonly portalRequire?: OptionalRequire;
  /** Optional direct `createPortal` implementation for ESM-only bundles. */
  readonly createPortal?: CreatePortalFn;
}

/**
 * Register a provider settings panel into DSH's canonical `settings.section` slot
 * and ensure the shared stylesheet is mounted for the lifetime of `ctx`.
 */
export function registerProviderSettings<P = any>(
  ctx: EffectContextLike & { readonly slots: SlotsServiceLike },
  options: ProviderSettingsRegistration,
  component: React.ComponentType<P>,
): void {
  ctx.effect(() => mountProviderUiStyles(), `${options.id}: provider-ui styles`);
  ctx.effect(
    () =>
      ctx.slots.inject(SETTINGS_SECTION_SLOT, () =>
        ctx.slots.register(
          {
            name: SETTINGS_SECTION_SLOT,
            id: options.id,
            ...(options.order !== undefined ? { order: options.order } : {}),
            label: options.label,
            ...(options.locale !== undefined ? { locale: options.locale } : {}),
            ...(options.inject !== undefined ? { inject: options.inject } : {}),
          },
          component,
        ),
      ),
    `${options.id}: settings section`,
  );
}

/**
 * Register a provider quota pill into DSH's canonical `conversation.input.right` slot.
 */
export function registerComposerQuotaSlot<P = any>(
  ctx: EffectContextLike & { readonly slots: SlotsServiceLike },
  options: ComposerQuotaRegistration,
  component: React.ComponentType<P>,
): void {
  if (options.createPortal) {
    setCreatePortal(options.createPortal);
  } else if (options.portalRequire) {
    setPortalRequire(options.portalRequire);
  }
  ctx.effect(() => mountProviderUiStyles(), `${options.id}: provider-ui styles`);
  ctx.effect(
    () =>
      ctx.slots.inject(COMPOSER_QUOTA_SLOT, () =>
        ctx.slots.register(
          {
            name: COMPOSER_QUOTA_SLOT,
            id: options.id,
            ...(options.order !== undefined ? { order: options.order } : {}),
            ...(options.locale !== undefined ? { locale: options.locale } : {}),
            ...(options.inject !== undefined ? { inject: options.inject } : {}),
          },
          component,
        ),
      ),
    `${options.id}: composer quota pill`,
  );
}
