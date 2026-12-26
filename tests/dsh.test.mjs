import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import {
  ASSISTANT_ACTIONS_SLOT,
  COMPOSER_DOCK_SLOT,
  COMPOSER_QUOTA_SLOT,
  COMPOSER_TOP_DOCK_SLOT,
  MODEL_MENU_OPTIONS_SLOT,
  MODEL_MENU_PANE_SLOT,
  MODELS_FOOTER_SLOT,
  MODELS_PROVIDER_CARD_SLOT,
  PLUGIN_BUNDLE_ACTIVATION_SLOT,
  PLUGIN_BUNDLE_CONFIG_SLOT,
  PLUGIN_BUNDLE_SETTINGS_SLOT,
  PLUGIN_DETAIL_ACTIONS_SLOT,
  PLUGIN_DETAIL_BADGE_SLOT,
  PLUGIN_DETAIL_SECTION_SLOT,
  PLUGIN_ROW_CONFIG_SLOT,
  QUOTA_NOTICE_SLOT,
  SETTINGS_SECTION_ICON_SLOT,
  SETTINGS_SECTION_SLOT,
  TURN_TAIL_DATA_KEY,
  TURN_TAIL_SLOT,
  commitDshConfigForm,
  readTurnTailData,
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
  toDshSettingsPathOps,
} from '../dist/adapters/dsh/index.js';
import { useUi } from '../dist/context/index.js';
import { withDom } from './dom.mjs';

function createThemeSnapshot(colorScheme) {
  const active = { id: colorScheme, colorScheme, tokens: {} };
  return {
    preference: colorScheme,
    fontSizes: { text: 14, code: 11, terminal: 13 },
    fontFamilies: { text: '', code: '', terminal: '' },
    active,
    themes: [active],
    revision: 1,
  };
}

function createSelectorHook(snapshot) {
  return (selector) => {
    assert.equal(typeof selector, 'function', 'DSH 0.3 useTheme must be called with a selector function');
    return selector(snapshot);
  };
}

function createFakeHost() {
  const registered = [];
  const events = [];
  let triggerReady;
  let teardownScope;
  let injectedDeps;

  const fakeSlots = {
    inject: (slotName, cb) => {
      events.push(`inject:start:${slotName}`);
      const inner = cb();
      return () => {
        inner?.();
        events.push(`inject:end:${slotName}`);
      };
    },
    register: (options, Component) => {
      assert.equal(typeof options, 'object');
      assert.equal(typeof options.name, 'string');
      assert.equal(typeof Component, 'function');
      registered.push({ options, Component });
      events.push(`reg:start:${options.name}`);
      return () => events.push(`reg:end:${options.name}`);
    },
  };

  const fakeCtx = {
    inject: (deps, cb) => {
      injectedDeps = deps;
      triggerReady = () => {
        teardownScope = cb({ slots: fakeSlots });
      };
      return {
        dispose: () => {
          const cleanup = teardownScope;
          teardownScope = undefined;
          cleanup?.();
          events.push('ctx.inject:dispose');
        },
      };
    },
  };

  return {
    fakeCtx,
    fakeSlots,
    registered,
    events,
    getInjectedDeps: () => injectedDeps,
    triggerReady: () => triggerReady?.(),
  };
}

function makeStandardProps(Portal, colorScheme = 'dark', isMobile = false) {
  return {
    useDocumentPortal: () => Portal,
    useDocumentViewport: () => ({ width: 1280, height: 720 }),
    useTheme: createSelectorHook(createThemeSnapshot(colorScheme)),
    useMobile: () => isMobile,
    useMediaQuery: () => false,
  };
}

