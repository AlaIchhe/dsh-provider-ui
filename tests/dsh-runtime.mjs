import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { Context } from '@deepseek-ai/cordis';
import { act, createElement as h, useSyncExternalStore } from 'react';
import {
  commitDshConfigForm,
  registerAssistantActionSlot,
  registerComposerDockSlot,
  registerComposerQuotaSlot,
  registerComposerTopDockSlot,
  registerModelMenuOptionSlot,
  registerModelMenuPaneSlot,
  registerModelsFooterSlot,
  registerModelsProviderCardSlot,
  registerPluginBundleActivationSlot,
  registerPluginBundleSettingsSlot,
  registerPluginDetailActionsSlot,
  registerPluginDetailBadgeSlot,
  registerPluginDetailSectionSlot,
  registerProviderSettings,
  registerQuotaNoticeSlot,
  registerTurnTailSlot,
} from '../dist/adapters/dsh/index.js';
import { PROVIDER_UI_STYLE_VERSION, useOptimisticSettings } from '../dist/core/index.js';
import { useUi } from '../dist/context/index.js';
import { Switch } from '../dist/primitives/basic/index.js';
import {
  MenuDivider,
  MenuGroup,
  MenuItem,
  MenuRadioItem,
  MenuSwitchItem,
} from '../dist/primitives/menu/index.js';
import { SettingsPage, SettingsRow } from '../dist/patterns/settings/index.js';
import { ComposerQuotaPill, TurnUsageLine } from '../dist/patterns/quota/index.js';
import { withDom } from './dom.mjs';

// DSH ships Client entries as browser factories, not as directly importable ESM.
// Execute the pinned artifacts once in this test process, sharing the app's React.
let cachedRenderer;
function loadRenderer(win) {
  if (cachedRenderer) return cachedRenderer;
  const require = createRequire(import.meta.url);
  const modules = new Map();
  win.__ModuleLoader__ = {
    load({ id, factory }) {
      modules.set(`${id}/client`, factory((spec) => modules.get(spec) ?? require(spec)));
    },
  };
  try {
    require('@deepseek-ai/dsh-client-ui-slots/client');
    require('@deepseek-ai/dsh-client-ui-renderer/client');
    cachedRenderer = modules.get('@deepseek-ai/dsh-client-ui-renderer/client');
    return cachedRenderer;
  } finally {
    delete win.__ModuleLoader__;
  }
}

// Only the domain data is local. The renderer binds these snapshots to selector
// hooks, materializes inject faces and installs its own DocumentPortal/viewport.
function source(value) {
  const listeners = new Set();
  return {
    getSnapshot: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set(next) {
      value = next;
      for (const listener of listeners) listener();
    },
  };
}

function makeThemeSnapshot(colorScheme, revision = 1) {
  const active = { id: colorScheme, colorScheme, tokens: {} };
  return {
    preference: colorScheme,
    fontSizes: { text: 14, code: 11, terminal: 13 },
    fontFamilies: { text: '', code: '', terminal: '' },
    active,
    themes: [active],
    revision,
  };
}

function createConfigFormStore(initialValue) {
  let state = {
    status: 'ready',
    value: { ...initialValue },
    base: {},
    user: { ...initialValue },
    revision: 1,
    writable: true,
  };
  const listeners = new Set();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  let failNext = null;

  const form = {
    get state() {
      return state;
    },
    async mutate(ops, expectedRevision) {
      if (failNext) {
        const err = failNext;
        failNext = null;
        throw err;
      }
      if (expectedRevision !== undefined && expectedRevision !== state.revision) {
        return false;
      }
      const nextValue = { ...state.value };
      for (const op of ops) {
        assert.equal(op.path.length, 1, 'test store expects top-level paths');
        const key = op.path[0];
        if (op.op === 'set') nextValue[key] = op.value;
        else if (op.op === 'unset') delete nextValue[key];
      }
      state = {
        ...state,
        value: nextValue,
        user: { ...nextValue },
        revision: (state.revision ?? 0) + 1,
      };
      notify();
      return true;
    },
  };

  return {
    form,
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    failNextWith: (error) => {
      failNext = error;
    },
  };
}

const bundle = 'smoke-provider';
const row = `${bundle}#main`;
const sectionId = 'smoke-section';
const seats = [
  ['settings.section', 'id', sectionId],
  ['settings.section.icon', 'id', sectionId],
  ['plugins.bundle.config', 'key', bundle],
  ['plugins.row.config', 'key', row],
  ['conversation.input.right', 'id', 'smoke-quota'],
];

