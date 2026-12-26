import { useState } from 'react';
import type React from 'react';
import { UiProvider } from '../../context/index.js';
import type { UiMessages } from '../../core/index.js';
import type {
  AssistantActionSlotMeta, ComposerDockSlotMeta, ComposerQuotaSlotMeta, ComposerTopDockSlotMeta,
  Disposer, DshAssistantActionSlotProps, DshClientContext,
  DshComposerDockSlotProps, DshComposerSlotProps, DshComposerTopDockSlotProps, DshModelMenuOptionsSlotProps,
  DshModelMenuPaneSlotProps, DshModelsFooterSlotProps, DshModelsProviderCardSlotProps,
  DshPluginBundleActivationSlotProps, DshPluginBundleSettingsSlotProps,
  DshPluginConfigViewProps, DshPluginDetailActionsSlotProps, DshPluginDetailBadgeSlotProps,
  DshPluginDetailSectionSlotProps, DshProviderSettingsSlotName,
  DshQuotaNoticeSlotProps, DshSettingsPageProps, DshSettingsSectionProps,
  DshSlotName, DshSlotRegistrationOptions, DshSlotRegistry, DshStandardSlotProps,
  DshTurnLocation, DshTurnTailChatData, DshTurnTailSlotProps, DshUiBridgeOptions, KeyedSlotMeta, ListSlotMeta,
  ModelMenuOptionSlotMeta, ModelMenuPaneSlotMeta, ModelsFooterSlotMeta,
  ModelsProviderCardSlotMeta, PluginBundleActivationSlotMeta, PluginBundleSettingsSlotMeta,
  PluginDetailActionsSlotMeta, PluginDetailBadgeSlotMeta, PluginDetailSectionSlotMeta, ProviderSettingsMeta,
  QuotaNoticeSlotMeta, SessionKeyedSlotMeta, SessionListSlotMeta, TurnTailSlotMeta,
} from './types.js';

export const SETTINGS_SECTION_SLOT = 'settings.section' as const;
export const SETTINGS_SECTION_ICON_SLOT = 'settings.section.icon' as const;
export const PLUGIN_BUNDLE_CONFIG_SLOT = 'plugins.bundle.config' as const;
export const PLUGIN_BUNDLE_SETTINGS_SLOT = 'plugins.bundle.settings' as const;
export const PLUGIN_BUNDLE_ACTIVATION_SLOT = 'plugins.bundle.activation' as const;
export const PLUGIN_ROW_CONFIG_SLOT = 'plugins.row.config' as const;
export const PLUGIN_DETAIL_SECTION_SLOT = 'plugins.detail.section' as const;
export const PLUGIN_DETAIL_BADGE_SLOT = 'plugins.detail.badge' as const;
export const PLUGIN_DETAIL_ACTIONS_SLOT = 'plugins.detail.actions' as const;
export const MODELS_PROVIDER_CARD_SLOT = 'settings.models.provider-card' as const;
export const MODELS_FOOTER_SLOT = 'settings.models.footer' as const;
export const COMPOSER_QUOTA_SLOT = 'conversation.input.right' as const;
export const COMPOSER_TOP_DOCK_SLOT = 'conversation.input.dock' as const;
export const COMPOSER_DOCK_SLOT = 'conversation.composer.dock' as const;
export const TURN_TAIL_SLOT = 'conversation.chat.turnTail' as const;
export const TURN_TAIL_DATA_KEY = 'turn-tail' as const;
export const ASSISTANT_ACTIONS_SLOT = 'conversation.chat.assistant-actions' as const;
export const MODEL_MENU_OPTIONS_SLOT = 'conversation.input.model.options' as const;
export const MODEL_MENU_PANE_SLOT = 'conversation.input.model.pane' as const;
export const QUOTA_NOTICE_SLOT = 'shell.quota-notice' as const;

