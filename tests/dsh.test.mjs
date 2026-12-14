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

function createSelectorHook(snapshot) {
  return (selector) => {
    assert.equal(typeof selector, 'function', 'DSH 0.3 useTheme must be called with a selector function');
    return selector(snapshot);
  };
}

test('registerProviderSettings waits via two-stage ctx.inject and registers DSH 0.3 dual seats + icon + UiProvider bridge', async () => {
  await withDom(async ({ root }) => {
    const registered = [];
    const disposed = [];
    let triggerSlotsReady;

    const fakeSlots = {
      inject: (slotName, cb) => {
        const inner = cb();
        return () => {
          inner?.();
          disposed.push(`inject:${slotName}`);
        };
      },
      register: (options, Component) => {
        assert.equal(typeof options, 'object');
        assert.equal(typeof options.name, 'string');
        assert.equal(typeof Component, 'function');
        registered.push({ options, Component });
        return () => disposed.push(`reg:${options.name}`);
      },
    };

    const fakeCtx = {
      inject: (deps, cb) => {
        assert.deepEqual(deps, ['slots']);
        let scopeDispose;
        triggerSlotsReady = () => {
          scopeDispose = cb({ slots: fakeSlots });
        };
        return () => {
          scopeDispose?.();
          disposed.push('ctx.inject');
        };
      },
    };

    let observedUi;
    let observedSummaryUi;
    function DemoSettings() {
      observedUi = useUi();
      return React.createElement('div', null, 'settings-page');
    }
    function DemoSummary() {
      observedSummaryUi = useUi();
      return React.createElement('span', null, 'summary-line');
    }
    function DemoIcon() {
      return React.createElement('svg');
    }

    const injectFactory = () => ({ extra: true });
    const dispose = registerProviderSettings(
      fakeCtx,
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

    // Nothing registered until slots service activates
    assert.equal(registered.length, 0);
    triggerSlotsReady();

    assert.deepEqual(
      registered.map((r) => r.options.name),
      [
        SETTINGS_SECTION_SLOT,
        SETTINGS_SECTION_ICON_SLOT,
        PLUGIN_BUNDLE_CONFIG_SLOT,
        PLUGIN_ROW_CONFIG_SLOT,
      ],
    );

    // Verify exact DSH 0.3 list vs keyed slot registration options
    assert.equal(registered[0].options.id, 'demo-provider');
    assert.equal(registered[0].options.order, 42);
    assert.equal(registered[0].options.locale, 'settings.demo');
    assert.equal(registered[0].options.priority, 5);
    assert.equal(registered[0].options.inject, injectFactory);
    assert.equal(registered[0].options.key, undefined);

    assert.equal(registered[1].options.id, 'demo-provider');
    assert.equal(registered[1].options.priority, 5);

    assert.equal(registered[2].options.key, 'dsh-demo-provider');
    assert.equal(registered[2].options.id, undefined);
    assert.equal(registered[2].options.locale, 'settings.demo');
    assert.equal(registered[2].options.inject, injectFactory);

    assert.equal(registered[3].options.key, 'dsh-demo-provider#main');
    assert.equal(registered[3].options.id, undefined);

    // Verify section entry bridges DSH 0.3 standard props (including selector-based useTheme) into UiContext
    const FakePortal = ({ children }) => React.createElement(React.Fragment, null, children);
    const SectionEntry = registered[0].Component;
    await act(async () =>
      root.render(
        React.createElement(SectionEntry, {
          useDocumentPortal: () => FakePortal,
          useDocumentViewport: () => ({ width: 1280, height: 720 }),
          useTheme: createSelectorHook({ active: { colorScheme: 'dark' } }),
          useMobile: () => true,
          close: () => undefined,
        }),
      ),
    );
    assert.equal(observedUi.portal, FakePortal);
    assert.deepEqual(observedUi.viewport, { width: 1280, height: 720 });
    assert.equal(observedUi.theme, 'dark');
    assert.equal(observedUi.isMobile, true);
    assert.equal(observedUi.embedded, false);
    assert.equal(observedUi.messages.save, '保存');

    // Verify bundle config entry bridges UiContext for both summary and embedded page views
    const BundleEntry = registered[2].Component;
    await act(async () =>
      root.render(
        React.createElement(BundleEntry, {
          view: 'summary',
          useTheme: createSelectorHook({ active: { colorScheme: 'light' } }),
        }),
      ),
    );
    assert.equal(observedSummaryUi.embedded, true);
    assert.equal(observedSummaryUi.theme, 'light');
    assert.equal(observedSummaryUi.messages.save, '保存');

    await act(async () =>
      root.render(
        React.createElement(BundleEntry, {
          view: 'page',
          useTheme: createSelectorHook({ active: { colorScheme: 'dark' } }),
        }),
      ),
    );
    assert.equal(observedUi.embedded, true);
    assert.equal(observedUi.theme, 'dark');

    dispose();
    assert.ok(disposed.includes('ctx.inject'));
    assert.ok(disposed.includes(`reg:${SETTINGS_SECTION_SLOT}`));
    assert.ok(disposed.includes(`reg:${PLUGIN_BUNDLE_CONFIG_SLOT}`));
  });
});

test('registerComposerQuotaSlot registers DSH 0.3 conversation.input.right and bridges selector + zero-arg useTheme', async () => {
  await withDom(async ({ root }) => {
    const entries = [];
    const ctx = {
      slots: {
        register: (options, Component) => {
          assert.equal(typeof options, 'object');
          entries.push({ options, Component });
          return () => undefined;
        },
      },
    };

    let observed;
    function Pill() {
      observed = useUi();
      return null;
    }

    const dispose = registerComposerQuotaSlot(
      ctx,
      { id: 'demo-quota', order: 10, label: 'Quota', locale: 'quota.demo' },
      Pill,
    );
    assert.equal(entries.length, 1);
    assert.equal(entries[0].options.name, COMPOSER_QUOTA_SLOT);
    assert.equal(entries[0].options.id, 'demo-quota');
    assert.equal(entries[0].options.order, 10);
    assert.equal(entries[0].options.label, 'Quota');
    assert.equal(entries[0].options.locale, 'quota.demo');

    const Portal = ({ children }) => React.createElement(React.Fragment, null, children);
    await act(async () =>
      root.render(
        React.createElement(entries[0].Component, {
          useDocumentPortal: () => Portal,
          useDocumentViewport: () => ({ width: 900, height: 600 }),
          useTheme: createSelectorHook({ active: { colorScheme: 'light' } }),
        }),
      ),
    );
    assert.equal(observed.portal, Portal);
    assert.deepEqual(observed.viewport, { width: 900, height: 600 });
    assert.equal(observed.theme, 'light');

    // Defensive fallback: zero-arg mock returning a ThemeSnapshot object still resolves cleanly
    await act(async () =>
      root.render(
        React.createElement(entries[0].Component, {
          useDocumentPortal: () => Portal,
          useDocumentViewport: () => ({ width: 900, height: 600 }),
          useTheme: () => ({ active: { colorScheme: 'dark' } }),
        }),
      ),
    );
    assert.equal(observed.theme, 'dark');
    dispose();
  });
});