function assertEntries(slots, active) {
  for (const [name, field, expected] of seats) {
    // Inspect raw entries, not just winners: a duplicate can hide behind a winner.
    const actual = slots.entries(name).map(({ options }) => options[field]);
    assert.deepEqual(actual, active ? [expected] : [], name);
  }
}

function declareOwners(slots, close, form) {
  const releaseFactory = slots.registerFactory({
    name: 'settings.section.view', scope: 'root',
    children: { 'settings.section': { kind: 'list', scope: 'root' } },
  }, ({ renderSlot, id, close: closeSection }) => renderSlot('settings.section', { close: closeSection }, { only: id }));

  const releaseRoot = slots.register({
    name: 'root',
    children: {
      'settings.section.icon': { kind: 'list', scope: 'root', inline: true },
      'plugins.bundle.config': { kind: 'keyed', scope: 'root' },
      'plugins.row.config': { kind: 'keyed', scope: 'root' },
      'conversation.input.right': { kind: 'list', scope: 'session' },
    },
  }, ({ renderSlot, renderFactorySlot }) => h('section', null,
    renderFactorySlot('settings.section.view', { id: sectionId, close }),
    renderSlot('settings.section.icon', { size: 16, active: true }, { only: sectionId }),
    renderSlot('plugins.bundle.config', { view: 'page' }, { entryKey: bundle }),
    renderSlot('plugins.bundle.config', { view: 'summary' }, { entryKey: bundle }),
    renderSlot('plugins.row.config', { view: 'page', form }, { entryKey: row }),
    renderSlot('plugins.row.config', { view: 'summary' }, { entryKey: row }),
    renderSlot('conversation.input.right', {}),
  ));
  return () => { releaseRoot(); releaseFactory(); };
}

