import type React from 'react';
import { UiProvider } from '../../context/index.js';
import type {
  ComposerQuotaSlotMeta, Disposer, DshClientContext, DshComposerSlotProps,
  DshPluginConfigViewProps, DshSettingsPageProps, DshSettingsSectionProps,
  DshSlotRegistrationOptions, DshSlotRegistry, DshStandardSlotProps, ProviderSettingsMeta,
} from './types.js';

export const SETTINGS_SECTION_SLOT = 'settings.section' as const;
export const SETTINGS_SECTION_ICON_SLOT = 'settings.section.icon' as const;
export const PLUGIN_BUNDLE_CONFIG_SLOT = 'plugins.bundle.config' as const;
export const PLUGIN_ROW_CONFIG_SLOT = 'plugins.row.config' as const;
export const COMPOSER_QUOTA_SLOT = 'conversation.input.right' as const;

// Cordis owns service lifetimes; slots.inject owns each declaration lifetime.
// Never keep a mutable disposer shared by two generations of a declaration.
function mount(ctx: DshClientContext, install: (add: (
  options: DshSlotRegistrationOptions, component: React.FC<never>,
) => void) => void): Disposer {
  const fiber = ctx.inject(['slots', 'theme', 'uiResponsive'], ({ slots }: { slots: DshSlotRegistry }) => {
    const releases: Disposer[] = [];
    const cleanup = () => {
      for (const release of releases.splice(0).reverse()) release();
    };
    try {
      install((options, component) => {
        releases.push(slots.inject(options.name, () => slots.register(options, component)));
      });
    } catch (error) {
      cleanup();
      throw error;
    }
    return cleanup;
  });
  return () => fiber.dispose();
}

function bridge<P extends DshStandardSlotProps>(
  Component: React.ComponentType<P>, meta: ProviderSettingsMeta | ComposerQuotaSlotMeta, embedded: boolean,
): React.FC<P> {
  function BridgedSlotEntry(props: P) {
    const portal = props.useDocumentPortal();
    const viewport = props.useDocumentViewport();
    const scheme = props.useTheme(snapshot => snapshot.active.colorScheme);
    const isMobile = props.useMobile();
    const messages = typeof meta.messages === 'function' ? meta.messages() : meta.messages;
    const close = !embedded && 'close' in props && typeof props.close === 'function' ? props.close : undefined;
    return (
      <UiProvider portal={portal} viewport={viewport} theme={meta.theme ?? scheme} isMobile={isMobile}
        embedded={embedded} close={close ? () => close() : undefined} messages={messages}>
        <Component {...props} />
      </UiProvider>
    );
  }
  BridgedSlotEntry.displayName = `DpuiBridge(${Component.displayName || Component.name || 'Slot'})`;
  return BridgedSlotEntry;
}

/** A settings-only component may require close; a shared page must handle both owner shapes. */
export function registerProviderSettings(
  ctx: DshClientContext, meta: ProviderSettingsMeta & { bundleKey?: never; rowKey?: never },
  Component: React.ComponentType<DshSettingsSectionProps>,
): Disposer;
export function registerProviderSettings(
  ctx: DshClientContext, meta: ProviderSettingsMeta, Component: React.ComponentType<DshSettingsPageProps>,
): Disposer;
export function registerProviderSettings(
  ctx: DshClientContext, meta: ProviderSettingsMeta,
  Component: React.ComponentType<DshSettingsSectionProps> | React.ComponentType<DshSettingsPageProps>,
): Disposer {
  const { id, order, label, priority, locale, inject, icon: Icon } = meta;
  const common = { priority, locale, inject };
  const Section = bridge<DshSettingsSectionProps>(props => <Component {...props} />, meta, false);
  // Only the dual-seat overload reaches a config page. No synthetic close is provided.
  const Page = bridge(Component as React.ComponentType<DshSettingsPageProps>, meta, true);
  const Summary = meta.rowKey && meta.summary ? bridge(meta.summary, meta, true) : undefined;
  return mount(ctx, add => {
    add({ name: SETTINGS_SECTION_SLOT, id, order, label, ...common }, Section);
    if (Icon) add({ name: SETTINGS_SECTION_ICON_SLOT, id, priority },
      (props: React.ComponentProps<typeof Icon>) => <Icon {...props} />);
    if (meta.bundleKey) add({ name: PLUGIN_BUNDLE_CONFIG_SLOT, key: meta.bundleKey, ...common },
      (props: DshPluginConfigViewProps) => props.view === 'page' ? <Page {...props} view="page" /> : null);
    if (meta.rowKey) add({ name: PLUGIN_ROW_CONFIG_SLOT, key: meta.rowKey, ...common },
      (props: DshPluginConfigViewProps) => props.view === 'page'
        ? <Page {...props} view="page" />
        : Summary ? <Summary {...props} view="summary" /> : null);
  });
}

/** Register a session-scoped control before the composer submit action. */
export function registerComposerQuotaSlot<P extends DshComposerSlotProps>(
  ctx: DshClientContext, meta: ComposerQuotaSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  const { id, order, label, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, false);
  return mount(ctx, add => add({ name: COMPOSER_QUOTA_SLOT, id, order, label, priority, locale, inject }, Entry));
}
