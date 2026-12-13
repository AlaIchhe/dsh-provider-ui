import type React from 'react';
import { mountProviderUiStyles } from './styles.js';
import type {
  EffectContextLike,
  SettingsSectionIconProps,
  SlotsServiceLike,
} from './types.js';

export const SETTINGS_SECTION_SLOT = 'settings.section';
export const SETTINGS_SECTION_ICON_SLOT = 'settings.section.icon';
export const COMPOSER_QUOTA_SLOT = 'conversation.input.right';

export interface ProviderSettingsRegistration {
  readonly id: string;
  readonly order?: number;
  readonly label: string | (() => string);
  readonly locale?: string;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
  /** Optional navigation icon registered into `settings.section.icon` with the same `id`. */
  readonly icon?: React.ComponentType<SettingsSectionIconProps>;
}

export interface ComposerQuotaRegistration {
  readonly id: string;
  readonly order?: number;
  readonly locale?: string;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
}

/**
 * Register a provider settings panel into DSH's canonical `settings.section` slot
 * (and optional navigation icon into `settings.section.icon`), mounting the shared
 * stylesheet for the lifetime of `ctx`.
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

  if (options.icon) {
    const iconComponent = options.icon;
    ctx.effect(
      () =>
        ctx.slots.inject(SETTINGS_SECTION_ICON_SLOT, () =>
          ctx.slots.register(
            {
              name: SETTINGS_SECTION_ICON_SLOT,
              id: options.id,
            },
            iconComponent,
          ),
        ),
      `${options.id}: settings section icon`,
    );
  }
}

/**
 * Register a provider quota pill into DSH's canonical `conversation.input.right` slot.
 * Pass DSH 0.3.0's `useDocumentPortal()` and `useDocumentViewport()` slot props to `ComposerQuotaPill`.
 */
export function registerComposerQuotaSlot<P = any>(
  ctx: EffectContextLike & { readonly slots: SlotsServiceLike },
  options: ComposerQuotaRegistration,
  component: React.ComponentType<P>,
): void {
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
