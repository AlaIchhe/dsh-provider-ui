import type React from 'react';
import type { OverlayViewport, UiMessages } from '../../core/index.js';
import type { UiPortalComponent, UiThemeMode } from '../../context/index.js';

// Portable DSH projection verified against official types in tests/contracts/dsh.ts.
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

/** Standard props guaranteed on every root- and session-scoped DSH slot. */
export interface DshStandardSlotProps {
  readonly useDocumentPortal: () => UiPortalComponent;
  readonly useDocumentViewport: () => OverlayViewport;
  readonly useTheme: DshSnapshotSelectorHook<DshThemeSnapshot>;
  readonly useMobile: () => boolean;
  readonly useMediaQuery: (query: string) => boolean;
}
/** Standard props guaranteed on session-scoped DSH slots. */
export interface DshSessionStandardSlotProps extends DshStandardSlotProps {
  readonly sessionId: string;
}

export interface DshSettingsSectionProps extends DshStandardSlotProps { readonly close: () => void }
export interface DshSettingsSectionIconProps { readonly size: number; readonly active: boolean }
export interface DshComposerSlotProps extends DshSessionStandardSlotProps {}
export interface DshComposerDockSlotProps extends DshSessionStandardSlotProps {}
export interface DshComposerInputState {
  readonly draft: string;
  readonly draftRev: number;
  readonly phase: 'plain' | 'adjudicating' | 'claimed' | 'submitting' | 'sending';
}
export interface DshComposerTopDockSlotProps extends DshSessionStandardSlotProps {
  readonly session: unknown;
  readonly input: DshComposerInputState;
}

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

export type DshPluginAvailability = 'installation' | 'profile' | 'missing';
export interface DshPluginRowRef {
  readonly rowId: string;
  readonly moduleName: string;
  readonly enabled: boolean;
}
export interface DshPluginPackageRef {
  readonly name: string;
  readonly version?: string;
  readonly installed: boolean;
  readonly availability: DshPluginAvailability;
  readonly official: boolean;
  readonly enabled: boolean;
  readonly rows: readonly DshPluginRowRef[];
}
export type DshPluginsSubject =
  | { readonly kind: 'bundle'; readonly pkg: DshPluginPackageRef }
  | { readonly kind: 'row'; readonly pkg: DshPluginPackageRef; readonly row: DshPluginRowRef }
  | { readonly kind: 'item'; readonly id: string };
export interface DshPluginDetailSlotProps extends DshStandardSlotProps {
  readonly subject: DshPluginsSubject;
}
export interface DshPluginDetailSectionSlotProps extends DshPluginDetailSlotProps {}
export interface DshPluginBundleSettingsSlotProps extends DshPluginDetailSlotProps {}
export interface DshPluginDetailBadgeSlotProps extends DshPluginDetailSlotProps {}
export interface DshPluginDetailActionsSlotProps extends DshPluginDetailSlotProps {}
export interface DshPluginBundleActivationSlotProps extends DshStandardSlotProps {
  readonly packageName: string;
  readonly onDismiss: () => void;
  readonly onOpenDetails: () => void;
}
export interface DshPluginChangesService {
  bundle(packageName: string): DshObservableSnapshot<boolean>;
}
export interface DshPluginNavigationService {
  openBundle(packageName: string): void;
  openItem(id: string): void;
  openList(): void;
  openSection(sectionId: string, entryId: string): void;
}

export interface DshLlmNativeAuth {
  readonly env: readonly string[];
  readonly oauth: boolean;
}
export interface DshProviderDirectoryEntry {
  readonly provider: string;
  readonly displayName: string;
  readonly settingsNs: string;
  readonly settingsPath: readonly string[];
  readonly active: boolean;
  readonly declared?: boolean;
  readonly defaultBaseURL?: string;
  readonly baseURLEnv?: readonly string[];
  readonly nativeAuth?: DshLlmNativeAuth;
  readonly error?: string;
}
export interface DshModelsProviderCardSlotProps extends DshStandardSlotProps {
  readonly provider: DshProviderDirectoryEntry;
  readonly configured: boolean;
  readonly keyConfigured: boolean;
}
export interface DshModelsFooterSlotProps extends DshStandardSlotProps {
  readonly children?: never;
}

