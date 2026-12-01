# dsh-provider-ui

A small, provider-agnostic React UI kit for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) model-provider plugins.

## Design Goals

- **Zero provider hardcoding**: Knows nothing about specific vendors, accounts, or plugin IDs. Any DSH provider plugin can use it unchanged.
- **Zero custom token layer**: Uses DSH's existing `--dsw-alias-*` semantic tokens directly so light/dark mode and third-party DSH theme plugins work automatically.
- **Zero runtime plugin dependency**: Bundled at build time into each consumer plugin's client bundle (`peerDependencies: { "react": "^18.2.0" }`). Installing any single consumer plugin works standalone.
- **Idempotent style mounting with in-place minor upgrades**: Multiple plugins bundling the same major style version share a single reference-counted `<style data-dpui-style="v1" data-dpui-rev="...">` element in `document.head`. Newer minor revisions upgrade the shared stylesheet automatically.
- **Canonical DSH slot alignment**:
  - Settings panels → `settings.section` (`registerProviderSettings`)
  - Composer quota pills → `conversation.input.right` (`registerComposerQuotaSlot`) with body-portaled detail popovers (`createPortal` / `portalRequire`)

## Included Building Blocks

- **Layout & navigation**: `ProviderShell`, `Tabs` (WAI-ARIA + keyboard navigation), `SegmentedControl` (`radiogroup` + keyboard navigation), `Card`, `Section`, `Row`, `Grid`, `KeyValueRow`
- **Controls & feedback**: `Button` (`default` / `primary` / `danger`, `sm` / `md`), `ConfirmButton` (3s two-step danger confirm with `Escape` cancel), `Switch`, `SwitchRow`, `Field` (`label` or `div` + `htmlFor`), `TextInput`, `SecretInput` (show/hide toggle), `Textarea`, `Select`, `Chip`, `Tag`, `StatusDot`, `Notice`, `DirtyBar` (optional sticky mode), `CodeBlock` (optional one-click copy)
- **Provider patterns**: `ModelList` (auto search across name/id/description/group/badges/meta, empty vs. no-match state with clear button, auto grouping, visible-ID bulk actions), `QuotaProgressBar`, `ComposerQuotaPill` (fixed body-portal popover with viewport flip/clamping, `pointerdown` outside dismissal, and `Escape` focus restoration)
- **Slot & runtime helpers**: `mountProviderUiStyles`, `setCreatePortal`, `setPortalRequire`, `renderInBodyPortal`, `registerProviderSettings`, `registerComposerQuotaSlot`, `computePopoverPosition`

## Quick Usage

### 1. Settings panel (`settings.section`)

```tsx
import React from 'react';
import {
  ProviderShell,
  Field,
  SecretInput,
  ModelList,
  DirtyBar,
  registerProviderSettings,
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

export function apply(ctx: any) {
  registerProviderSettings(
    ctx,
    { id: 'my-provider', order: 40, label: 'My Provider' },
    SettingsPanel,
  );
}
```

### 2. Composer quota pill (`conversation.input.right`) + body portal

DSH's composer input container clips fixed overlays. Always wire `createPortal` (ESM bundles) or `portalRequire` (CJS/host `require`) so `ComposerQuotaPill` popovers portal cleanly into `document.body`:

```tsx
import React from 'react';
import { createPortal } from 'react-dom';
import {
  ComposerQuotaPill,
  QuotaProgressBar,
  KeyValueRow,
  resolveQuotaTone,
  registerComposerQuotaSlot,
} from 'dsh-provider-ui';

function QuotaPill() {
  return (
    <ComposerQuotaPill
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
  // Pass `createPortal` directly (or `portalRequire: require` for host-provided react-dom)
  registerComposerQuotaSlot(
    ctx,
    { id: 'my-provider-quota', order: 10, createPortal },
    QuotaPill,
  );
}
```

### 3. Styling Contract (`data-dpui="v1"`)

`ProviderShell` and `ComposerQuotaPill` popovers automatically mount the shared stylesheet and set `data-dpui="v1"` on their root container. If you render primitives standalone without `ProviderShell`, call `mountProviderUiStyles()` in an effect and add `data-dpui="v1"` to your outer wrapper so focus-visible rings and base typography apply consistently.

## Development

```bash
npm install
npm run check
```
