import type React from 'react';
import type { OverlayViewport, UiMessages } from '../../core/index.js';
import type { UiPortalComponent, UiThemeMode } from '../../context/index.js';

export interface DshThemeDefinition {
  readonly id?: string;
  readonly colorScheme?: 'light' | 'dark';
  readonly dark?: boolean;
}

export interface DshThemeSnapshot {
  readonly active?: DshThemeDefinition;
  readonly revision?: number;
}

export type DshSnapshotSelectorHook<T> = <S>(
  selector: (snapshot: T) => S,
  equal?: (left: S, right: S) => boolean,
) => S;

export interface DshStandardSlotProps {
  readonly useDocumentPortal?: () => UiPortalComponent;
  readonly useDocumentViewport?: () => OverlayViewport;
  readonly useTheme?: DshSnapshotSelectorHook<DshThemeSnapshot>;
  readonly useMobile?: () => boolean;
}

export interface DshSettingsSectionProps extends DshStandardSlotProps {
  readonly close?: () => void;
}

export interface DshSettingsSectionIconProps {
  readonly size: number;
  readonly active: boolean;
}

export interface DshConfigFormSnapshot<T = Record<string, unknown>> {
  readonly values: T;
  readonly revision: number;
  readonly dirty?: boolean;
  readonly saving?: boolean;
  readonly error?: unknown;
}

export interface DshConfigPageForm<T = Record<string, unknown>> {
  readonly state: DshConfigFormSnapshot<T>;
  readonly mutate: (patch: Partial<T>, revision: number) => void | Promise<void>;
}

export interface DshPluginConfigViewProps<T = Record<string, unknown>> extends DshStandardSlotProps {
  readonly view: 'summary' | 'page';
  readonly form?: DshConfigPageForm<T>;
  readonly close?: () => void;
}

export interface DshComposerSlotProps extends DshStandardSlotProps {
  readonly sessionId?: string;
  readonly disabled?: boolean;
}

export type Disposer = () => void;

export interface DshSlotRegistrationOptions {
  readonly name: string;
  readonly id?: string;
  readonly key?: string;
  readonly order?: number;
  readonly label?: string | (() => string);
  readonly locale?: string;
  readonly priority?: number;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
}

export interface DshSlotRegistry {
  readonly register: (
    options: DshSlotRegistrationOptions,
    component: React.ComponentType<any>,
  ) => Disposer | { dispose: Disposer } | void;
  readonly inject?: (slot: string, callback: () => Disposer | void) => Disposer | { dispose: Disposer } | void;
}

export interface DshClientContext {
  readonly slots?: DshSlotRegistry;
  readonly inject?: (
    deps: readonly string[],
    callback: (scope: DshClientContext) => Disposer | void,
  ) => Disposer | { dispose: Disposer } | void;
  readonly effect?: (callback: () => Disposer | void) => Disposer | { dispose: Disposer } | void;
}

export interface ProviderSettingsMeta {
  readonly id: string;
  readonly order?: number;
  readonly label: string | (() => string);
  readonly icon?: React.ComponentType<DshSettingsSectionIconProps>;
  readonly locale?: string;
  readonly priority?: number;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
  /** Optional `plugins.bundle.config` key (package name) for dual-seat plugin settings. */
  readonly bundleKey?: string;
  /** Optional `plugins.row.config` key (`<package>#<rowId>`). */
  readonly rowKey?: string;
  /** Optional compact summary renderer used when `view === 'summary'`. */
  readonly summary?: React.ComponentType<DshPluginConfigViewProps>;
  /** Optional static or reactive message overrides for the mounted settings subtree. */
  readonly messages?: Partial<UiMessages> | (() => Partial<UiMessages>);
  /** Optional explicit theme override. */
  readonly theme?: UiThemeMode;
}

export interface ComposerQuotaSlotMeta {
  readonly id: string;
  readonly order?: number;
  readonly label?: string | (() => string);
  readonly locale?: string;
  readonly priority?: number;
  readonly inject?: (...args: any[]) => Record<string, unknown>;
  readonly messages?: Partial<UiMessages> | (() => Partial<UiMessages>);
  readonly theme?: UiThemeMode;
}