test('registerProviderSettings waits on slots/theme/uiResponsive, registers DSH 0.3 seats, and respects bundle vs row summary semantics', async () => {
  await withDom(async ({ root, container }) => {
    const host = createFakeHost();

    let observedUi;
    let observedSummaryUi;
    let observedPageProps;
    function DemoSettings(props) {
      observedUi = useUi();
      observedPageProps = props;
      return React.createElement('div', null, 'settings-page');
    }
    function DemoSummary() {
      observedSummaryUi = useUi();
      return React.createElement('span', null, 'summary-line');
    }
    function DemoIcon({ size, active }) {
      return React.createElement('svg', { 'data-size': size, 'data-active': String(active) });
    }

    const injectFactory = () => ({ extra: true });
    const dispose = registerProviderSettings(
      host.fakeCtx,
      {
        id: 'demo-provider',
        order: 42,
        label: () => 'Demo Provider',
        icon: DemoIcon,
        locale: 'settings.demo',
        priority: 5,
        inject: injectFactory,
        bundleKey: 'dsh-demo-provider',
        rowKey: 'dsh-demo-provider#main',
        summary: DemoSummary,
        messages: () => ({ save: '保存' }),
      },
      DemoSettings,
    );

    assert.deepEqual(host.getInjectedDeps(), ['slots', 'theme', 'uiResponsive']);
    assert.equal(host.registered.length, 0);

    host.triggerReady();

    assert.deepEqual(
      host.registered.map((r) => r.options.name),
      [
        SETTINGS_SECTION_SLOT,
        SETTINGS_SECTION_ICON_SLOT,
        PLUGIN_BUNDLE_CONFIG_SLOT,
        PLUGIN_ROW_CONFIG_SLOT,
      ],
    );

    // Exact DSH 0.3 list vs keyed slot registration options
    assert.equal(host.registered[0].options.id, 'demo-provider');
    assert.equal(host.registered[0].options.order, 42);
    assert.equal(host.registered[0].options.locale, 'settings.demo');
    assert.equal(host.registered[0].options.priority, 5);
    assert.equal(host.registered[0].options.inject, injectFactory);
    assert.equal(host.registered[0].options.key, undefined);

    assert.equal(host.registered[1].options.id, 'demo-provider');
    assert.equal(host.registered[1].options.priority, 5);
    assert.equal(host.registered[1].options.inject, undefined);

    assert.equal(host.registered[2].options.key, 'dsh-demo-provider');
    assert.equal(host.registered[2].options.id, undefined);
    assert.equal(host.registered[2].options.locale, 'settings.demo');
    assert.equal(host.registered[2].options.inject, injectFactory);

    assert.equal(host.registered[3].options.key, 'dsh-demo-provider#main');
    assert.equal(host.registered[3].options.id, undefined);
    assert.equal(host.registered[3].options.inject, injectFactory);

    const FakePortal = ({ children }) => React.createElement(React.Fragment, null, children);
    let closed = 0;

    // 1. settings.section bridges standard props and close into non-embedded UiContext
    const SectionEntry = host.registered[0].Component;
    await act(async () =>
      root.render(
        React.createElement(SectionEntry, {
          ...makeStandardProps(FakePortal, 'dark', true),
          close: () => { closed += 1; },
        }),
      ),
    );
    assert.equal(observedUi.portal, FakePortal);
    assert.deepEqual(observedUi.viewport, { width: 1280, height: 720 });
    assert.equal(observedUi.theme, 'dark');
    assert.equal(observedUi.isMobile, true);
    assert.equal(observedUi.embedded, false);
    assert.equal(observedUi.messages.save, '保存');
    observedUi.close();
    assert.equal(closed, 1);

    // 2. plugins.bundle.config renders ONLY page; summary returns null without invoking DemoSummary
    const BundleEntry = host.registered[2].Component;
    await act(async () =>
      root.render(
        React.createElement(BundleEntry, {
          ...makeStandardProps(FakePortal, 'light'),
          view: 'summary',
        }),
      ),
    );
    assert.equal(observedSummaryUi, undefined);
    assert.equal(container.textContent, '');

    await act(async () =>
      root.render(
        React.createElement(BundleEntry, {
          ...makeStandardProps(FakePortal, 'dark'),
          view: 'page',
        }),
      ),
    );
    assert.equal(observedUi.embedded, true);
    assert.equal(observedUi.theme, 'dark');
    assert.equal(observedUi.close, undefined);
    assert.equal(observedPageProps.view, 'page');

    // 3. plugins.row.config renders both summary and embedded page views
    const RowEntry = host.registered[3].Component;
    await act(async () =>
      root.render(
        React.createElement(RowEntry, {
          ...makeStandardProps(FakePortal, 'light'),
          view: 'summary',
        }),
      ),
    );
    assert.equal(observedSummaryUi.embedded, true);
    assert.equal(observedSummaryUi.theme, 'light');
    assert.equal(observedSummaryUi.messages.save, '保存');
    assert.equal(container.textContent, 'summary-line');

    // 4. Disposing cleans up in reverse registration order; double dispose is idempotent
    host.events.length = 0;
    dispose();
    assert.deepEqual(host.events, [
      `reg:end:${PLUGIN_ROW_CONFIG_SLOT}`,
      `inject:end:${PLUGIN_ROW_CONFIG_SLOT}`,
      `reg:end:${PLUGIN_BUNDLE_CONFIG_SLOT}`,
      `inject:end:${PLUGIN_BUNDLE_CONFIG_SLOT}`,
      `reg:end:${SETTINGS_SECTION_ICON_SLOT}`,
      `inject:end:${SETTINGS_SECTION_ICON_SLOT}`,
      `reg:end:${SETTINGS_SECTION_SLOT}`,
      `inject:end:${SETTINGS_SECTION_SLOT}`,
      'ctx.inject:dispose',
    ]);
    host.events.length = 0;
    dispose();
    assert.deepEqual(host.events, ['ctx.inject:dispose']);
  });
});