test('DSH Client: Cordis, slot declarations, scoped React rendering, service reloads and teardown', async () => {
  await withDom(async ({ win, document }) => {
    const renderer = loadRenderer(win);
    const ctx = new Context();
    const app = document.createElement('main');
    document.body.append(app);
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let unmount;
    try {
      let forwardedForm;
      let summaryRenderCount = 0;
      const settings = registerProviderSettings(ctx, {
        id: sectionId, label: 'Smoke', bundleKey: bundle, rowKey: row,
        icon: ({ size, active }) => h('i', null, `${size}:${active}`),
        summary: function Summary() {
          summaryRenderCount += 1;
          return h('span', null, useUi().embedded ? 'row summary' : 'unexpected');
        },
      }, function Page({ form, view }) {
        const ui = useUi();
        if (form) forwardedForm = form;
        return h('button', { onClick: ui.close }, ui.embedded
          ? `${view}:${form?.state.value.name ?? 'bundle'}` : `settings:${ui.theme}:${ui.isMobile}`);
      });
      const quota = registerComposerQuotaSlot(ctx, {
        id: 'smoke-quota', inject: (sessionId) => ({ injectedSession: sessionId }),
      }, function Quota({ sessionId, injectedSession }) {
        return h(ComposerQuotaPill, {
          label: `${sessionId}:${injectedSession}`, title: 'Quota', percent: 40,
        }, `viewport:${useUi().viewport?.width}`);
      });

      // No remote, host configuration, or application modules are connected.
      ctx.provide('modules', { activeRecords: () => [], subscribeModules: () => () => {} });
      let rendererFork = ctx.plugin(renderer);
      await settle();
      let slots = ctx.slots;
      assert.ok(slots instanceof renderer.SlotRegistry);
      const theme = source(makeThemeSnapshot('dark', 1));
      const bindRoot = (targetSlots) => {
        targetSlots.provideRoot({
          hooks: { theme },
          props: { useMobile: () => true, useMediaQuery: () => false },
        });
        const bind = (key) => ({ ctx, key, props: { sessionId: key }, hooks: {}, keyedHooks: {} });
        const current = source(bind('A'));
        targetSlots.installScope('session', {
          current, bindingSource: () => current, renderArea: () => null,
        });
        return { current, bind };
      };
      const { current, bind } = bindRoot(slots);
      const removeTheme = ctx.provide('theme', { getTheme: theme.getSnapshot });
      const removeResponsive = ctx.provide('uiResponsive', {});
      await settle();
      assertEntries(slots, false);

      let closed = 0;
      const form = {
        state: { status: 'ready', value: { name: 'row' }, base: {}, user: {}, writable: false, revision: 3 },
        mutate: async () => assert.fail('read-only smoke test must not write configuration'),
      };
      const declare = (targetSlots = slots) => declareOwners(targetSlots, () => { closed++; }, form);
      let release = declare();
      assertEntries(slots, true);
      await act(async () => { unmount = ctx.uiRenderer.mount(app); });
      assert.equal(app.querySelector('[data-slot-error]'), null);
      assert.equal(app.querySelector('i').textContent, '16:true');
      assert.deepEqual([...app.querySelectorAll('button')].map((el) => el.textContent),
        ['settings:dark:true', 'page:bundle', 'page:row', 'A:A']);
      // Only plugins.row.config invokes summary; plugins.bundle.config(view="summary") renders null.
      assert.ok(app.textContent.includes('row summary'));
      assert.equal(summaryRenderCount, 1);
      assert.equal(forwardedForm, form);
      app.querySelector('button').click();
      assert.equal(closed, 1);

      await act(async () => {
        theme.set(makeThemeSnapshot('light', 2));
        current.set(bind('B'));
      });
      assert.equal(app.querySelector('button').textContent, 'settings:light:true');
      const trigger = app.querySelector('[data-slot="conversation.input.right"] [aria-haspopup="dialog"]');
      assert.equal(trigger.textContent, 'B:B');
      await act(async () => trigger.click());
      const portal = 'body > [data-document-portal] [role="dialog"]';
      assert.ok(document.querySelector(portal)?.textContent.includes(`viewport:${document.documentElement.clientWidth}`));
      await act(async () => {
        document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      assert.equal(document.querySelector(portal), null);
      assert.equal(document.activeElement, trigger);
      await act(async () => { unmount(); });
      unmount = undefined;

      // Owner undeclare + re-declare cycle
      release();
      assertEntries(slots, false);
      for (const [name] of seats) assert.equal(slots.spec(name), undefined, name);
      release = declare();
      assertEntries(slots, true);

      // theme & uiResponsive service unload + reload cycles
      for (const [key, remove, value] of [
        ['theme', removeTheme, { getTheme: theme.getSnapshot }],
        ['uiResponsive', removeResponsive, {}],
      ]) {
        await remove();
        await settle();
        assertEntries(slots, false);
        ctx.provide(key, value);
        await settle();
        assertEntries(slots, true);
      }

      // slots service (renderer plugin) unload + reload cycle
      release();
      await rendererFork.dispose();
      await settle();
      assert.equal(ctx.slots, undefined);
      rendererFork = ctx.plugin(renderer);
      await settle();
      slots = ctx.slots;
      assert.ok(slots instanceof renderer.SlotRegistry);
      bindRoot(slots);
      release = declare(slots);
      assertEntries(slots, true);

      await settings();
      await settings();
      assert.equal(slots.entries('settings.section').length, 0);
      assert.equal(slots.entries('conversation.input.right').length, 1);
      release();
      await quota(); // Cancel its wait while the composer owner is absent.
      release = declare();
      assertEntries(slots, false);
      release();
    } finally {
      await act(async () => { unmount?.(); });
      await ctx.fiber.dispose();
    }
  });
});

test('DSH Client: ConfigPageForm mutate, revision conflict, failure, unset and remount state', async () => {
  await withDom(async ({ win, document }) => {
    const renderer = loadRenderer(win);
    const ctx = new Context();
    const app = document.createElement('main');
    document.body.append(app);
    let unmount;
    try {
      const store = createConfigFormStore({ endpoint: 'https://a.example', retries: 2 });
      let latestForm;

      const dispose = registerProviderSettings(ctx, {
        id: 'form-provider',
        label: 'Form Provider',
        rowKey: 'form-provider#main',
      }, function ConfigPage({ form }) {
        // Subscribe to host store changes like real ui-settings ConfigForm does.
        const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
        latestForm = form;
        return h('div', { 'data-config-page': 'true' },
          `rev=${snap.revision}|endpoint=${snap.value?.endpoint ?? ''}|retries=${snap.value?.retries ?? 'none'}|writable=${snap.writable}`);
      });

      ctx.provide('modules', { activeRecords: () => [], subscribeModules: () => () => {} });
      ctx.plugin(renderer);
      await settle();
      const slots = ctx.slots;
      const theme = source(makeThemeSnapshot('light', 1));
      slots.provideRoot({
        hooks: { theme },
        props: { useMobile: () => false, useMediaQuery: () => false },
      });
      const current = source({ ctx, key: 'S1', props: { sessionId: 'S1' }, hooks: {}, keyedHooks: {} });
      slots.installScope('session', {
        current, bindingSource: () => current, renderArea: () => null,
      });
      ctx.provide('theme', { getTheme: theme.getSnapshot });
      ctx.provide('uiResponsive', {});
      await settle();

      const declareConfigOwner = () => slots.register({
        name: 'root',
        children: {
          'plugins.row.config': { kind: 'keyed', scope: 'root' },
        },
      }, ({ renderSlot }) => renderSlot('plugins.row.config', { view: 'page', form: store.form }, { entryKey: 'form-provider#main' }));

      let releaseOwner = declareConfigOwner();
      await act(async () => { unmount = ctx.uiRenderer.mount(app); });
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=1|endpoint=https://a.example|retries=2|writable=true');
      assert.equal(latestForm.state.revision, 1);

      // 1. Successful mutation advances revision and updates rendered page
      let ok;
      await act(async () => {
        ok = await latestForm.mutate([{ op: 'set', path: ['endpoint'], value: 'https://b.example' }], 1);
      });
      assert.equal(ok, true);
      assert.equal(latestForm.state.revision, 2);
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=2|endpoint=https://b.example|retries=2|writable=true');

      // 2. Stale expectedRevision returns false without mutating state
      let conflictResult;
      await act(async () => {
        conflictResult = await latestForm.mutate([{ op: 'set', path: ['endpoint'], value: 'https://stale.example' }], 1);
      });
      assert.equal(conflictResult, false);
      assert.equal(latestForm.state.revision, 2);
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=2|endpoint=https://b.example|retries=2|writable=true');

      // 3. Save failure rejects cleanly and leaves state untouched
      store.failNextWith(new Error('host write failed'));
      await assert.rejects(
        () => latestForm.mutate([{ op: 'set', path: ['endpoint'], value: 'https://broken.example' }], 2),
        /host write failed/,
      );
      assert.equal(latestForm.state.revision, 2);
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=2|endpoint=https://b.example|retries=2|writable=true');

      // 4. Unset op removes field and advances revision
      await act(async () => {
        ok = await latestForm.mutate([{ op: 'unset', path: ['retries'] }], 2);
      });
      assert.equal(ok, true);
      assert.equal(latestForm.state.revision, 3);
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=3|endpoint=https://b.example|retries=none|writable=true');

      // 5. Remounting both renderer root and slot owner preserves latest revision/state with zero duplicates
      await act(async () => { unmount(); });
      unmount = undefined;
      releaseOwner();
      assert.equal(slots.entries('plugins.row.config').length, 0);

      releaseOwner = declareConfigOwner();
      assert.equal(slots.entries('plugins.row.config').length, 1);
      await act(async () => { unmount = ctx.uiRenderer.mount(app); });
      assert.equal(app.querySelector('[data-config-page]').textContent,
        'rev=3|endpoint=https://b.example|retries=none|writable=true');
      assert.equal(latestForm.state.revision, 3);

      dispose();
      releaseOwner();
    } finally {
      await act(async () => { unmount?.(); });
      await ctx.fiber.dispose();
    }
  });
});

test('DSH Client: extended list, keyed, and chain slot helpers render and route through real SlotRegistry', async () => {
  await withDom(async ({ win, document }) => {
    const renderer = loadRenderer(win);
    const ctx = new Context();
    const app = document.createElement('main');
    document.body.append(app);
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let unmount;
    const disposers = [];
    let releaseOwner;
    try {
      let openedFile;
      disposers.push(
        registerComposerTopDockSlot(ctx, { id: 'ext-top-dock' }, ({ sessionId, input }) =>
          h('div', { 'data-slot': 'top-dock' }, `top-dock:${sessionId}:${input.phase}:${useUi().embedded}`)),
        registerComposerDockSlot(ctx, { id: 'ext-dock' }, ({ sessionId }) =>
          h('div', { 'data-slot': 'dock' }, `dock:${sessionId}:${useUi().embedded}`)),
        registerTurnTailSlot(ctx, { id: 'ext-tail' }, ({ turn, seq, openFile }) => {
          openedFile = openFile;
          return h('div', { 'data-slot': 'tail' },
            h(TurnUsageLine, { items: [{ label: 'Turn', value: `${turn.turn}#${seq}` }] }));
        }),
        registerAssistantActionSlot(ctx, { id: 'ext-action' }, ({ messageId }) =>
          h('button', { 'data-slot': 'action', type: 'button' }, messageId)),
        registerModelMenuOptionSlot(ctx, { id: 'ext-opt' }, ({ locked }) =>
          h('button', { 'data-slot': 'opt', role: 'menuitem', type: 'button' }, `locked:${locked}`)),
        registerModelMenuPaneSlot(ctx, { key: 'ext-pane' }, ({ locked }) =>
          h('div', { 'data-slot': 'pane' }, `pane:${locked}:${useUi().embedded}`)),
        registerModelsProviderCardSlot(ctx, { key: 'ext-ns' }, ({ provider, configured, keyConfigured }) =>
          h('div', { 'data-slot': 'card' }, `${provider.provider}:${configured}:${keyConfigured}:${useUi().embedded}`)),
        registerModelsFooterSlot(ctx, { id: 'ext-footer' }, () =>
          h('div', { 'data-slot': 'footer' }, `footer:${useUi().embedded}`)),
        registerPluginDetailSectionSlot(ctx, { id: 'ext-detail' }, ({ subject }) =>
          h('div', { 'data-slot': 'detail' }, `${subject.kind}:${subject.kind === 'item' ? subject.id : ''}:${useUi().embedded}`)),
        registerPluginBundleSettingsSlot(ctx, { id: 'ext-bundle-settings' }, ({ subject }) =>
          h('div', { 'data-slot': 'bundle-settings' }, `${subject.kind}:${useUi().embedded}`)),
        registerPluginBundleActivationSlot(ctx, { key: 'ext-bundle' }, ({ packageName }) =>
          h('div', { 'data-slot': 'bundle-activation' }, `${packageName}:${useUi().embedded}`)),
        registerPluginDetailBadgeSlot(ctx, { id: 'ext-badge' }, ({ subject }) =>
          h('span', { 'data-slot': 'badge' }, `${subject.kind}:${useUi().embedded}`)),
        registerPluginDetailActionsSlot(ctx, { id: 'ext-actions' }, ({ subject }) =>
          h('div', { 'data-slot': 'actions' }, `${subject.kind}:${useUi().embedded}`)),
        registerQuotaNoticeSlot(ctx, {
          select: (owner) => (owner.code === 'ACCOUNT_QUOTA' ? { tag: 'acct' } : null),
          priority: 1,
        }, ({ matched, message }) =>
          h('div', { 'data-slot': 'notice' }, `${matched.tag}:${message}`)),
      );

      ctx.provide('modules', { activeRecords: () => [], subscribeModules: () => () => {} });
      ctx.plugin(renderer);
      await settle();
      const slots = ctx.slots;
      const theme = source(makeThemeSnapshot('light', 1));
      slots.provideRoot({
        hooks: { theme },
        props: { useMobile: () => false, useMediaQuery: () => false },
      });
      const current = source({ ctx, key: 'S9', props: { sessionId: 'S9' }, hooks: {}, keyedHooks: {} });
      slots.installScope('session', {
        current, bindingSource: () => current, renderArea: () => null,
      });
      ctx.provide('theme', { getTheme: theme.getSnapshot });
      ctx.provide('uiResponsive', {});
      await settle();

      const noopStore = { get: () => undefined, source: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }) };
      releaseOwner = slots.register({
        name: 'root',
        children: {
          'conversation.input.dock': { kind: 'list', scope: 'session' },
          'conversation.composer.dock': { kind: 'list', scope: 'session' },
          'conversation.chat.turnTail': { kind: 'list', scope: 'session' },
          'conversation.chat.assistant-actions': { kind: 'list', scope: 'session' },
          'conversation.input.model.options': { kind: 'list', scope: 'session' },
          'conversation.input.model.pane': { kind: 'keyed', scope: 'session' },
          'settings.models.provider-card': { kind: 'keyed', scope: 'root' },
          'settings.models.footer': { kind: 'list', scope: 'root' },
          'plugins.detail.section': { kind: 'list', scope: 'root' },
          'plugins.bundle.settings': { kind: 'list', scope: 'root' },
          'plugins.bundle.activation': { kind: 'keyed', scope: 'root' },
          'plugins.detail.badge': { kind: 'list', scope: 'root' },
          'plugins.detail.actions': { kind: 'list', scope: 'root' },
          'shell.quota-notice': { kind: 'chain', scope: 'root' },
        },
      }, ({ renderSlot, renderSlotChain }) => h('div', null,
        renderSlot('conversation.input.dock', { session: {}, input: { draft: '', draftRev: 0, phase: 'plain' } }),
        renderSlot('conversation.composer.dock', {}),
        renderSlot('conversation.chat.turnTail', {
          turn: { turn: 7, start: undefined, end: undefined, status: 'closed', steps: [], data: noopStore },
          seq: 99,
          openFile: (p) => { openedFile = p; },
        }),
        renderSlot('conversation.chat.assistant-actions', { messageId: 'msg-1' }),
        renderSlot('conversation.input.model.options', { locked: true, dismiss: () => {}, reportFailure: () => {}, openPane: () => {} }),
        renderSlot('conversation.input.model.pane', { locked: false, dismiss: () => {}, reportFailure: () => {} }, { entryKey: 'ext-pane' }),
        renderSlot('settings.models.provider-card', {
          provider: { provider: 'demo', displayName: 'Demo', settingsNs: 'ext-ns', settingsPath: ['demo'], active: true },
          configured: true,
          keyConfigured: false,
        }, { entryKey: 'ext-ns' }),
        renderSlot('settings.models.footer', {}),
        renderSlot('plugins.detail.section', { subject: { kind: 'item', id: 'foo' } }),
        renderSlot('plugins.bundle.settings', { subject: { kind: 'item', id: 'foo' } }),
        renderSlot('plugins.bundle.activation', { packageName: 'ext-bundle', onDismiss: () => {}, onOpenDetails: () => {} }, { entryKey: 'ext-bundle' }),
        renderSlot('plugins.detail.badge', { subject: { kind: 'item', id: 'foo' } }),
        renderSlot('plugins.detail.actions', { subject: { kind: 'item', id: 'foo' } }),
        renderSlotChain('shell.quota-notice', { code: 'ACCOUNT_QUOTA', message: 'Limit reached', dismiss: () => {}, keepOpen: () => () => {} }),
        renderSlotChain('shell.quota-notice', { code: 'QUOTA', message: 'Skipped', dismiss: () => {}, keepOpen: () => () => {} }),
      ));

      await act(async () => { unmount = ctx.uiRenderer.mount(app); });
      assert.equal(app.querySelector('[data-slot="top-dock"]').textContent, 'top-dock:S9:plain:false');
      assert.equal(app.querySelector('[data-slot="dock"]').textContent, 'dock:S9:false');
      assert.equal(app.querySelector('[data-slot="tail"]').textContent, 'Turn7#99');
      assert.equal(app.querySelector('[data-slot="action"]').textContent, 'msg-1');
      assert.equal(app.querySelector('[data-slot="opt"]').textContent, 'locked:true');
      assert.equal(app.querySelector('[data-slot="pane"]').textContent, 'pane:false:true');
      assert.equal(app.querySelector('[data-slot="card"]').textContent, 'demo:true:false:true');
      assert.equal(app.querySelector('[data-slot="footer"]').textContent, 'footer:true');
      assert.equal(app.querySelector('[data-slot="detail"]').textContent, 'item:foo:true');
      assert.equal(app.querySelector('[data-slot="bundle-settings"]').textContent, 'item:true');
      assert.equal(app.querySelector('[data-slot="bundle-activation"]').textContent, 'ext-bundle:false');
      assert.equal(app.querySelector('[data-slot="badge"]').textContent, 'item:true');
      assert.equal(app.querySelector('[data-slot="actions"]').textContent, 'item:true');
      assert.equal(app.querySelectorAll('[data-slot="notice"]').length, 1);
      assert.equal(app.querySelector('[data-slot="notice"]').textContent, 'acct:Limit reached');
      assert.equal(typeof openedFile, 'function');

      await act(async () => {
        for (const dispose of disposers.splice(0).toReversed()) dispose();
        await settle();
      });
      for (const name of [
        'conversation.input.dock',
        'conversation.composer.dock',
        'conversation.chat.turnTail',
        'conversation.chat.assistant-actions',
        'conversation.input.model.options',
        'conversation.input.model.pane',
        'settings.models.provider-card',
        'settings.models.footer',
        'plugins.detail.section',
        'plugins.bundle.settings',
        'plugins.bundle.activation',
        'plugins.detail.badge',
        'plugins.detail.actions',
        'shell.quota-notice',
      ]) {
        assert.equal(slots.entries(name).length, 0, name);
      }
      releaseOwner();
      releaseOwner = undefined;
    } finally {
      for (const dispose of disposers.splice(0).toReversed()) dispose();
      releaseOwner?.();
      await act(async () => { unmount?.(); });
      await ctx.fiber.dispose();
    }
  });
});

