# dsh-provider-ui

A small, provider-agnostic React 19 UI kit for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) `0.3.0+` model-provider plugins.

## Design Goals

- **Zero provider hardcoding**: Knows nothing about specific vendors, accounts, or plugin IDs. Any DSH provider plugin can use it unchanged.
- **Zero custom token layer**: Uses DSH's existing `--dsw-alias-*` semantic tokens directly so light/dark mode and third-party DSH theme plugins work automatically.
- **Zero runtime plugin dependency**: Bundled at build time into each consumer plugin's client bundle (`peerDependencies: { "react": "^19.3.1" }`, aligned with DSH 0.3.0's React 19 client runtime). Installing any single consumer plugin works standalone.
- **Idempotent style mounting with in-place minor upgrades**: Multiple plugins bundling the same major style version share a single reference-counted `<style data-dpui-style="v1" data-dpui-rev="...">` element in `document.head`. Newer minor revisions upgrade the shared stylesheet automatically.
- **Canonical DSH 0.3.0 slot alignment**:
  - Settings panels & nav icons → `settings.section` + `settings.section.icon` (`registerProviderSettings`)
  - Composer quota pills → `conversation.input.right` (`registerComposerQuotaSlot`) using DSH's native `useDocumentPortal()` and `useDocumentViewport()` standard slot props

## Included Building Blocks

- **Layout & navigation**: `ProviderShell`, `Tabs` (WAI-ARIA + keyboard navigation), `SegmentedControl` (`radiogroup` + keyboard navigation), `Card`, `Section`, `Row`, `Grid`, `KeyValueRow`
- **Controls & feedback**: `Button` (`default` / `primary` / `danger`, `sm` / `md`), `ConfirmButton` (3s two-step danger confirm with `Escape` cancel), `Switch`, `SwitchRow`, `Field` (`label` or `div` + `htmlFor`), `TextInput`, `SecretInput` (show/hide toggle), `Textarea`, `Select`, `Chip`, `Tag`, `StatusDot`, `Notice`, `DirtyBar` (optional sticky mode), `CodeBlock` (optional one-click copy) — all supporting React 19 native `ref` props
- **Provider patterns**: `ModelList` (auto search across name/id/description/group/badges/meta, empty vs. no-match state with clear button, auto grouping, visible-ID bulk actions), `QuotaProgressBar`, `ComposerQuotaPill` (DSH `DocumentPortal` popover with viewport flip/clamping, `pointerdown` outside dismissal, and `Escape` focus restoration)
- **Slot & runtime helpers**: `mountProviderUiStyles`, `registerProviderSettings`, `registerComposerQuotaSlot`, `computePopoverPosition`, plus structural types (`DocumentPortalProps`, `DocumentViewport`, `SettingsSectionOwnerProps`, `SettingsSectionIconProps`)

## Quick Usage

### 1. Settings panel & icon (`settings.section` + `settings.section.icon`)

```tsx
import {
  ProviderShell,
  Field,
  SecretInput,
  registerProviderSettings,
  type SettingsSectionIconProps,
} from 'dsh-provider-ui';

function SettingsPanel() {
  // ProviderShell mounts the shared stylesheet and applies data-dpui="v1"
  return (
    <ProviderShell title="My Provider" subtitle="Configure credentials and models">
      <Field label="API Key" htmlFor="my-api-key">
        <SecretInput id="my-api-key" placeholder="sk-..." />
      </Field>
    </ProviderShell>
  );
}

function ProviderIcon({ size }: SettingsSectionIconProps) {
  return <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" />;
}

export function apply(ctx: any) {
  registerProviderSettings(
    ctx,
    { id: 'my-provider', order: 40, label: 'My Provider', icon: ProviderIcon },
    SettingsPanel,
  );
}
```

### 2. Composer quota pill (`conversation.input.right`) with DSH 0.3.0 `useDocumentPortal`

DSH's composer input container clips fixed overlays. In DSH 0.3.0, every mounted slot component receives `useDocumentPortal` and `useDocumentViewport` as standard props — pass them directly to `ComposerQuotaPill`:

```tsx
import {
  ComposerQuotaPill,
  QuotaProgressBar,
  KeyValueRow,
  resolveQuotaTone,
  registerComposerQuotaSlot,
  type DocumentPortalComponent,
  type DocumentViewport,
} from 'dsh-provider-ui';

interface QuotaPillSlotProps {
  useDocumentPortal: () => DocumentPortalComponent;
  useDocumentViewport: () => DocumentViewport;
}

function QuotaPill({ useDocumentPortal, useDocumentViewport }: QuotaPillSlotProps) {
  const DocumentPortal = useDocumentPortal();
  const viewport = useDocumentViewport();

  return (
    <ComposerQuotaPill
      portal={DocumentPortal}
      viewport={viewport}
      label="Quota"
      value="82%"
      ariaLabel="Quota 82%"
      tone={resolveQuotaTone(82)}
      miniBars={[{ pct: 82, label: '5h window' }]}
      popoverTitle="Usage"
    >
      <QuotaProgressBar pct={82} label="5h window" />
      <KeyValueRow label="Resets" value="in 2h 14m" />
    </ComposerQuotaPill>
  );
}

export function apply(ctx: any) {
  registerComposerQuotaSlot(ctx, { id: 'my-provider-quota', order: 10 }, QuotaPill);
}
```

### 3. Styling Contract (`data-dpui="v1"`)

`ProviderShell` and `ComposerQuotaPill` popovers automatically mount the shared stylesheet and set `data-dpui="v1"` on their root container. If you render primitives standalone without `ProviderShell`, call `mountProviderUiStyles()` in an effect and add `data-dpui="v1"` to your outer wrapper so focus-visible rings and base typography apply consistently.

## Development

Requires Node.js `>=24.22.3` (aligned with DSH 0.3.0).

```bash
npm install
npm run check
```