test('registerProviderSettings rolls back earlier registrations if a later slots.inject throws', () => {
  const events = [];
  let triggerReady;
  const ctx = {
    inject: (_deps, cb) => {
      triggerReady = () => cb({
        slots: {
          inject: (name, install) => {
            if (name === PLUGIN_BUNDLE_CONFIG_SLOT) throw new Error('boom');
            const release = install();
            return () => {
              release();
              events.push(`inject:end:${name}`);
            };
          },
          register: (options) => {
            events.push(`reg:start:${options.name}`);
            return () => events.push(`reg:end:${options.name}`);
          },
        },
      });
      return { dispose: () => undefined };
    },
  };

  registerProviderSettings(
    ctx,
    {
      id: 'rollback-provider',
      label: 'Rollback',
      icon: () => null,
      bundleKey: 'pkg-rollback',
    },
    () => null,
  );

  assert.throws(() => triggerReady(), /boom/);
  assert.deepEqual(events, [
    `reg:start:${SETTINGS_SECTION_SLOT}`,
    `reg:start:${SETTINGS_SECTION_ICON_SLOT}`,
    `reg:end:${SETTINGS_SECTION_ICON_SLOT}`,
    `inject:end:${SETTINGS_SECTION_ICON_SLOT}`,
    `reg:end:${SETTINGS_SECTION_SLOT}`,
    `inject:end:${SETTINGS_SECTION_SLOT}`,
  ]);
});

test('registerComposerQuotaSlot registers conversation.input.right with session inject and theme override', async () => {
  await withDom(async ({ root }) => {
    const host = createFakeHost();

    let observed;
    let observedProps;
    function Pill(props) {
      observed = useUi();
      observedProps = props;
      return null;
    }

    const injectSession = (sessionId) => ({ scopedSession: sessionId });
    const dispose = registerComposerQuotaSlot(
      host.fakeCtx,
      {
        id: 'demo-quota',
        order: 10,
        label: 'Quota',
        locale: 'quota.demo',
        inject: injectSession,
        theme: 'dark',
      },
      Pill,
    );

    assert.deepEqual(host.getInjectedDeps(), ['slots', 'theme', 'uiResponsive']);
    host.triggerReady();

    assert.equal(host.registered.length, 1);
    assert.equal(host.registered[0].options.name, COMPOSER_QUOTA_SLOT);
    assert.equal(host.registered[0].options.id, 'demo-quota');
    assert.equal(host.registered[0].options.order, 10);
    assert.equal(host.registered[0].options.label, 'Quota');
    assert.equal(host.registered[0].options.locale, 'quota.demo');
    assert.equal(host.registered[0].options.inject, injectSession);

    const Portal = ({ children }) => React.createElement(React.Fragment, null, children);
    await act(async () =>
      root.render(
        React.createElement(host.registered[0].Component, {
          ...makeStandardProps(Portal, 'light', false),
          sessionId: 'sess-42',
        }),
      ),
    );
    assert.equal(observed.portal, Portal);
    assert.deepEqual(observed.viewport, { width: 1280, height: 720 });
    assert.equal(observed.theme, 'dark');
    assert.equal(observed.embedded, false);
    assert.equal(observedProps.sessionId, 'sess-42');

    dispose();
  });
});