test('DSH Client: useOptimisticSettings + commitDshConfigForm optimistic update, rollback, and retry over ConfigPageForm', async () => {
  await withDom(async ({ win, document }) => {
    const renderer = loadRenderer(win);
    const ctx = new Context();
    const app = document.createElement('main');
    document.body.append(app);
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let unmount;
    let releaseOwner;
    let dispose;
    try {
      const store = createConfigFormStore({ enabled: false, mode: 'auto' });

      function OptimisticRowPage(props) {
        const form = 'form' in props ? props.form : undefined;
        const formState = useSyncExternalStore(store.subscribe, store.getSnapshot);
        const liveForm = form ? { state: formState, mutate: form.mutate } : undefined;
        const settings = useOptimisticSettings({
          source: formState.value ?? { enabled: false, mode: 'auto' },
          revision: formState.revision,
          onCommit: (patch) => commitDshConfigForm(liveForm, patch),
        });
        const enabledError = settings.errorOf('enabled');
        return h(
          SettingsPage,
          { readOnly: !formState.writable },
          h(SettingsRow, {
            title: 'Enable provider',
            busy: settings.isPending('enabled'),
            error: enabledError instanceof Error ? enabledError.message : enabledError ? String(enabledError) : undefined,
            onRetry: () => { void settings.retry('enabled'); },
            control: h(Switch, {
              checked: settings.value.enabled,
              'aria-label': 'Enable provider',
              onChange: (next) => { void settings.setField('enabled', next); },
            }),
          }),
        );
      }

      dispose = registerProviderSettings(ctx, { id: 'opt-sec', label: 'Optimistic', rowKey: 'opt-pkg#main' }, OptimisticRowPage);
      ctx.provide('modules', { activeRecords: () => [], subscribeModules: () => () => {} });
      ctx.plugin(renderer);
      await settle();
      const slots = ctx.slots;
      const theme = source(makeThemeSnapshot('light', 1));
      slots.provideRoot({ hooks: { theme }, props: { useMobile: () => false, useMediaQuery: () => false } });
      const current = source({ ctx, key: 'S1', props: { sessionId: 'S1' }, hooks: {}, keyedHooks: {} });
      slots.installScope('session', { current, bindingSource: () => current, renderArea: () => null });
      ctx.provide('theme', { getTheme: theme.getSnapshot });
      ctx.provide('uiResponsive', {});
      await settle();

      releaseOwner = slots.register({
        name: 'root',
        children: {
          'settings.section': { kind: 'list', scope: 'root' },
          'plugins.row.config': { kind: 'keyed', scope: 'root' },
        },
      }, ({ renderSlot }) => h('div', null,
        renderSlot('plugins.row.config', { view: 'page', form: store.form }, { entryKey: 'opt-pkg#main' }),
      ));

      await act(async () => { unmount = ctx.uiRenderer.mount(app); });
      const sw = () => app.querySelector('button[role="switch"]');
      assert.equal(sw().getAttribute('aria-checked'), 'false');

      // 1. Optimistic write succeeds immediately without a Save button
      await act(async () => {
        sw().click();
        await settle();
      });
      assert.equal(sw().getAttribute('aria-checked'), 'true');
      assert.equal(store.getSnapshot().revision, 2);
      assert.equal(store.getSnapshot().value.enabled, true);
      assert.equal(app.querySelector('[role="alert"]'), null);

      // 2. Host failure rolls back only the failed switch and exposes inline alert + retry
      store.failNextWith(new Error('network timeout'));
      await act(async () => {
        sw().click();
        await settle();
      });
      assert.equal(sw().getAttribute('aria-checked'), 'true', 'failed toggle must roll back to confirmed true');
      assert.equal(store.getSnapshot().revision, 2);
      const alert = app.querySelector('[role="alert"]');
      assert.ok(alert);
      assert.match(alert.textContent, /network timeout/);

      // 3. Clicking inline Retry replays the failed patch and clears the alert
      const retryBtn = app.querySelector('.dp2-settings-row-retry');
      assert.ok(retryBtn);
      await act(async () => {
        retryBtn.click();
        await settle();
      });
      assert.equal(sw().getAttribute('aria-checked'), 'false');
      assert.equal(store.getSnapshot().revision, 3);
      assert.equal(store.getSnapshot().value.enabled, false);
      assert.equal(app.querySelector('[role="alert"]'), null);
    } finally {
      dispose?.();
      releaseOwner?.();
      await act(async () => { unmount?.(); });
      await ctx.fiber.dispose();
    }
  });
});

