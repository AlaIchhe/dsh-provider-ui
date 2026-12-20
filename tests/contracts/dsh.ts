// Compile against DSH ^0.3.0-rc.1 client packages. Only the portable projection ships.
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type {} from '@deepseek-ai/dsh-client-ui-settings/client';
import type {} from '@deepseek-ai/dsh-client-ui-responsive/client';
import type {} from '@deepseek-ai/dsh-client-ui-session/client';
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client';
import type {} from '@deepseek-ai/dsh-client-ui-chat/client';
import type {} from '@deepseek-ai/dsh-client-ui-settings-models/client';
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client';
import type { Context } from '@deepseek-ai/cordis';
import type { TurnLocation } from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { QuotaNoticeOwnerProps, TurnTailChatData } from '@deepseek-ai/dsh-client-ui-chat/client';
type TurnTokenUsage = NonNullable<TurnTailChatData['tokenUsage']>;
type TurnTokenUsageRoute = NonNullable<TurnTokenUsage['routes']>[number];
import type { ThemeSnapshot } from '@deepseek-ai/dsh-client-ui-theme/client';
import type { ConfigPageForm } from '@deepseek-ai/dsh-client-ui-plugin-manager/client';
import type { PropsRuntime, SlotMap, InjectParams } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client';
import {
  readTurnTailData,
  registerAssistantActionSlot, registerComposerDockSlot, registerComposerQuotaSlot,
  registerModelMenuOptionSlot, registerModelMenuPaneSlot, registerModelsFooterSlot,
  registerModelsProviderCardSlot, registerPluginDetailSectionSlot, registerProviderSettings,
  registerQuotaNoticeSlot, registerTurnTailSlot,
  type DshAssistantActionSlotProps, type DshComposerDockSlotProps, type DshComposerSlotProps,
  type DshConfigPageForm, type DshModelMenuOptionsSlotProps, type DshModelMenuPaneSlotProps,
  type DshModelsFooterSlotProps, type DshModelsProviderCardSlotProps,
  type DshPluginConfigViewProps, type DshPluginDetailSectionSlotProps,
  type DshQuotaNoticeOwnerProps, type DshQuotaNoticeSlotProps,
  type DshSettingsPageProps, type DshSettingsPathOp, type DshSettingsSectionIconProps,
  type DshSettingsSectionProps, type DshSlotRegistrationOptions, type DshThemeSnapshot,
  type DshTurnLocation, type DshTurnTailChatData, type DshTurnTailSlotProps,
  type DshTurnTokenUsage, type DshTurnTokenUsageRoute,
  type AssistantActionSlotMeta, type ComposerDockSlotMeta, type ComposerQuotaSlotMeta,
  type ModelMenuOptionSlotMeta, type ModelMenuPaneSlotMeta, type ModelsFooterSlotMeta,
  type ModelsProviderCardSlotMeta, type PluginDetailSectionSlotMeta, type ProviderSettingsMeta,
  type QuotaNoticeSlotMeta, type TurnTailSlotMeta,
} from '../../src/adapters/dsh/index.js';

