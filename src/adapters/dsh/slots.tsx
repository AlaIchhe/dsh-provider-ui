import type React from 'react';
import type { UiMessages } from '../../core/index.js';
import { UiProvider, type UiThemeMode } from '../../context/index.js';
import type {
  ComposerQuotaSlotMeta,
  Disposer,
  DshClientContext,
  DshComposerSlotProps,
  DshPluginConfigViewProps,
  DshSettingsSectionProps,
  DshSlotRegistrationOptions,
  DshSlotRegistry,
  DshStandardSlotProps,
  DshThemeSnapshot,
  ProviderSettingsMeta,
} from './types.js';

export const SETTINGS_SECTION_SLOT = 'settings.section' as const;
export const SETTINGS_SECTION_ICON_SLOT = 'settings.section.icon' as const;
export const PLUGIN_BUNDLE_CONFIG_SLOT = 'plugins.bundle.config' as const;
export const PLUGIN_ROW_CONFIG_SLOT = 'plugins.row.config' as const;
export const COMPOSER_QUOTA_SLOT = 'conversation.input.right' as const;

function toDisposer(handle: Disposer | { dispose: Disposer } | void): Disposer {
  if (typeof handle === 'function') return handle;
  if (handle && typeof handle.dispose === 'function') {
    return () => {
      handle.dispose();
    };
  }
  return () => undefined;
}

function resolveThemeMode(
  value: UiThemeMode | DshThemeSnapshot | undefined,
  fallback?: UiThemeMode,
): UiThemeMode | undefined {
  if (fallback) return fallback;
  if (value === 'dark' || value === 'light') return value;
  const active = value?.active;
  if (!active) return undefined;
  if (active.colorScheme === 'dark' || active.dark === true) return 'dark';
  if (active.colorScheme === 'light' || active.dark === false) return 'light';
  return undefined;
}

function selectThemeMode(snapshot: DshThemeSnapshot | undefined): UiThemeMode | undefined {
  return resolveThemeMode(snapshot);
}

function resolveMessages(
  input: Partial<UiMessages> | (() => Partial<UiMessages>) | undefined,
): Partial<UiMessages> | undefined {
  return typeof input === 'function' ? input() : input;
}

function withSlotRegistration(
  slots: DshSlotRegistry,
  options: DshSlotRegistrationOptions,
  component: React.ComponentType<any>,
): Disposer {
  if (typeof slots.inject === 'function') {
    let innerDispose: Disposer = () => undefined;
    const outerDispose = toDisposer(
      slots.inject(options.name, () => {
        innerDispose = toDisposer(slots.register(options, component));
        return () => {
          const dispose = innerDispose;
          innerDispose = () => undefined;
          dispose();
        };
      }),
    );
    return () => {
      const dispose = innerDispose;
      innerDispose = () => undefined;
      dispose();
      outerDispose();
    };
  }
  return toDisposer(slots.register(options, component));
}

function withSlotsService(ctx: DshClientContext, register: (slots: DshSlotRegistry) => Disposer): Disposer {
  let activeDispose: Disposer = () => undefined;
  let disposed = false;

  const mount = (slots: DshSlotRegistry | undefined): Disposer => {
    if (!slots || disposed) return () => undefined;
    activeDispose = register(slots);
    return () => {
      const dispose = activeDispose;
      activeDispose = () => undefined;
      dispose();
    };
  };

  if (typeof ctx.inject === 'function') {
    const scopeDispose = toDisposer(
      ctx.inject(['slots'], (scope) => {
        if (typeof scope.effect === 'function') {
          return toDisposer(scope.effect(() => mount(scope.slots)));
        }
        return mount(scope.slots);
      }),
    );
    return () => {
      disposed = true;
      const dispose = activeDispose;
      activeDispose = () => undefined;
      dispose();
      scopeDispose();
    };
  }

  const directDispose = mount(ctx.slots);
  return () => {
    disposed = true;
    directDispose();
  };
}

function wrapWithUiBridge<P extends DshStandardSlotProps & { readonly close?: () => void }>(
  Component: React.ComponentType<P>,
  options: {
    readonly embedded: boolean;
    readonly messages?: Partial<UiMessages> | (() => Partial<UiMessages>);
    readonly theme?: UiThemeMode;
  },
): React.ComponentType<P> {
  function BridgedSlotEntry(props: P) {
    const portal = props.useDocumentPortal?.();
    const viewport = props.useDocumentViewport?.();
    const rawTheme = props.useTheme?.(selectThemeMode) as UiThemeMode | DshThemeSnapshot | undefined;
    const isMobile = props.useMobile?.() ?? false;
    const theme = resolveThemeMode(rawTheme, options.theme);
    const messages = resolveMessages(options.messages);

    return (
      <UiProvider
        portal={portal}
        viewport={viewport}
        theme={theme}
        isMobile={isMobile}
        embedded={options.embedded}
        close={props.close}
        messages={messages}
      >
        <Component {...props} />
      </UiProvider>
    );
  }
  BridgedSlotEntry.displayName = `DpuiBridge(${Component.displayName || Component.name || 'Slot'})`;
  return BridgedSlotEntry;
}

