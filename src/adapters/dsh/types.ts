import type React from 'react';
import type { OverlayViewport, UiMessages } from '../../core/index.js';
import type { UiPortalComponent, UiThemeMode } from '../../context/index.js';

// Portable projection of DSH 0.3.0-rc.1, verified against official types in tests/contracts/dsh.ts.
export type DshThemePreference = 'light' | 'dark' | 'system';
export type DshFontRole = 'text' | 'code' | 'terminal';
export type DshFontSizes = Readonly<Record<DshFontRole, number>>;
export type DshFontFamilies = Readonly<Record<DshFontRole, string>>;
export interface DshThemeDefinition { readonly id: string; readonly colorScheme: UiThemeMode; readonly tokens: Record<string, string> }
export interface DshThemeSnapshot {
  readonly preference: DshThemePreference;
  readonly fontSizes: DshFontSizes;
  readonly fontFamilies: DshFontFamilies;
  readonly active: DshThemeDefinition;
  readonly revision: number;
  readonly themes: readonly DshThemeDefinition[];
}
export type DshSnapshotSelectorHook<T> = <S>(selector: (snapshot: T) => S, equal?: (left: S, right: S) => boolean) => S;
export interface DshStandardSlotProps {
  readonly useDocumentPortal: () => UiPortalComponent;
  readonly useDocumentViewport: () => OverlayViewport;
  readonly useTheme: DshSnapshotSelectorHook<DshThemeSnapshot>;
  readonly useMobile: () => boolean;
  readonly useMediaQuery: (query: string) => boolean;
}
export interface DshSettingsSectionProps extends DshStandardSlotProps { readonly close: () => void }
export interface DshSettingsSectionIconProps { readonly size: number; readonly active: boolean }
export interface DshComposerSlotProps extends DshStandardSlotProps { readonly sessionId: string }

export type DshJsonValue = null | boolean | number | string | DshJsonValue[] | { [key: string]: DshJsonValue };
export type DshSettingsPathOp =
  | { op: 'set'; path: string[]; value: DshJsonValue }
  | { op: 'unset'; path: string[] };
export interface DshConfigFormSnapshot<T = Record<string, unknown>> {
  readonly status: 'loading' | 'ready' | 'unavailable';
  readonly value: T | undefined;
  readonly base: unknown;
  readonly user: unknown;
  readonly revision: number | undefined;
  readonly writable: boolean;
}
export interface DshConfigPageForm<T = Record<string, unknown>> {
  readonly state: DshConfigFormSnapshot<T>;
  readonly mutate: (ops: readonly DshSettingsPathOp[], expectedRevision?: number) => Promise<boolean>;
}
export interface DshPluginConfigViewProps<T = Record<string, unknown>> extends DshStandardSlotProps {
  readonly view: 'summary' | 'page';
  readonly form?: DshConfigPageForm<T> | undefined;
}
export type DshSettingsPageProps = DshSettingsSectionProps | (DshPluginConfigViewProps & { view: 'page' });
export type Disposer = () => void;
type Label = string | (() => string);
type RootInject = () => object;
type SessionInject = (sessionId: string) => object;
export type DshSlotRegistrationOptions = { priority?: number; locale?: string } & (
  | ({ name: 'settings.section'; id: string; order?: number; label?: Label; inject?: RootInject })
  | ({ name: 'settings.section.icon'; id: string; priority?: number })
  | ({ name: 'conversation.input.right'; id: string; order?: number; label?: Label; inject?: SessionInject })
  | ({ name: 'plugins.bundle.config' | 'plugins.row.config'; key: string; inject?: RootInject })
);

// Project only the common call surface of the two SlotCore.register overloads.
// Entry metadata (including inject) is checked separately by slot name below.
type Identity = { name: 'settings.section' | 'settings.section.icon' | 'conversation.input.right'; id: string }
  | { name: 'plugins.bundle.config' | 'plugins.row.config'; key: string };
export interface DshSlotRegistry {
  inject(name: Identity['name'], callback: () => Disposer): Disposer;
  register(options: Identity, component: React.FC<never>): Disposer;
}
export interface DshClientContext {
  inject(deps: string[], callback: (scope: { slots: DshSlotRegistry }) => Disposer): { dispose: Disposer };
}

interface BridgeMeta {
  readonly id: string;
  readonly order?: number;
  readonly locale?: string;
  readonly priority?: number;
  readonly messages?: Partial<UiMessages> | (() => Partial<UiMessages>);
  readonly theme?: UiThemeMode;
}
interface ProviderSettingsBaseMeta extends BridgeMeta {
  readonly label: Label;
  readonly icon?: React.ComponentType<DshSettingsSectionIconProps>;
  readonly inject?: RootInject;
  readonly bundleKey?: string;
}
/** `plugins.bundle.config` renders only `page`; `summary` is only invoked for `plugins.row.config` (`rowKey`). */
export type ProviderSettingsMeta =
  | (ProviderSettingsBaseMeta & {
      readonly rowKey: string;
      readonly summary?: React.ComponentType<DshPluginConfigViewProps & { view: 'summary' }>;
    })
  | (ProviderSettingsBaseMeta & {
      readonly rowKey?: undefined;
      readonly summary?: never;
    });
export interface ComposerQuotaSlotMeta extends BridgeMeta {
  readonly label?: Label;
  readonly inject?: SessionInject;
}