export type Disposer = () => void;
export interface DshObservableSnapshot<Value = unknown> {
  readonly getSnapshot: () => Value;
  readonly subscribe: (listener: () => void) => Disposer;
}
export interface DshLocationDataSource<Value = unknown> extends DshObservableSnapshot<Value> {}
export interface DshLocationDataStore<DataMap extends object = Record<never, never>> {
  get<K extends keyof DataMap & string>(key: K): Readonly<DataMap[K]> | undefined;
  source<K extends keyof DataMap & string>(key: K): DshLocationDataSource<Readonly<DataMap[K]> | undefined>;
}
export interface DshLocationBoundaryEvent {
  readonly seq: number;
  readonly type: string;
}
export interface DshStepLocation {
  readonly turn: number;
  readonly step: number;
  readonly start: DshLocationBoundaryEvent | undefined;
  readonly end: DshLocationBoundaryEvent | undefined;
  readonly status: 'open' | 'closed' | 'unknown';
  readonly data: DshLocationDataStore;
}
export interface DshTurnLocation {
  readonly turn: number;
  readonly start: DshLocationBoundaryEvent | undefined;
  readonly end: DshLocationBoundaryEvent | undefined;
  readonly status: 'open' | 'closed' | 'unknown';
  readonly steps: readonly DshStepLocation[];
  readonly data: DshLocationDataStore<{ 'turn-tail': DshTurnTailChatData }>;
}
/** Portable projection of one provider/model route inside `turn-tail` token accounting. */
export interface DshTurnTokenUsageRoute {
  readonly provider: string;
  readonly model: string;
}
/** Portable projection of `TurnTokenUsage` reported on DSH's `turn-tail` turn-data key. */
export interface DshTurnTokenUsage {
  readonly uncachedInputTokens: number;
  readonly outputTokens: number;
  readonly totalTokens: number;
  readonly cacheReadTokens?: number;
  readonly cacheWriteTokens?: number;
  readonly reasoningTokens?: number;
  readonly routes?: readonly DshTurnTokenUsageRoute[];
}
/** Minimal portable projection of the closing finalized assistant payload on `turn-tail`. */
export interface DshTurnTailClosing {
  readonly status: 'running' | 'settled' | 'interrupted';
  readonly turn: number;
  readonly step: number;
  readonly time: number;
  readonly finalNode: {
    readonly seq: number;
    readonly messageId?: string;
    readonly time: number;
    readonly turn: number;
    readonly step: number;
  };
}
/** Portable projection of DSH's built-in `'turn-tail'` Turn-data entry. */
export interface DshTurnTailChatData {
  readonly turn: number;
  readonly seq: number;
  readonly time: number;
  readonly closing: DshTurnTailClosing | null;
  readonly branchUnavailable: boolean;
  readonly tokenUsage?: DshTurnTokenUsage;
}
export interface DshTurnTailSlotProps extends DshSessionStandardSlotProps {
  readonly turn: DshTurnLocation;
  readonly seq: number;
  readonly openFile: (path: string) => void;
}
export interface DshAssistantActionSlotProps extends DshSessionStandardSlotProps {
  readonly messageId: string;
}

export interface DshModelMenuPaneRef {
  readonly key: string;
  readonly title: string;
}
export interface DshModelMenuControls {
  readonly locked: boolean;
  readonly dismiss: () => void;
  readonly reportFailure: (message: string) => void;
}
export interface DshModelMenuOptionsSlotProps extends DshSessionStandardSlotProps, DshModelMenuControls {
  readonly openPane: (pane: DshModelMenuPaneRef) => void;
}
export interface DshModelMenuPaneSlotProps extends DshSessionStandardSlotProps, DshModelMenuControls {}

export type DshQuotaNoticeCode = 'QUOTA' | 'ACCOUNT_QUOTA';
export interface DshQuotaNoticeOwnerProps {
  readonly code: DshQuotaNoticeCode;
  readonly message: string;
  readonly dismiss: () => void;
  readonly keepOpen: () => Disposer;
}
export interface DshQuotaNoticeSlotProps<Matched = unknown> extends DshStandardSlotProps, DshQuotaNoticeOwnerProps {
  readonly matched: Matched;
}

type Label = string | (() => string);
type RootInject = () => object;
type SessionInject = (sessionId: string) => object;
type ChainSelect<Owner, Matched = unknown> = (owner: Owner) => Matched | null;

type RootListSlotName =
  | 'settings.section'
  | 'settings.models.footer'
  | 'plugins.detail.section'
  | 'plugins.bundle.settings'
  | 'plugins.detail.badge'
  | 'plugins.detail.actions';
type SessionListSlotName =
  | 'conversation.input.right'
  | 'conversation.input.dock'
  | 'conversation.composer.dock'
  | 'conversation.chat.turnTail'
  | 'conversation.chat.assistant-actions'
  | 'conversation.input.model.options';
type RootKeyedSlotName =
  | 'plugins.bundle.config'
  | 'plugins.bundle.activation'
  | 'plugins.row.config'
  | 'settings.models.provider-card';
type SessionKeyedSlotName = 'conversation.input.model.pane';
type ChainSlotName = 'shell.quota-notice';