/**
 * Register a provider settings page into DSH 0.3.0 with two-stage `ctx.inject(['slots'])`
 * waiting, automatic `UiProvider` capability bridging, optional navigation icon, and
 * optional dual-seat `plugins.bundle.config` / `plugins.row.config` registration.
 */
export function registerProviderSettings<P extends DshSettingsSectionProps & Partial<DshPluginConfigViewProps>>(
  ctx: DshClientContext,
  meta: ProviderSettingsMeta,
  Component: React.ComponentType<P>,
): Disposer {
  const SectionEntry = wrapWithUiBridge(Component, {
    embedded: false,
    messages: meta.messages,
    theme: meta.theme,
  });

  const EmbeddedPageEntry = wrapWithUiBridge(Component, {
    embedded: true,
    messages: meta.messages,
    theme: meta.theme,
  });

  const SummaryEntry = meta.summary
    ? wrapWithUiBridge(meta.summary, {
        embedded: true,
        messages: meta.messages,
        theme: meta.theme,
      })
    : null;
  const PluginConfigEntry: React.ComponentType<DshPluginConfigViewProps> = (props) => {
    if (props.view === 'summary') {
      return SummaryEntry ? <SummaryEntry {...props} /> : null;
    }
    return <EmbeddedPageEntry {...(props as unknown as P)} />;
  };
  PluginConfigEntry.displayName = `DpuiPluginConfig(${meta.id})`;

  return withSlotsService(ctx, (slots) => {
    const disposers: Disposer[] = [];

    disposers.push(
      withSlotRegistration(
        slots,
        {
          name: SETTINGS_SECTION_SLOT,
          id: meta.id,
          ...(meta.order !== undefined ? { order: meta.order } : {}),
          label: meta.label,
          ...(meta.locale !== undefined ? { locale: meta.locale } : {}),
          ...(meta.priority !== undefined ? { priority: meta.priority } : {}),
          ...(meta.inject !== undefined ? { inject: meta.inject } : {}),
        },
        SectionEntry,
      ),
    );

    if (meta.icon) {
      disposers.push(
        withSlotRegistration(
          slots,
          {
            name: SETTINGS_SECTION_ICON_SLOT,
            id: meta.id,
            ...(meta.priority !== undefined ? { priority: meta.priority } : {}),
          },
          meta.icon,
        ),
      );
    }

    if (meta.bundleKey) {
      disposers.push(
        withSlotRegistration(
          slots,
          {
            name: PLUGIN_BUNDLE_CONFIG_SLOT,
            key: meta.bundleKey,
            ...(meta.locale !== undefined ? { locale: meta.locale } : {}),
            ...(meta.priority !== undefined ? { priority: meta.priority } : {}),
            ...(meta.inject !== undefined ? { inject: meta.inject } : {}),
          },
          PluginConfigEntry,
        ),
      );
    }

    if (meta.rowKey) {
      disposers.push(
        withSlotRegistration(
          slots,
          {
            name: PLUGIN_ROW_CONFIG_SLOT,
            key: meta.rowKey,
            ...(meta.locale !== undefined ? { locale: meta.locale } : {}),
            ...(meta.priority !== undefined ? { priority: meta.priority } : {}),
            ...(meta.inject !== undefined ? { inject: meta.inject } : {}),
          },
          PluginConfigEntry,
        ),
      );
    }

    return () => {
      for (const dispose of disposers.splice(0).reverse()) {
        dispose();
      }
    };
  });
}

/**
 * Register a composer-bar quota indicator into `conversation.input.right` with
 * two-stage `ctx.inject(['slots'])` waiting and automatic `UiProvider` bridging
 * (`DocumentPortal`, `DocumentViewport`, `Theme`, `Mobile`).
 */
export function registerComposerQuotaSlot<P extends DshComposerSlotProps>(
  ctx: DshClientContext,
  meta: ComposerQuotaSlotMeta,
  Component: React.ComponentType<P>,
): Disposer {
  const BridgedComposer = wrapWithUiBridge(Component, {
    embedded: false,
    messages: meta.messages,
    theme: meta.theme,
  });

  return withSlotsService(ctx, (slots) =>
    withSlotRegistration(
      slots,
      {
        name: COMPOSER_QUOTA_SLOT,
        id: meta.id,
        ...(meta.order !== undefined ? { order: meta.order } : {}),
        ...(meta.label !== undefined ? { label: meta.label } : {}),
        ...(meta.locale !== undefined ? { locale: meta.locale } : {}),
        ...(meta.priority !== undefined ? { priority: meta.priority } : {}),
        ...(meta.inject !== undefined ? { inject: meta.inject } : {}),
      },
      BridgedComposer,
    ),
  );
}