type Assert<T extends true> = T;
type Fits<A, B> = 0 extends (1 & A) ? false : [A] extends [B] ? true : false;
type Matches<A, B> = Fits<A, B> extends true ? Fits<B, A> : false;
type Section = 'settings.section';
type Icon = 'settings.section.icon';
type Bundle = 'plugins.bundle.config';
type Row = 'plugins.row.config';
type DetailSection = 'plugins.detail.section';
type ModelsCard = 'settings.models.provider-card';
type ModelsFooter = 'settings.models.footer';
type Composer = 'conversation.input.right';
type ComposerDock = 'conversation.composer.dock';
type TurnTail = 'conversation.chat.turnTail';
type AssistantActions = 'conversation.chat.assistant-actions';
type ModelOptions = 'conversation.input.model.options';
type ModelPane = 'conversation.input.model.pane';
type QuotaNotice = 'shell.quota-notice';
type Seat<K extends keyof SlotMap> = [SlotMap[K]['kind'], SlotMap[K]['scope']];
export type HostContracts = [
  Assert<Matches<Seat<Section>, ['list', 'root']>>,
  Assert<Matches<Seat<Icon>, ['list', 'root']>>,
  Assert<Matches<Seat<Bundle>, ['keyed', 'root']>>,
  Assert<Matches<Seat<Row>, ['keyed', 'root']>>,
  Assert<Matches<Seat<DetailSection>, ['list', 'root']>>,
  Assert<Matches<Seat<ModelsCard>, ['keyed', 'root']>>,
  Assert<Matches<Seat<ModelsFooter>, ['list', 'root']>>,
  Assert<Matches<Seat<Composer>, ['list', 'session']>>,
  Assert<Matches<Seat<ComposerDock>, ['list', 'session']>>,
  Assert<Matches<Seat<TurnTail>, ['list', 'session']>>,
  Assert<Matches<Seat<AssistantActions>, ['list', 'session']>>,
  Assert<Matches<Seat<ModelOptions>, ['list', 'session']>>,
  Assert<Matches<Seat<ModelPane>, ['keyed', 'session']>>,
  Assert<Matches<Seat<QuotaNotice>, ['chain', 'root']>>,
  Assert<Fits<PropsRuntime<Section>, DshSettingsSectionProps>>,
  Assert<Fits<PropsRuntime<Icon>, DshSettingsSectionIconProps>>,
  Assert<Fits<PropsRuntime<Bundle>, DshPluginConfigViewProps>>,
  Assert<Fits<PropsRuntime<Row>, DshPluginConfigViewProps>>,
  Assert<Fits<PropsRuntime<DetailSection>, DshPluginDetailSectionSlotProps>>,
  Assert<Fits<PropsRuntime<ModelsCard>, DshModelsProviderCardSlotProps>>,
  Assert<Fits<PropsRuntime<ModelsFooter>, DshModelsFooterSlotProps>>,
  Assert<Fits<PropsRuntime<Composer>, DshComposerSlotProps>>,
  Assert<Fits<PropsRuntime<ComposerDock>, DshComposerDockSlotProps>>,
  Assert<Fits<PropsRuntime<TurnTail>, DshTurnTailSlotProps>>,
  Assert<Fits<PropsRuntime<AssistantActions>, DshAssistantActionSlotProps>>,
  Assert<Fits<PropsRuntime<ModelOptions>, DshModelMenuOptionsSlotProps>>,
  Assert<Fits<PropsRuntime<ModelPane>, DshModelMenuPaneSlotProps>>,
  Assert<Fits<PropsRuntime<QuotaNotice> & { matched: unknown }, DshQuotaNoticeSlotProps>>,
  Assert<Fits<QuotaNoticeOwnerProps, DshQuotaNoticeOwnerProps>>,
  Assert<Fits<ThemeSnapshot, DshThemeSnapshot>>,
  Assert<Fits<TurnLocation, DshTurnLocation>>,
  Assert<Fits<TurnTailChatData, DshTurnTailChatData>>,
  Assert<Fits<TurnTokenUsage, DshTurnTokenUsage>>,
  Assert<Fits<TurnTokenUsageRoute, DshTurnTokenUsageRoute>>,
  Assert<Matches<ThemeSnapshot['preference'], DshThemeSnapshot['preference']>>,
  Assert<Matches<ThemeSnapshot['fontSizes'], DshThemeSnapshot['fontSizes']>>,
  Assert<Matches<ThemeSnapshot['fontFamilies'], DshThemeSnapshot['fontFamilies']>>,
  Assert<Matches<ConfigPageForm, DshConfigPageForm>>,
  Assert<Matches<SettingsPathOpView, DshSettingsPathOp>>,
  Assert<Matches<InjectParams<Section, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<Bundle, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<Row, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<DetailSection, undefined>, Parameters<NonNullable<PluginDetailSectionSlotMeta['inject']>>>>,
  Assert<Matches<InjectParams<ModelsCard, undefined>, Parameters<NonNullable<ModelsProviderCardSlotMeta['inject']>>>>,
  Assert<Matches<InjectParams<ModelsFooter, undefined>, Parameters<NonNullable<ModelsFooterSlotMeta['inject']>>>>,
  Assert<Matches<InjectParams<QuotaNotice, undefined>, Parameters<NonNullable<QuotaNoticeSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<Composer, undefined>, Parameters<NonNullable<ComposerQuotaSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<ComposerDock, undefined>, Parameters<NonNullable<ComposerDockSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<TurnTail, undefined>, Parameters<NonNullable<TurnTailSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<AssistantActions, undefined>, Parameters<NonNullable<AssistantActionSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<ModelOptions, undefined>, Parameters<NonNullable<ModelMenuOptionSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<ModelPane, undefined>, Parameters<NonNullable<ModelMenuPaneSlotMeta['inject']>>>>,
];

