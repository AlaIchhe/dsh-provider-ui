// Compile against the pinned client packages. Only the portable projection ships.
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type {} from '@deepseek-ai/dsh-client-ui-settings/client';
import type {} from '@deepseek-ai/dsh-client-ui-responsive/client';
import type {} from '@deepseek-ai/dsh-client-ui-session/client';
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { Context } from '@deepseek-ai/cordis';
import type { TurnLocation } from '@deepseek-ai/dsh-client-ui-conversation/client';
import type { ThemeSnapshot } from '@deepseek-ai/dsh-client-ui-theme/client';
import type { ConfigPageForm } from '@deepseek-ai/dsh-client-ui-plugin-manager/client';
import type { PropsRuntime, SlotMap, InjectParams } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client';
import {
  registerComposerDockSlot, registerComposerQuotaSlot, registerPluginDetailSectionSlot,
  registerProviderSettings, registerTurnTailSlot,
  type DshClientContext, type DshSlotRegistrationOptions,
  type DshComposerDockSlotProps, type DshComposerSlotProps, type DshPluginConfigViewProps,
  type DshPluginDetailSectionSlotProps, type DshSettingsSectionProps,
  type DshSettingsSectionIconProps, type DshConfigPageForm, type DshThemeSnapshot,
  type DshSettingsPageProps, type DshSettingsPathOp, type DshTurnLocation, type ProviderSettingsMeta,
  type ComposerDockSlotMeta, type ComposerQuotaSlotMeta, type PluginDetailSectionSlotMeta,
  type TurnTailSlotMeta,
} from '../../src/adapters/dsh/index.js';

type Assert<T extends true> = T;
type Fits<A, B> = 0 extends (1 & A) ? false : [A] extends [B] ? true : false;
type Matches<A, B> = Fits<A, B> extends true ? Fits<B, A> : false;
type Section = 'settings.section';
type Composer = 'conversation.input.right';
type ComposerDock = 'conversation.composer.dock';
type Bundle = 'plugins.bundle.config';
type Row = 'plugins.row.config';
type DetailSection = 'plugins.detail.section';
type Icon = 'settings.section.icon';
type Seat<K extends keyof SlotMap> = [SlotMap[K]['kind'], SlotMap[K]['scope']];
export type HostContracts = [
  Assert<Matches<Seat<Section>, ['list', 'root']>>,
  Assert<Matches<Seat<Icon>, ['list', 'root']>>,
  Assert<Matches<Seat<Composer>, ['list', 'session']>>,
  Assert<Matches<Seat<ComposerDock>, ['list', 'session']>>,
  Assert<Matches<Seat<Row>, ['keyed', 'root']>>,
  Assert<Matches<Seat<Bundle>, ['keyed', 'root']>>,
  Assert<Matches<Seat<DetailSection>, ['list', 'root']>>,
  Assert<Fits<PropsRuntime<Section>, DshSettingsSectionProps>>,
  Assert<Fits<PropsRuntime<Icon>, DshSettingsSectionIconProps>>,
  Assert<Fits<PropsRuntime<Composer>, DshComposerSlotProps>>,
  Assert<Fits<PropsRuntime<ComposerDock>, DshComposerDockSlotProps>>,
  Assert<Fits<PropsRuntime<Row>, DshPluginConfigViewProps>>,
  Assert<Fits<PropsRuntime<Bundle>, DshPluginConfigViewProps>>,
  Assert<Fits<PropsRuntime<DetailSection>, DshPluginDetailSectionSlotProps>>,
  Assert<Fits<ThemeSnapshot, DshThemeSnapshot>>,
  Assert<Fits<TurnLocation, DshTurnLocation>>,
  Assert<Matches<ThemeSnapshot['preference'], DshThemeSnapshot['preference']>>,
  Assert<Matches<ThemeSnapshot['fontSizes'], DshThemeSnapshot['fontSizes']>>,
  Assert<Matches<ThemeSnapshot['fontFamilies'], DshThemeSnapshot['fontFamilies']>>,
  Assert<Matches<ConfigPageForm, DshConfigPageForm>>,
  Assert<Matches<SettingsPathOpView, DshSettingsPathOp>>,
  Assert<Matches<InjectParams<Section, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<Bundle, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<Row, undefined>, Parameters<NonNullable<ProviderSettingsMeta['inject']>>>>,
  Assert<Matches<InjectParams<DetailSection, undefined>, Parameters<NonNullable<PluginDetailSectionSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<Composer, undefined>, Parameters<NonNullable<ComposerQuotaSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<ComposerDock, undefined>, Parameters<NonNullable<ComposerDockSlotMeta['inject']>>>>,
  Assert<Fits<InjectParams<Composer, undefined>, Parameters<NonNullable<TurnTailSlotMeta['inject']>>>>,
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
declare const fullCtx: DshClientContext;
registerTurnTailSlot(fullCtx, { id: 'tail', inject: id => ({ id }) }, props => {
  props.openFile('/tmp/example');
  void props.turn.turn;
  void props.seq;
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
