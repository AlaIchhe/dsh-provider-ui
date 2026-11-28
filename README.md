# dsh-provider-ui

A small, provider-agnostic React UI kit for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) model-provider plugins.

## Design Goals

- **Zero provider hardcoding**: Knows nothing about specific vendors, accounts, or plugin IDs. Any DSH provider plugin can use it unchanged.
- **Zero custom token layer**: Uses DSH's existing `--dsw-alias-*` semantic tokens directly so light/dark mode and third-party DSH theme plugins work automatically.
- **Zero runtime plugin dependency**: Bundled at build time into each consumer plugin's client bundle (`peerDependencies: { "react": "^18.2.0" }`). Installing any single consumer plugin works standalone.
- **Idempotent style mounting**: Multiple plugins bundling the same major style version share a single reference-counted `<style data-dpui-style="v1">` element in `document.head`.
- **Canonical DSH slot alignment**:
  - Settings panels → `settings.section` (`registerProviderSettings`)
  - Composer quota pills → `conversation.input.right` (`registerComposerQuotaSlot`) with body-portaled detail popovers (`setPortalRequire`)

## Included Building Blocks

- **Layout & navigation**: `ProviderShell`, `Tabs`, `SegmentedControl`, `Card`, `Section`, `KeyValueRow`
- **Controls & feedback**: `Button`, `ConfirmButton` (3s two-step danger confirm), `SwitchRow`, `Field`, `TextInput`, `Chip`, `Tag`, `StatusDot`, `Notice`, `DirtyBar`, `CodeBlock`
- **Provider patterns**: `ModelList` (auto search above threshold, auto grouping, unified switches), `QuotaProgressBar`, `ComposerQuotaPill` (fixed body-portal popover with Escape/outside-click dismissal)
- **Slot & runtime helpers**: `mountProviderUiStyles`, `setPortalRequire`, `renderInBodyPortal`, `registerProviderSettings`, `registerComposerQuotaSlot`

## Quick Usage

```tsx
import React from 'react';
import {
  ProviderShell,
  ModelList,
  ComposerQuotaPill,
  registerProviderSettings,
  registerComposerQuotaSlot,
} from 'dsh-provider-ui';
```

## Development

```bash
npm install
npm run check
```
