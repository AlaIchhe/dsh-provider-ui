# dsh-provider-ui

Decoupled, provider-agnostic React UI kit for **DeepSeek Harness (DSH) 0.3.0** model-provider plugins.

Built directly on DSH's official `--dsw-alias-*` theme tokens with **zero runtime dependencies**, layered CSS (`@layer dpui`), zoom-aware cross-plugin overlays, and native DSH preference-row ergonomics.

## Design Principles

- **Native DSH Rhythm**: Full-width preference rows (`SettingsPage`, `SettingsGroup`, `SettingsRow`) with hairline separators, indented sub-rows with vertical guide lines, `<fieldset disabled>` read-only pages, and reference-counted `scrollbar-gutter: stable`.
- **Single-Source Design Tokens**: `src/tokens/tokens.json` generates both CSS custom properties (`:where([data-dpui="v2"])`) and TypeScript constants (`MOTION_DURATION_MS`, `LAYER_Z_INDEX`, `DSH_OFFICIAL_THEME_TOKENS`). Automatically responds to `--dsh-claude-interface-font-scale` and `body[data-dsh-claude-motion="reduced"]` when present.
- **Unified Tactile Controls**: `SegmentedControl` and `SettingsTabs` share one `SegmentGroup` sliding-pill engine (`ResizeObserver`, `document.fonts.ready`, ancestor scale compensation, zero fly-in on initial paint). `Switch` uses an armed-motion guard so initial render is completely still and only user clicks trigger spring micro-overshoot.
- **Zoom-Aware, Cross-Bundle Overlays**: `Popover` and `Modal` compensate CSS `zoom`, auto-flip & clamp to the viewport, render through DSH `DocumentPortal` inside `data-dpui="v2"`, and coordinate via `Symbol.for('dsh-provider-ui.overlay-registry.v2')` so separately bundled provider plugins never stack overlapping popovers.
- **Zero Host Private Imports**: Never imports `@deepseek-ai/dsh-client-ui-primitives` or queries host DOM. All architectural invariants are enforced automatically by `npm run check:invariants`.

## Installation

```bash
npm install dsh-provider-ui
```

Peer dependency: `react ^19.3.1`.

## Package Subpath Exports

| Import Path | Contents |
|---|---|
| `dsh-provider-ui` | Full public API |
| `dsh-provider-ui/core` | Tokens, `mountProviderUiStyles`, `motionMs`, overlay positioning & zoom, `useCommittedInput`, `useSettingsDraft` |
| `dsh-provider-ui/context` | `UiProvider`, `UiRoot`, `useUi` |
| `dsh-provider-ui/primitives` | `Button`, `ConfirmButton`, `Switch`, `TextInput`, `SecretInput`, `Textarea`, `Select`, `Field`, `Tag`, `Chip`, `StatusDot`, `Notice`, `CodeBlock`, `KeyValueRow`, `Stack`, `Row`, `Grid`, `Card`, `SegmentGroup`, `SegmentedControl`, `Popover`, `PopoverItem`, `PopoverDivider`, `Modal` |
| `dsh-provider-ui/settings` | `SettingsPage`, `SettingsTabs`, `SettingsGroup`, `SettingsRow`, `PreviewCards`, `DirtyBar` |
| `dsh-provider-ui/models` | `ModelList` |
| `dsh-provider-ui/quota` | `QuotaProgressBar`, `SegmentedQuotaBar`, `ComposerQuotaPill`, `resolveQuotaTone` |
| `dsh-provider-ui/dsh` | `registerProviderSettings`, `registerComposerQuotaSlot`, DSH 0.3.0 slot constants & types |
| `dsh-provider-ui/styles.css` | Pre-built `@layer dpui` stylesheet (also auto-mounted by `UiRoot`) |

## Quick Start

### 1. Register Settings (Dual-Seat: `settings.section` + `plugins.bundle.config`)

