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

test('registerProviderSettings waits via two-stage ctx.inject and registers dual seats + icon + UiProvider bridge', async () => {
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
      register: (slotName, Component, options) => {
        registered.push({ slotName, Component, options });
        return () => disposed.push(`reg:${slotName}`);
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
    function DemoSettings() {
      observedUi = useUi();
      return React.createElement('div', null, 'settings-page');
    }
    function DemoSummary() {
      return React.createElement('span', null, 'summary-line');
    }
    function DemoIcon() {
      return React.createElement('svg');
    }

    const dispose = registerProviderSettings(
      fakeCtx,
      {
        id: 'demo-provider',
        order: 42,
        label: () => 'Demo Provider',
        icon: DemoIcon,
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
      registered.map((r) => r.slotName),
      [
        SETTINGS_SECTION_SLOT,
        SETTINGS_SECTION_ICON_SLOT,
        PLUGIN_BUNDLE_CONFIG_SLOT,
        PLUGIN_ROW_CONFIG_SLOT,
      ],
    );

    // Verify section entry bridges DSH standard props into UiContext
    const FakePortal = ({ children }) => React.createElement(React.Fragment, null, children);
    const SectionEntry = registered[0].Component;
    await act(async () =>
      root.render(
        React.createElement(SectionEntry, {
          useDocumentPortal: () => FakePortal,
          useDocumentViewport: () => ({ width: 1280, height: 720 }),
          useTheme: () => ({ active: { colorScheme: 'dark' } }),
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

    // Verify bundle config entry renders summary vs embedded page
    const BundleEntry = registered[2].Component;
    await act(async () => root.render(React.createElement(BundleEntry, { view: 'summary' })));
    await act(async () => root.render(React.createElement(BundleEntry, { view: 'page' })));
    assert.equal(observedUi.embedded, true);

    dispose();
    assert.ok(disposed.includes('ctx.inject'));
    assert.ok(disposed.includes(`reg:${SETTINGS_SECTION_SLOT}`));
    assert.ok(disposed.includes(`reg:${PLUGIN_BUNDLE_CONFIG_SLOT}`));
  });
});

test('registerComposerQuotaSlot registers conversation.input.right and bridges UiContext', async () => {
  await withDom(async ({ root }) => {
    const entries = [];
    const ctx = {
      slots: {
        register: (slot, Component, options) => {
          entries.push({ slot, Component, options });
          return () => undefined;
        },
      },
    };

    let observed;
    function Pill() {
      observed = useUi();
      return null;
    }

    const dispose = registerComposerQuotaSlot(ctx, { id: 'demo-quota', order: 10 }, Pill);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].slot, COMPOSER_QUOTA_SLOT);

    const Portal = ({ children }) => React.createElement(React.Fragment, null, children);
    await act(async () =>
      root.render(
        React.createElement(entries[0].Component, {
          useDocumentPortal: () => Portal,
          useDocumentViewport: () => ({ width: 900, height: 600 }),
          useTheme: () => ({ active: { colorScheme: 'light' } }),
        }),
      ),
    );
    assert.equal(observed.portal, Portal);
    assert.deepEqual(observed.viewport, { width: 900, height: 600 });
    assert.equal(observed.theme, 'light');
    dispose();
  });
});
