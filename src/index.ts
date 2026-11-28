export {
  PROVIDER_UI_STYLE_VERSION,
  PROVIDER_UI_STYLES,
  mountProviderUiStyles,
} from './styles.js';

export {
  setPortalRequire,
  renderInBodyPortal,
  type OptionalRequire,
} from './portal.js';

export {
  Button,
  ConfirmButton,
  Card,
  Section,
  Tag,
  StatusDot,
  Notice,
  SwitchRow,
  Field,
  TextInput,
  Chip,
  KeyValueRow,
  DirtyBar,
  CodeBlock,
  type ButtonProps,
  type ConfirmButtonProps,
  type CardProps,
  type SectionProps,
  type TagProps,
  type NoticeProps,
  type SwitchRowProps,
  type FieldProps,
  type ChipProps,
  type KeyValueRowProps,
  type DirtyBarProps,
} from './components/Primitives.js';

export {
  ProviderShell,
  Tabs,
  SegmentedControl,
  type ProviderShellProps,
  type TabsProps,
  type SegmentedControlProps,
} from './components/ProviderShell.js';

export {
  ModelList,
  type ModelListProps,
} from './components/ModelList.js';

export {
  QuotaProgressBar,
  ComposerQuotaPill,
  resolveQuotaTone,
  type QuotaProgressBarProps,
  type ComposerQuotaPillProps,
} from './components/Quota.js';

export {
  SETTINGS_SECTION_SLOT,
  COMPOSER_QUOTA_SLOT,
  registerProviderSettings,
  registerComposerQuotaSlot,
  type ProviderSettingsRegistration,
  type ComposerQuotaRegistration,
} from './slots.js';

export type {
  Tone,
  NoticeKind,
  ButtonVariant,
  TabItem,
  SegmentOption,
  ModelBadge,
  ModelListItem,
  QuotaMiniBar,
  SlotsServiceLike,
  EffectContextLike,
} from './types.js';