```tsx
import {
  DirtyBar,
  ModelList,
  SecretInput,
  SegmentedControl,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsTabs,
  Switch,
  registerProviderSettings,
  useSettingsDraft,
} from 'dsh-provider-ui';

function ProviderSettingsPage() {
  const { draft, dirty, saving, patch, save, discard } = useSettingsDraft({
    source: { enabled: true, apiKey: '', mode: 'balanced' as const },
    onSave: async (next) => { /* persist */ },
  });

  return (
    <SettingsPage title="My Provider" description="Credentials and routing preferences">
      <SettingsTabs
        tabs={[
          {
            id: 'general',
            label: 'General',
            content: (
              <SettingsGroup title="Connection">
                <SettingsRow
                  title="Enable provider"
                  description="Expose configured models in the conversation picker."
                  control={
                    <Switch
                      checked={draft.enabled}
                      onChange={(enabled) => patch({ enabled })}
                      aria-label="Enable provider"
                    />
                  }
                />
                <SettingsRow
                  title="API Key"
                  sub
                  disabled={!draft.enabled}
                  note={!draft.enabled ? 'Enable the provider first.' : undefined}
                  control={
                    <SecretInput
                      value={draft.apiKey}
                      onChange={(e) => patch({ apiKey: e.target.value })}
                    />
                  }
                />
                <SettingsRow
                  title="Routing mode"
                  controlWidth="wide"
                  control={
                    <SegmentedControl
                      ariaLabel="Routing mode"
                      value={draft.mode}
                      onChange={(mode) => patch({ mode })}
                      options={[
                        { value: 'fast', label: 'Fast' },
                        { value: 'balanced', label: 'Balanced' },
                        { value: 'deep', label: 'Deep' },
                      ]}
                    />
                  }
                />
              </SettingsGroup>
            ),
          },
          {
            id: 'models',
            label: 'Models',
            content: (
              <ModelList
                models={[{ id: 'model-pro', name: 'Model Pro', group: 'Primary' }]}
                enabledIds={['model-pro']}
                onToggle={() => {}}
              />
            ),
          },
        ]}
      />
      <DirtyBar dirty={dirty} saving={saving} onSave={() => void save()} onDiscard={discard} />
    </SettingsPage>
  );
}

export function apply(ctx: any) {
  return registerProviderSettings(
    ctx,
    {
      id: 'my-provider',
      order: 40,
      label: () => 'My Provider',
      bundleKey: 'dsh-my-provider',
      summary: () => 'Connected',
    },
    ProviderSettingsPage,
  );
}
```

### 2. Register Composer Quota Pill (`conversation.input.right`)

`registerComposerQuotaSlot` automatically bridges DSH 0.3.0's `useDocumentPortal`, `useDocumentViewport`, `useTheme`, and `useMobile` into `UiContext`—no manual portal prop drilling required.

```tsx
import {
  ComposerQuotaPill,
  QuotaProgressBar,
  SegmentedQuotaBar,
  registerComposerQuotaSlot,
} from 'dsh-provider-ui';

function MyQuotaPill() {
  return (
    <ComposerQuotaPill label="68%" title="Quota" percent={68} onRefresh={() => {}}>
      <QuotaProgressBar label="Daily allowance" percent={68} />
      <SegmentedQuotaBar
        label="Breakdown"
        total={100}
        segments={[
          { id: 'chat', label: 'Chat', value: 22, tone: 'brand', valueText: '22%' },
          { id: 'code', label: 'Code', value: 10, tone: 'ok', valueText: '10%' },
        ]}
      />
    </ComposerQuotaPill>
  );
}

export function apply(ctx: any) {
  return registerComposerQuotaSlot(ctx, { id: 'my-provider-quota', order: 20 }, MyQuotaPill);
}
```

## Architecture & Invariants

Unidirectional 5-layer dependency graph enforced by `scripts/check-invariants.mjs`:

```text
tokens (0) -> core (1) -> context (2) -> primitives (3) -> patterns (4) -> adapters (5)
```

## Development & Verification

```bash
npm run build             # Generate tokens & layered CSS + compile TypeScript
npm run check:invariants  # Enforce layer boundaries, DSH token whitelist, and CSS rules
npm run check             # Full build + invariants + Node/happy-dom test suite
npm run test:browser      # Real Headless Chrome CDP geometry, zoom, container & theme tests
```