// Cordis owns service lifetimes; slots.inject owns each declaration lifetime.
// Never keep a mutable disposer shared by two generations of a declaration.
function mount<Name extends DshSlotName>(
  ctx: DshClientContext<Name>,
  install: (add: (
    options: DshSlotRegistrationOptions<Name>,
    component: React.FC<never>,
  ) => void) => void,
): Disposer {
  const fiber = ctx.inject(['slots', 'theme', 'uiResponsive'], ({ slots }: { slots: DshSlotRegistry<Name> }) => {
    const releases: Disposer[] = [];
    const cleanup = () => {
      for (const release of releases.splice(0).toReversed()) release();
    };
    try {
      install((options, component) => {
        const name = options.name as Name;
        releases.push(slots.inject(name, () => slots.register(options as Parameters<typeof slots.register>[0], component)));
      });
    } catch (error) {
      cleanup();
      throw error;
    }
    return cleanup;
  });
  return () => fiber.dispose();
}

function resolveBridgeMessages(
  messages: DshUiBridgeOptions['messages'],
): Partial<UiMessages> | undefined {
  return typeof messages === 'function' ? messages() : messages;
}

function shallowEqualMessages(
  a: Partial<UiMessages> | undefined,
  b: Partial<UiMessages> | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a) as Array<keyof UiMessages>;
  const keysB = Object.keys(b) as Array<keyof UiMessages>;
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.is(a[key], b[key])) return false;
  }
  return true;
}

function bridge<P extends DshStandardSlotProps>(
  Component: React.ComponentType<P>, meta: DshUiBridgeOptions, embedded: boolean,
): React.FC<P> {
  function BridgedSlotEntry(props: P) {
    const portal = props.useDocumentPortal();
    const viewport = props.useDocumentViewport();
    const scheme = props.useTheme(snapshot => snapshot.active.colorScheme);
    const isMobile = props.useMobile();
    const rawMessages = resolveBridgeMessages(meta.messages);
    const [stableMessages, setStableMessages] = useState<Partial<UiMessages> | undefined>(rawMessages);
    let resolvedMessages = stableMessages;
    if (!shallowEqualMessages(stableMessages, rawMessages)) {
      resolvedMessages = rawMessages;
      setStableMessages(rawMessages);
    }
    const close = !embedded && 'close' in props && typeof props.close === 'function'
      ? (props.close as () => void)
      : undefined;
    return (
      <UiProvider portal={portal} viewport={viewport} theme={meta.theme ?? scheme} locale={meta.uiLocale}
        isMobile={isMobile} embedded={embedded} close={close} messages={resolvedMessages}>
        <Component {...props} />
      </UiProvider>
    );
  }
  BridgedSlotEntry.displayName = `DpuiBridge(${Component.displayName || Component.name || 'Slot'})`;
  return BridgedSlotEntry;
}

function registerListSlot<
  Name extends
    | 'settings.models.footer'
    | 'plugins.detail.section'
    | 'plugins.bundle.settings'
    | 'plugins.detail.badge'
    | 'plugins.detail.actions',
  P extends DshStandardSlotProps,
>(
  ctx: DshClientContext<Name>,
  name: Name,
  meta: ListSlotMeta,
  Component: React.ComponentType<P>,
  embedded: boolean,
): Disposer {
  const { id, order, label, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, embedded);
  return mount(ctx, add => add({ name, id, order, label, priority, locale, inject } as DshSlotRegistrationOptions<Name>, Entry));
}

function registerSessionListSlot<
  Name extends
    | 'conversation.input.right'
    | 'conversation.input.dock'
    | 'conversation.composer.dock'
    | 'conversation.chat.turnTail'
    | 'conversation.chat.assistant-actions'
    | 'conversation.input.model.options',
  P extends DshStandardSlotProps,
>(
  ctx: DshClientContext<Name>,
  name: Name,
  meta: SessionListSlotMeta,
  Component: React.ComponentType<P>,
  embedded: boolean,
): Disposer {
  const { id, order, label, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, embedded);
  return mount(ctx, add => add({ name, id, order, label, priority, locale, inject } as DshSlotRegistrationOptions<Name>, Entry));
}

function registerKeyedSlot<
  Name extends 'settings.models.provider-card' | 'plugins.bundle.activation',
  P extends DshStandardSlotProps,
>(
  ctx: DshClientContext<Name>,
  name: Name,
  meta: KeyedSlotMeta,
  Component: React.ComponentType<P>,
  embedded: boolean,
): Disposer {
  const { key, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, embedded);
  return mount(ctx, add => add({ name, key, priority, locale, inject } as DshSlotRegistrationOptions<Name>, Entry));
}

