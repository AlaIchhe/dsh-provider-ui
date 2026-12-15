import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import {
  COMPOSER_QUOTA_SLOT,
  PLUGIN_BUNDLE_CONFIG_SLOT,
  PLUGIN_ROW_CONFIG_SLOT,
  SETTINGS_SECTION_ICON_SLOT,
  SETTINGS_SECTION_SLOT,
  registerComposerQuotaSlot,
  registerProviderSettings,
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