declare const ctx: Context;
const meta = { id: 'example', label: 'Example' };
registerProviderSettings(ctx, meta, ({ close }) => { close(); return null; });
registerProviderSettings(ctx, { ...meta, rowKey: 'pkg#row' }, (props: DshSettingsPageProps) => {
  if ('close' in props) props.close();
  else if (props.form) {
    const { state, mutate } = props.form;
    const accepted: Promise<boolean> = mutate([{ op: 'unset', path: ['field'] }], state.revision);
    void accepted;
    // @ts-expect-error The host does not accept a partial object as a mutation.
    mutate({ field: true }, 1);
  }
  return null;
});
registerComposerQuotaSlot(ctx, { id: 'quota', inject: id => ({ id }) }, props => {
  props.sessionId.toUpperCase();
  // @ts-expect-error The right slot does not supply an owner disabled flag.
  props.disabled;
  // @ts-expect-error useTheme needs a selector.
  props.useTheme();
  return null;
});
registerComposerDockSlot(ctx, { id: 'dock', inject: id => ({ id }) }, props => {
  props.sessionId.toUpperCase();
  return null;
});
registerPluginDetailSectionSlot(ctx, { id: 'detail', inject: () => ({}) }, props => {
  if (props.subject.kind === 'bundle') props.subject.pkg.name.toUpperCase();
  return null;
});
registerModelsProviderCardSlot(ctx, { key: 'demo-ns', inject: () => ({}) }, props => {
  props.provider.provider.toUpperCase();
  void props.configured;
  void props.keyConfigured;
  return null;
});
registerModelsFooterSlot(ctx, { id: 'footer', inject: () => ({}) }, () => null);
registerTurnTailSlot(ctx, { id: 'tail', inject: id => ({ id }) }, props => {
  props.openFile('/tmp/example');
  const data = readTurnTailData(props.turn);
  void data?.tokenUsage?.routes?.[0]?.provider;
  void props.seq;
  return null;
});
registerAssistantActionSlot(ctx, { id: 'act', inject: id => ({ id }) }, props => {
  props.messageId.toUpperCase();
  return null;
});
registerModelMenuOptionSlot(ctx, { id: 'opt', inject: id => ({ id }) }, props => {
  props.openPane({ key: 'demo', title: 'Demo' });
  void props.locked;
  return null;
});
registerModelMenuPaneSlot(ctx, { key: 'demo', inject: id => ({ id }) }, props => {
  props.dismiss();
  props.reportFailure('err');
  return null;
});
registerQuotaNoticeSlot(ctx, {
  select: owner => owner.code === 'QUOTA' ? { kind: 'handled' as const } : null,
  inject: () => ({}),
}, props => {
  props.matched.kind;
  props.dismiss();
  props.keepOpen()();
  return null;
});
// @ts-expect-error Only settings.section provides close.
registerProviderSettings(ctx, { ...meta, bundleKey: 'pkg' }, (_: DshSettingsSectionProps) => null);
// @ts-expect-error plugins.bundle.config only renders page; summary requires rowKey.
registerProviderSettings(ctx, { ...meta, bundleKey: 'pkg', summary: () => null }, (_: DshSettingsPageProps) => null);
// @ts-expect-error A list registration requires an id, not a key.
export const invalidList: DshSlotRegistrationOptions = { name: 'settings.section', key: 'foo' };
// @ts-expect-error A keyed registration requires a key, not an id.
export const invalidConfig: DshSlotRegistrationOptions = { name: 'plugins.row.config', id: 'foo' };
// @ts-expect-error A chain registration requires select, not id.
export const invalidChain: DshSlotRegistrationOptions = { name: 'shell.quota-notice', id: 'foo' };