function registerSessionKeyedSlot<
  Name extends 'conversation.input.model.pane',
  P extends DshStandardSlotProps,
>(
  ctx: DshClientContext<Name>,
  name: Name,
  meta: SessionKeyedSlotMeta,
  Component: React.ComponentType<P>,
  embedded: boolean,
): Disposer {
  const { key, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, embedded);
  return mount(ctx, add => add({ name, key, priority, locale, inject } as DshSlotRegistrationOptions<Name>, Entry));
}

/** A settings-only component may require close; a shared page must handle both owner shapes. */
export function registerProviderSettings(
  ctx: DshClientContext<DshProviderSettingsSlotName>, meta: ProviderSettingsMeta & { bundleKey?: never; rowKey?: never },
  Component: React.ComponentType<DshSettingsSectionProps>,
): Disposer;
export function registerProviderSettings(
  ctx: DshClientContext<DshProviderSettingsSlotName>, meta: ProviderSettingsMeta, Component: React.ComponentType<DshSettingsPageProps>,
): Disposer;
export function registerProviderSettings(
  ctx: DshClientContext<DshProviderSettingsSlotName>, meta: ProviderSettingsMeta,
  Component: React.ComponentType<DshSettingsSectionProps> | React.ComponentType<DshSettingsPageProps>,
): Disposer {
  const { id, order, label, priority, locale, inject, icon: Icon } = meta;
  const common = { priority, locale, inject };
  const Section = bridge<DshSettingsSectionProps>(props => <Component {...props} />, meta, false);
  // Only the dual-seat overload reaches a config page. No synthetic close is provided.
  const Page = bridge(Component as React.ComponentType<DshSettingsPageProps>, meta, true);
  const Summary = meta.rowKey && meta.summary ? bridge(meta.summary, meta, true) : undefined;
  return mount<DshProviderSettingsSlotName>(ctx, add => {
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
  ctx: DshClientContext<'conversation.input.right'>, meta: ComposerQuotaSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, COMPOSER_QUOTA_SLOT, meta, Component, false);
}

/** Register a full-width session-scoped entry above the composer card. Fixed overlays portal to body via UiProvider. */
export function registerComposerTopDockSlot<P extends DshComposerTopDockSlotProps>(
  ctx: DshClientContext<'conversation.input.dock'>, meta: ComposerTopDockSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, COMPOSER_TOP_DOCK_SLOT, meta, Component, false);
}

/** Register an ambient session-scoped entry below the composer card. Fixed overlays portal to body via UiProvider. */
export function registerComposerDockSlot<P extends DshComposerDockSlotProps>(
  ctx: DshClientContext<'conversation.composer.dock'>, meta: ComposerDockSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, COMPOSER_DOCK_SLOT, meta, Component, false);
}

/**
 * Read DSH's built-in `'turn-tail'` Turn-data entry (including optional `tokenUsage`
 * and `routes`) without requiring consumers to augment `ConversationTurnDataMap`.
 * Returns `undefined` when unavailable or not yet populated.
 */
export function readTurnTailData(turn: DshTurnLocation): DshTurnTailChatData | undefined {
  const get = turn?.data?.get as ((key: string) => unknown) | undefined;
  if (typeof get !== 'function') return undefined;
  const value = get.call(turn.data, TURN_TAIL_DATA_KEY);
  return value && typeof value === 'object' ? (value as DshTurnTailChatData) : undefined;
}

/** Register a session-scoped contribution before a completed Turn's action row. Return null when empty. */
export function registerTurnTailSlot<P extends DshTurnTailSlotProps>(
  ctx: DshClientContext<'conversation.chat.turnTail'>, meta: TurnTailSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, TURN_TAIL_SLOT, meta, Component, false);
}

/** Register a session-scoped action button inside a finalized assistant message's action row. */
export function registerAssistantActionSlot<P extends DshAssistantActionSlotProps>(
  ctx: DshClientContext<'conversation.chat.assistant-actions'>, meta: AssistantActionSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, ASSISTANT_ACTIONS_SLOT, meta, Component, false);
}