test('DSH Client: Menu primitives satisfy ModelSelect DOM/ARIA/focus contracts and auto-mount styles without UiRoot', async () => {
  await withDom(async ({ win, document }) => {
    const renderer = loadRenderer(win);
    const ctx = new Context();
    const app = document.createElement('main');
    document.body.append(app);
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let unmount;
    let releaseOwner;
    const disposers = [];
    const openedPanes = [];
    let selectedTier = 'fast';
    let cacheEnabled = false;

    try {
      disposers.push(
        registerModelMenuOptionSlot(ctx, { id: 'demo-acct', order: 10 }, ({ locked, openPane }) =>
          h(MenuItem, {
            label: 'Account',
            value: 'Work',
            paneKey: 'demo-acct-pane',
            disabled: locked,
            onClick: () => openPane({ key: 'demo-acct-pane', title: 'Account' }),
          }),
        ),
        registerModelMenuPaneSlot(ctx, { key: 'demo-acct-pane' }, ({ locked, dismiss }) =>
          h(
            MenuGroup,
            { label: 'Routing', sticky: true },
            h(MenuRadioItem, {
              label: 'Fast',
              checked: selectedTier === 'fast',
              disabled: locked,
              onClick: () => {
                selectedTier = 'fast';
                dismiss();
              },
            }),
            h(MenuSwitchItem, {
              label: 'Prompt cache',
              checked: cacheEnabled,
              disabled: locked,
              onCheckedChange: (next) => {
                cacheEnabled = next;
              },
            }),
            h(MenuDivider),
          ),
        ),
      );

      ctx.provide('modules', { activeRecords: () => [], subscribeModules: () => () => {} });
      ctx.plugin(renderer);
      await settle();
      const slots = ctx.slots;
      const theme = source(makeThemeSnapshot('light', 1));
      slots.provideRoot({ hooks: { theme }, props: { useMobile: () => false, useMediaQuery: () => false } });
      const current = source({ ctx, key: 'S-menu', props: { sessionId: 'S-menu' }, hooks: {}, keyedHooks: {} });
      slots.installScope('session', { current, bindingSource: () => current, renderArea: () => null });
      ctx.provide('theme', { getTheme: theme.getSnapshot });
      ctx.provide('uiResponsive', {});
      await settle();

      const controls = {
        locked: false,
        dismiss: () => {},
        reportFailure: () => {},
      };
      releaseOwner = slots.register(
        {
          name: 'root',
          children: {
            'conversation.input.model.options': { kind: 'list', scope: 'session' },
            'conversation.input.model.pane': { kind: 'keyed', scope: 'session' },
          },
        },
        ({ renderSlot }) =>
          h(
            'div',
            null,
            h(
              'div',
              { id: 'model-root-menu', role: 'menu' },
              renderSlot('conversation.input.model.options', {
                ...controls,
                openPane: (pane) => openedPanes.push(pane),
              }),
            ),
            h(
              'div',
              { id: 'model-detail-pane', role: 'group' },
              renderSlot('conversation.input.model.pane', controls, { entryKey: 'demo-acct-pane' }),
            ),
          ),
      );

      await act(async () => {
        unmount = ctx.uiRenderer.mount(app);
      });

      // 1. Stylesheet auto-mounts even though neither slot wrapped in <UiRoot>
      assert.equal(
        document.head.querySelectorAll(`style[data-dpui-style="${PROVIDER_UI_STYLE_VERSION}"]`).length,
        1,
      );
      assert.equal(app.querySelector('[data-dpui]'), null, 'no extra UiRoot wrapper div inside model menu');

      // 2. Exact DSH ModelSelect arrow-key traversal & pane focus-return queries must match
      const dshMenuSelector =
        'button[role="menuitem"]:not([disabled]), button[role="menuitemradio"]:not([disabled]), button[role="switch"]:not([disabled])';
      const rootMenu = app.querySelector('#model-root-menu');
      const rootRows = [...rootMenu.querySelectorAll(dshMenuSelector)];
      assert.equal(rootRows.length, 1);
      assert.equal(rootRows[0].dataset.modelMenuPane, 'demo-acct-pane');

      await act(async () => rootRows[0].click());
      assert.deepEqual(openedPanes, [{ key: 'demo-acct-pane', title: 'Account' }]);

      const detailPane = app.querySelector('#model-detail-pane');
      assert.ok(detailPane.querySelector('[data-menu-group] [data-menu-group-heading]'));
      const detailRows = [...detailPane.querySelectorAll(dshMenuSelector)];
      assert.deepEqual(
        detailRows.map((el) => el.getAttribute('role')),
        ['menuitemradio', 'switch'],
      );

      await act(async () => detailRows[1].click());
      assert.equal(cacheEnabled, true);
    } finally {
      for (const dispose of disposers.toReversed()) dispose();
      releaseOwner?.();
      await act(async () => {
        unmount?.();
      });
      await ctx.fiber.dispose();
      assert.equal(
        document.head.querySelectorAll(`style[data-dpui-style="${PROVIDER_UI_STYLE_VERSION}"]`).length,
        0,
        'ref-counted stylesheet cleans up completely after host teardown',
      );
    }
  });
});