export type DshSlotName =
  | RootListSlotName
  | 'settings.section.icon'
  | SessionListSlotName
  | RootKeyedSlotName
  | SessionKeyedSlotName
  | ChainSlotName;
export type DshProviderSettingsSlotName =
  | 'settings.section'
  | 'settings.section.icon'
  | 'plugins.bundle.config'
  | 'plugins.row.config';

export type DshSlotRegistrationOptions<Name extends DshSlotName = DshSlotName> =
  { priority?: number; locale?: string } & (
    | (Name extends RootListSlotName ? { name: Name; id: string; order?: number; label?: Label; inject?: RootInject } : never)
    | (Name extends 'settings.section.icon' ? { name: Name; id: string } : never)
    | (Name extends SessionListSlotName ? { name: Name; id: string; order?: number; label?: Label; inject?: SessionInject } : never)
    | (Name extends RootKeyedSlotName ? { name: Name; key: string; inject?: RootInject } : never)
    | (Name extends SessionKeyedSlotName ? { name: Name; key: string; inject?: SessionInject } : never)
    | (Name extends ChainSlotName ? { name: Name; select: ChainSelect<DshQuotaNoticeOwnerProps>; inject?: RootInject } : never)
  );

// Project only the common call surface of SlotCore.register overloads.
// Entry metadata (including inject/select) is checked separately by slot name above.
type Identity<Name extends DshSlotName = DshSlotName> =
  | (Name extends RootListSlotName | 'settings.section.icon' | SessionListSlotName ? { name: Name; id: string } : never)
  | (Name extends RootKeyedSlotName | SessionKeyedSlotName ? { name: Name; key: string } : never)
  | (Name extends ChainSlotName ? { name: Name; select: ChainSelect<DshQuotaNoticeOwnerProps> } : never);
export interface DshSlotRegistry<Name extends DshSlotName = DshSlotName> {
  inject(name: Name, callback: () => Disposer): Disposer;
  register(options: Identity<Name>, component: React.FC<never>): Disposer;
}
export interface DshClientContext<Name extends DshSlotName = DshSlotName> {
  inject(deps: string[], callback: (scope: { slots: DshSlotRegistry<Name> }) => Disposer): { dispose: Disposer };
}

export interface DshUiBridgeOptions {
  /** DSH slot locale namespace key passed to `slots.register({ locale })` (NOT a BCP-47 language tag). */
  readonly locale?: string;
  /** Optional BCP-47 locale tag forwarded to `UiProvider` (e.g. `'zh-CN'`, `'en'`). Omit to follow `<html lang>`. */
  readonly uiLocale?: string;
  readonly priority?: number;
  readonly messages?: Partial<UiMessages> | (() => Partial<UiMessages>);
  readonly theme?: UiThemeMode;
}
interface BridgeMeta extends DshUiBridgeOptions {
  readonly id: string;
  readonly order?: number;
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

export interface ListSlotMeta extends BridgeMeta {
  readonly label?: Label;
  readonly inject?: RootInject;
}
export interface SessionListSlotMeta extends BridgeMeta {
  readonly label?: Label;
  readonly inject?: SessionInject;
}
export interface KeyedSlotMeta extends DshUiBridgeOptions {
  readonly key: string;
  readonly inject?: RootInject;
}
export interface SessionKeyedSlotMeta extends DshUiBridgeOptions {
  readonly key: string;
  readonly inject?: SessionInject;
}
export interface QuotaNoticeSlotMeta<Matched = unknown> extends DshUiBridgeOptions {
  readonly select: ChainSelect<DshQuotaNoticeOwnerProps, Matched>;
  readonly inject?: RootInject;
}

export interface ComposerQuotaSlotMeta extends SessionListSlotMeta {}
export interface ComposerTopDockSlotMeta extends SessionListSlotMeta {}
export interface ComposerDockSlotMeta extends SessionListSlotMeta {}
export interface TurnTailSlotMeta extends SessionListSlotMeta {}
export interface AssistantActionSlotMeta extends SessionListSlotMeta {}
export interface ModelMenuOptionSlotMeta extends SessionListSlotMeta {}
export interface ModelMenuPaneSlotMeta extends SessionKeyedSlotMeta {}
export interface ModelsProviderCardSlotMeta extends KeyedSlotMeta {}
export interface ModelsFooterSlotMeta extends ListSlotMeta {}
export interface PluginDetailSectionSlotMeta extends ListSlotMeta {}
export interface PluginBundleSettingsSlotMeta extends ListSlotMeta {}
export interface PluginDetailBadgeSlotMeta extends ListSlotMeta {}
export interface PluginDetailActionsSlotMeta extends ListSlotMeta {}
export interface PluginBundleActivationSlotMeta extends KeyedSlotMeta {}