/** Register a root-menu option inside the composer model picker. Render interactive items with menuitem/menuitemradio/switch roles. */
export function registerModelMenuOptionSlot<P extends DshModelMenuOptionsSlotProps>(
  ctx: DshClientContext<'conversation.input.model.options'>, meta: ModelMenuOptionSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionListSlot(ctx, MODEL_MENU_OPTIONS_SLOT, meta, Component, false);
}

/** Register a keyed detail pane inside the composer model picker. */
export function registerModelMenuPaneSlot<P extends DshModelMenuPaneSlotProps>(
  ctx: DshClientContext<'conversation.input.model.pane'>, meta: ModelMenuPaneSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerSessionKeyedSlot(ctx, MODEL_MENU_PANE_SLOT, meta, Component, true);
}

/** Register an adapter extension inside native Settings -> Models provider cards, keyed by adapter namespace. */
export function registerModelsProviderCardSlot<P extends DshModelsProviderCardSlotProps>(
  ctx: DshClientContext<'settings.models.provider-card'>, meta: ModelsProviderCardSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerKeyedSlot(ctx, MODELS_PROVIDER_CARD_SLOT, meta, Component, true);
}

/** Register an extension section after the provider rows in Settings -> Models. */
export function registerModelsFooterSlot<P extends DshModelsFooterSlotProps>(
  ctx: DshClientContext<'settings.models.footer'>, meta: ModelsFooterSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerListSlot(ctx, MODELS_FOOTER_SLOT, meta, Component, true);
}

/** Register a detail section under plugin/bundle/official-item pages. Return null for unrelated subjects. */
export function registerPluginDetailSectionSlot<P extends DshPluginDetailSectionSlotProps>(
  ctx: DshClientContext<'plugins.detail.section'>, meta: PluginDetailSectionSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerListSlot(ctx, PLUGIN_DETAIL_SECTION_SLOT, meta, Component, true);
}

/** Register additional settings on a bundle's Plugins page after its own config and before its rows (DSH 0.4+). */
export function registerPluginBundleSettingsSlot<P extends DshPluginBundleSettingsSlotProps>(
  ctx: DshClientContext<'plugins.bundle.settings'>, meta: PluginBundleSettingsSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerListSlot(ctx, PLUGIN_BUNDLE_SETTINGS_SLOT, meta, Component, true);
}

/** Register guidance shown after a user enables a bundle from the Plugins page, keyed by npm package name. */
export function registerPluginBundleActivationSlot<P extends DshPluginBundleActivationSlotProps>(
  ctx: DshClientContext<'plugins.bundle.activation'>, meta: PluginBundleActivationSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerKeyedSlot(ctx, PLUGIN_BUNDLE_ACTIVATION_SLOT, meta, Component, false);
}

/** Register a title badge beside a plugin detail page's heading. Return null for unrelated subjects. */
export function registerPluginDetailBadgeSlot<P extends DshPluginDetailBadgeSlotProps>(
  ctx: DshClientContext<'plugins.detail.badge'>, meta: PluginDetailBadgeSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerListSlot(ctx, PLUGIN_DETAIL_BADGE_SLOT, meta, Component, true);
}

/** Register header actions at the head of a plugin detail page before the native switch/uninstall controls. */
export function registerPluginDetailActionsSlot<P extends DshPluginDetailActionsSlotProps>(
  ctx: DshClientContext<'plugins.detail.actions'>, meta: PluginDetailActionsSlotMeta, Component: React.ComponentType<P>,
): Disposer {
  return registerListSlot(ctx, PLUGIN_DETAIL_ACTIONS_SLOT, meta, Component, true);
}

/** Register a chain handler on the frame-wide quota notice surface. */
export function registerQuotaNoticeSlot<
  Matched,
  P extends DshQuotaNoticeSlotProps<Matched> = DshQuotaNoticeSlotProps<Matched>,
>(
  ctx: DshClientContext<'shell.quota-notice'>, meta: QuotaNoticeSlotMeta<Matched>, Component: React.ComponentType<P>,
): Disposer {
  const { select, priority, locale, inject } = meta;
  const Entry = bridge(Component, meta, false);
  return mount<'shell.quota-notice'>(ctx, add => add({
    name: QUOTA_NOTICE_SLOT,
    select: select as (owner: Parameters<typeof select>[0]) => unknown | null,
    priority,
    locale,
    inject,
  }, Entry));
}