test('all new DSH 0.3 list, keyed, and chain slot helpers bridge UiProvider and preserve metadata', async () => {
  await withDom(async ({ root }) => {
    const Portal = ({ children }) => React.createElement(React.Fragment, null, children);
    const rootInject = () => ({ fromRoot: true });
    const sessionInject = (sessionId) => ({ fromSession: sessionId });

    const cases = [
      {
        slot: COMPOSER_DOCK_SLOT,
        expectedEmbedded: false,
        kind: 'list',
        register: (ctx, Comp) => registerComposerDockSlot(ctx, { id: 'dock', order: 5, label: 'Dock', inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-1' },
      },
      {
        slot: TURN_TAIL_SLOT,
        expectedEmbedded: false,
        kind: 'list',
        register: (ctx, Comp) => registerTurnTailSlot(ctx, { id: 'tail', order: 10, inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-2', turn: { turn: 1, start: undefined, end: undefined, status: 'closed', steps: [], data: { get: () => undefined, source: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }) } }, seq: 42, openFile: () => {} },
      },
      {
        slot: ASSISTANT_ACTIONS_SLOT,
        expectedEmbedded: false,
        kind: 'list',
        register: (ctx, Comp) => registerAssistantActionSlot(ctx, { id: 'act', order: 20, inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-3', messageId: 'm-1' },
      },
      {
        slot: MODEL_MENU_OPTIONS_SLOT,
        expectedEmbedded: false,
        kind: 'list',
        register: (ctx, Comp) => registerModelMenuOptionSlot(ctx, { id: 'opt', order: 1, inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-4', locked: false, dismiss: () => {}, reportFailure: () => {}, openPane: () => {} },
      },
      {
        slot: MODEL_MENU_PANE_SLOT,
        expectedEmbedded: true,
        kind: 'keyed',
        register: (ctx, Comp) => registerModelMenuPaneSlot(ctx, { key: 'demo-pane', inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-5', locked: false, dismiss: () => {}, reportFailure: () => {} },
      },
      {
        slot: MODELS_PROVIDER_CARD_SLOT,
        expectedEmbedded: true,
        kind: 'keyed',
        register: (ctx, Comp) => registerModelsProviderCardSlot(ctx, { key: 'demo-ns', inject: rootInject }, Comp),
        extraProps: { provider: { provider: 'p1', displayName: 'P1', settingsNs: 'demo-ns', settingsPath: ['p1'], active: true }, configured: true, keyConfigured: true },
      },
      {
        slot: MODELS_FOOTER_SLOT,
        expectedEmbedded: true,
        kind: 'list',
        register: (ctx, Comp) => registerModelsFooterSlot(ctx, { id: 'footer', order: 3, inject: rootInject }, Comp),
        extraProps: {},
      },
      {
        slot: PLUGIN_DETAIL_SECTION_SLOT,
        expectedEmbedded: true,
        kind: 'list',
        register: (ctx, Comp) => registerPluginDetailSectionSlot(ctx, { id: 'detail', order: 9, inject: rootInject }, Comp),
        extraProps: { subject: { kind: 'item', id: 'demo' } },
      },
      {
        slot: PLUGIN_BUNDLE_SETTINGS_SLOT,
        expectedEmbedded: true,
        kind: 'list',
        register: (ctx, Comp) => registerPluginBundleSettingsSlot(ctx, { id: 'bundle-settings', order: 4, inject: rootInject }, Comp),
        extraProps: { subject: { kind: 'item', id: 'demo' } },
      },
      {
        slot: PLUGIN_BUNDLE_ACTIVATION_SLOT,
        expectedEmbedded: false,
        kind: 'keyed',
        register: (ctx, Comp) => registerPluginBundleActivationSlot(ctx, { key: 'demo-bundle', inject: rootInject }, Comp),
        extraProps: { packageName: 'demo-bundle', onDismiss: () => {}, onOpenDetails: () => {} },
      },
      {
        slot: PLUGIN_DETAIL_BADGE_SLOT,
        expectedEmbedded: true,
        kind: 'list',
        register: (ctx, Comp) => registerPluginDetailBadgeSlot(ctx, { id: 'badge', order: 2, inject: rootInject }, Comp),
        extraProps: { subject: { kind: 'item', id: 'demo' } },
      },
      {
        slot: PLUGIN_DETAIL_ACTIONS_SLOT,
        expectedEmbedded: true,
        kind: 'list',
        register: (ctx, Comp) => registerPluginDetailActionsSlot(ctx, { id: 'actions', order: 1, inject: rootInject }, Comp),
        extraProps: { subject: { kind: 'item', id: 'demo' } },
      },
      {
        slot: COMPOSER_TOP_DOCK_SLOT,
        expectedEmbedded: false,
        kind: 'list',
        register: (ctx, Comp) => registerComposerTopDockSlot(ctx, { id: 'top-dock', order: 5, inject: sessionInject }, Comp),
        extraProps: { sessionId: 's-6', session: {}, input: { draft: '', draftRev: 0, phase: 'plain' } },
      },
      {
        slot: QUOTA_NOTICE_SLOT,
        expectedEmbedded: false,
        kind: 'chain',
        register: (ctx, Comp) => registerQuotaNoticeSlot(ctx, {
          select: (owner) => (owner.code === 'QUOTA' ? { tag: 'handled' } : null),
          priority: 2,
          inject: rootInject,
        }, Comp),
        extraProps: { code: 'QUOTA', message: 'Quota exceeded', dismiss: () => {}, keepOpen: () => () => {}, matched: { tag: 'handled' } },
      },
    ];

    for (const c of cases) {
      const host = createFakeHost();
      let observedUi;
      let observedProps;
      const dispose = c.register(host.fakeCtx, (props) => {
        observedUi = useUi();
        observedProps = props;
        return null;
      });
      host.triggerReady();

      assert.equal(host.registered.length, 1, c.slot);
      const reg = host.registered[0];
      assert.equal(reg.options.name, c.slot);
      if (c.kind === 'list') assert.equal(typeof reg.options.id, 'string', c.slot);
      if (c.kind === 'keyed') assert.equal(typeof reg.options.key, 'string', c.slot);
      if (c.kind === 'chain') {
        assert.equal(typeof reg.options.select, 'function', c.slot);
        assert.deepEqual(reg.options.select({ code: 'QUOTA', message: '', dismiss: () => {}, keepOpen: () => () => {} }), { tag: 'handled' });
        assert.equal(reg.options.select({ code: 'ACCOUNT_QUOTA', message: '', dismiss: () => {}, keepOpen: () => () => {} }), null);
      }

      await act(async () =>
        root.render(React.createElement(reg.Component, { ...makeStandardProps(Portal, 'dark', true), ...c.extraProps })),
      );
      assert.equal(observedUi.portal, Portal, c.slot);
      assert.equal(observedUi.theme, 'dark', c.slot);
      assert.equal(observedUi.isMobile, true, c.slot);
      assert.equal(observedUi.embedded, c.expectedEmbedded, c.slot);
      assert.ok(observedProps, c.slot);

      dispose();
      assert.ok(host.events.includes(`reg:end:${c.slot}`), c.slot);
      assert.ok(host.events.includes(`inject:end:${c.slot}`), c.slot);
    }
  });
});

test('readTurnTailData reads built-in turn-tail data safely without ConversationTurnDataMap augmentation', () => {
  const sample = {
    turn: 3,
    seq: 42,
    time: 123456,
    closing: null,
    branchUnavailable: false,
    tokenUsage: {
      uncachedInputTokens: 100,
      outputTokens: 25,
      totalTokens: 125,
      routes: [{ provider: 'demo', model: 'm1' }],
    },
  };
  const seenKeys = [];
  const turn = {
    turn: 3,
    start: undefined,
    end: undefined,
    status: 'closed',
    steps: [],
    data: {
      get: (key) => {
        seenKeys.push(key);
        return key === TURN_TAIL_DATA_KEY ? sample : undefined;
      },
      source: () => ({ getSnapshot: () => undefined, subscribe: () => () => {} }),
    },
  };
  assert.deepEqual(readTurnTailData(turn), sample);
  assert.deepEqual(seenKeys, ['turn-tail']);
  assert.equal(readTurnTailData({ ...turn, data: { get: () => undefined, source: turn.data.source } }), undefined);
  assert.equal(readTurnTailData({ ...turn, data: undefined }), undefined);
});

test('toDshSettingsPathOps and commitDshConfigForm map patches to DSH path ops and respect writable/revision', async () => {
  assert.deepEqual(
    toDshSettingsPathOps({ enabled: true, customUrl: undefined }, { prefix: ['provider'] }),
    [
      { op: 'set', path: ['provider', 'enabled'], value: true },
      { op: 'unset', path: ['provider', 'customUrl'] },
    ],
  );

  assert.equal(await commitDshConfigForm(undefined, { enabled: true }), false);
  assert.equal(
    await commitDshConfigForm(
      {
        state: { status: 'ready', value: { enabled: false }, base: {}, user: {}, revision: 3, writable: false },
        mutate: async () => { throw new Error('must not call mutate when read-only'); },
      },
      { enabled: true },
    ),
    false,
  );

  const calls = [];
  const form = {
    state: { status: 'ready', value: { enabled: false, customUrl: 'https://a' }, base: {}, user: {}, revision: 7, writable: true },
    mutate: async (ops, expectedRevision) => {
      calls.push({ ops, expectedRevision });
      return true;
    },
  };
  assert.equal(await commitDshConfigForm(form, {}), true);
  assert.equal(calls.length, 0);

  assert.equal(await commitDshConfigForm(form, { enabled: true, customUrl: undefined }), true);
  assert.deepEqual(calls, [
    {
      ops: [
        { op: 'set', path: ['enabled'], value: true },
        { op: 'unset', path: ['customUrl'] },
      ],
      expectedRevision: 7,
    },
  ]);
});

test('bridge keeps UiProvider context stable across re-renders and forwards uiLocale separately from slot locale', async () => {
  await withDom(async ({ root }) => {
    const host = createFakeHost();
    const contexts = [];
    const stableClose = () => {};
    const Portal = ({ children }) => React.createElement(React.Fragment, null, children);
    const viewport = { width: 1200, height: 800 };
    const useDocumentPortal = () => Portal;
    const useDocumentViewport = () => viewport;
    const useTheme = createSelectorHook(createThemeSnapshot('light'));
    const useMobile = () => false;
    const useMediaQuery = () => false;

    function Observer() {
      contexts.push(useUi());
      return null;
    }

    const dispose = registerProviderSettings(
      host.fakeCtx,
      {
        id: 'stable-ctx',
        label: 'Stable',
        locale: 'provider.ns',
        uiLocale: 'zh-CN',
        messages: () => ({ retry: '再试一次' }),
      },
      Observer,
    );

    try {
      host.triggerReady();
      const entry = host.registered.find((r) => r.options.name === SETTINGS_SECTION_SLOT);
      assert.equal(entry.options.locale, 'provider.ns');
      const slotProps = {
        close: stableClose,
        useDocumentPortal,
        useDocumentViewport,
        useTheme,
        useMobile,
        useMediaQuery,
      };
      await act(async () => { root.render(React.createElement(entry.Component, slotProps)); });
      await act(async () => { root.render(React.createElement(entry.Component, { ...slotProps })); });

      assert.equal(contexts.length, 2);
      assert.equal(contexts[0].locale, 'zh-CN');
      assert.equal(contexts[0].messages.retry, '再试一次');
      assert.equal(contexts[0].messages.save, '保存');
      assert.equal(contexts[0].close, stableClose);
      assert.equal(contexts[0], contexts[1], 'UiContext value must remain referentially stable when inputs are unchanged');
    } finally {
      dispose();
    }
  });
});
