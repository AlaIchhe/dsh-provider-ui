# dsh-provider-ui

Decoupled, provider-agnostic React UI kit for **DeepSeek Harness (DSH) `^0.3.0-rc.1 || ^0.4.0-alpha.1`** model-provider plugins.

Built directly on DSH's official `--dsw-alias-*` theme tokens with **zero runtime dependencies**, layered CSS (`@layer dpui`), zoom-aware cross-plugin overlays, and native DSH preference-row ergonomics.

## Compatibility

- **DSH**: `engines.dsh` is declared as `^0.3.0-rc.1 || ^0.4.0-alpha.1` (accepts `0.3.x` and `0.4.0-alpha.1+` / `0.4.x` releases). Contract types and runtime smoke tests use `^0.4.0-alpha.1` devDependencies and `@deepseek-ai/cordis ^4.2.2-alpha.3`.
- **Node**: `>=24.22.3`
- **React**: peer dependency `^19.3.1`

## Design Principles

- **Native DSH Rhythm**: Full-width preference rows (`SettingsPage`, `SettingsGroup`, `SettingsRow`) with hairline separators, indented sub-rows with vertical guide lines, `<fieldset disabled>` read-only pages, and reference-counted `scrollbar-gutter: stable`.
- **Single-Source Design Tokens**: `src/tokens/tokens.json` generates both CSS custom properties (`:where([data-dpui="v2"])`) and TypeScript constants (`MOTION_DURATION_MS`, `LAYER_Z_INDEX`, `DSH_OFFICIAL_THEME_TOKENS`). Depends solely on official DSH `--dsw-*` tokens with opt-in `--dpui-font-scale` and `body[data-dpui-motion="reduced"]` overrides.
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
| `dsh-provider-ui/quota` | `QuotaProgressBar`, `SegmentedQuotaBar`, `ComposerQuotaPill`, `TurnUsageLine`, `resolveQuotaTone` |
| `dsh-provider-ui/dsh` | `registerProviderSettings`, `registerComposerQuotaSlot`, `registerComposerTopDockSlot`, `registerComposerDockSlot`, `registerTurnTailSlot`, `registerAssistantActionSlot`, `registerModelMenuOptionSlot`, `registerModelMenuPaneSlot`, `registerModelsProviderCardSlot`, `registerModelsFooterSlot`, `registerPluginDetailSectionSlot`, `registerPluginBundleSettingsSlot`, `registerPluginBundleActivationSlot`, `registerPluginDetailBadgeSlot`, `registerPluginDetailActionsSlot`, `registerQuotaNoticeSlot`, DSH 0.3.x/0.4.x slot constants & portable service types (`DshPluginChangesService`, `DshPluginNavigationService`) |
| `dsh-provider-ui/styles.css` | Pre-built `@layer dpui` stylesheet (also auto-mounted by `UiRoot`) |

## Quick Start

### 1. Register Settings (`settings.section` + optional `plugins.bundle.config` / `plugins.row.config`)

- `settings.section` passes a required `close: () => void` owner prop.
- `plugins.bundle.config` (`bundleKey`) renders only `view: 'page'`.
- `plugins.row.config` (`rowKey`) renders `view: 'page'` and optionally `view: 'summary'` (so `summary` requires `rowKey`).
- A component shared across `settings.section` and plugin config pages accepts `DshSettingsPageProps`.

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
  type DshClientContext,
  type DshSettingsPageProps,
} from 'dsh-provider-ui';

function ProviderSettingsPage(_props: DshSettingsPageProps) {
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

export function apply(ctx: DshClientContext) {
  return registerProviderSettings(
    ctx,
    {
      id: 'my-provider',
      order: 40,
      label: () => 'My Provider',
      bundleKey: 'dsh-my-provider',
      rowKey: 'dsh-my-provider#main',
      summary: () => 'Connected',
    },
    ProviderSettingsPage,
  );
}
```

### 2. Register Composer Quota Pill (`conversation.input.right`)

`registerComposerQuotaSlot` automatically bridges DSH `0.3`'s `useDocumentPortal`, `useDocumentViewport`, `useTheme`, `useMobile`, and `useMediaQuery` into `UiContext`—no manual portal prop drilling required.

```tsx
import {
  ComposerQuotaPill,
  QuotaProgressBar,
  SegmentedQuotaBar,
  registerComposerQuotaSlot,
  type DshClientContext,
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

export function apply(ctx: DshClientContext) {
  return registerComposerQuotaSlot(ctx, { id: 'my-provider-quota', order: 20 }, MyQuotaPill);
}
```

## Theme Override Contract

`dsh-provider-ui` is designed to be overridden by **any** DSH theme plugin without requiring coupling in either direction:

1. **Automatic via Official DSH Tokens (Zero Awareness Needed)**: Any theme overriding official DSH `--dsw-*` / `--ds-*` tokens on `html` or `body` (including `--dsw-alias-bg-*`, `--dsw-alias-border-*`, `--dsw-alias-label-*`, `--dsw-alias-brand-primary`, `--dsw-alias-interactive-bg-*`, `--dsw-specific-selector`, `--dsw-radius-*`, `--dsw-focus-ring-*`, `--dsw-font-family`, `--ds-font-family-code`) automatically themes all `dsh-provider-ui` surfaces, controls, radii, typography, and overlays.
2. **Direct `--dpui-*` Overrides on `body` / `:root`**: Token defaults live on `:where(:root, :host)` (motion, layers, scales) and `:where(body, :host)` / `:where(body[data-ds-dark-theme], ...)` (surfaces, radii, fonts) inside `@layer dpui.tokens`. Because `[data-dpui="v2"]` does not shadow inherited tokens unless a subtree explicitly forces a mismatched theme, unlayered `body { --dpui-card: ...; --dpui-r-md: ...; }` or `:root { --dpui-font-scale: 1.1; --dpui-dur-open: 0ms; }` overrides penetrate directly without `!important`.
3. **Unlayered Component CSS**: All component rules live inside `@layer dpui.components` using stable `.dp2-*` class names and standard WAI-ARIA roles (`role="tablist"`, `role="switch"`, `role="dialog"`), so any unlayered theme stylesheet wins unconditionally regardless of load order or selector specificity.

For a full integration and theming guide (in Chinese), see [Plugin Adaptation Guide](docs/ADAPTATION_GUIDE.md).

## Architecture & Invariants

Unidirectional 5-layer dependency graph enforced by `scripts/check-invariants.mjs` (using TypeScript AST/module resolution and PostCSS AST):

```text
tokens/generated (0) -> core (1) -> context (2) -> primitives (3) -> patterns (4) -> adapters (5)
```

## Development & Verification

```bash
npm run build             # Generate tokens & layered CSS + compile TypeScript
npm run check:invariants  # Enforce layer boundaries, DSH token whitelist, and CSS AST rules
npm run check:contracts   # Type-check adapter contracts against DSH ^0.4.0-alpha.1 client packages
npm run test:host         # Run real DSH Cordis + SlotRegistry + uiRenderer runtime integration tests
npm run check:package     # Pack tarball, install into an isolated consumer, verify all exports & styles.css
npm run check             # Full build + invariants + contracts + unit + host runtime + package smoke test
npm run test:browser      # Hydrated React + DSH DocumentPortal browser E2E (Chrome CDP or Playwright Chromium)
npm run check:release     # Complete release gate (check + browser E2E; also wired to prepublishOnly)
```
