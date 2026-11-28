import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  ComposerQuotaPill,
  ConfirmButton,
  DirtyBar,
  ModelList,
  Notice,
  PROVIDER_UI_STYLES,
  PROVIDER_UI_STYLE_VERSION,
  ProviderShell,
  QuotaProgressBar,
  SegmentedControl,
  SwitchRow,
  mountProviderUiStyles,
  registerComposerQuotaSlot,
  registerProviderSettings,
  resolveQuotaTone,
} from '../dist/index.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('zero vendor hardcoding in source and styles', async () => {
  const srcFiles = [
    'src/index.ts',
    'src/styles.ts',
    'src/portal.ts',
    'src/slots.ts',
    'src/types.ts',
    'src/components/Primitives.tsx',
    'src/components/ProviderShell.tsx',
    'src/components/ModelList.tsx',
    'src/components/Quota.tsx',
  ];
  const forbidden = /\b(qwenwork|hduhelp|antigravity)\b/i;
  for (const rel of srcFiles) {
    const content = await fs.readFile(path.join(rootDir, rel), 'utf8');
    assert.equal(forbidden.test(content), false, `${rel} must not hardcode vendor names`);
  }
});

test('styles exclusively reference DSH --dsw-alias-* tokens', () => {
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-bg-layer-1/);
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-brand-primary/);
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-state-error-primary/);
  assert.match(PROVIDER_UI_STYLES, new RegExp(`data-dpui="${PROVIDER_UI_STYLE_VERSION}"`));
});

test('mountProviderUiStyles is reference-counted and idempotent', () => {
  const children = [];
  const makeEl = () => {
    const attrs = new Map();
    const el = {
      textContent: '',
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      remove: () => {
        const idx = children.indexOf(el);
        if (idx !== -1) children.splice(idx, 1);
      },
    };
    return el;
  };
  const fakeDoc = {
    head: {
      querySelector: () => children[0] ?? null,
      appendChild: (el) => {
        children.push(el);
        return el;
      },
    },
    createElement: () => makeEl(),
  };

  const prev = globalThis.document;
  globalThis.document = fakeDoc;
  try {
    const d1 = mountProviderUiStyles();
    const d2 = mountProviderUiStyles();
    assert.equal(children.length, 1);
    assert.equal(children[0].getAttribute('data-dpui-refs'), '2');

    d1();
    assert.equal(children.length, 1);
    assert.equal(children[0].getAttribute('data-dpui-refs'), '1');

    d2();
    assert.equal(children.length, 0);
  } finally {
    globalThis.document = prev;
  }
});

test('renders core shell, tabs, model list, controls, and composer pill without DOM', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      ProviderShell,
      {
        title: 'Example Provider',
        subtitle: 'Unified UI test',
        headerExtra: React.createElement(SegmentedControl, {
          options: [
            { value: 'a', label: 'Region A' },
            { value: 'b', label: 'Region B' },
          ],
          value: 'a',
          onChange: () => {},
        }),
        tabs: [
          {
            id: 'models',
            label: 'Models',
            content: React.createElement(
              React.Fragment,
              null,
              React.createElement(Notice, { kind: 'ok' }, 'Ready'),
              React.createElement(ModelList, {
                items: [
                  { id: 'm1', name: 'Model One', group: 'Alpha', enabled: true, badges: [{ label: 'Default' }] },
                  { id: 'm2', name: 'Model Two', group: 'Beta', enabled: false },
                ],
                onToggle: () => {},
              }),
              React.createElement(SwitchRow, {
                label: 'Auto retry',
                checked: true,
                onChange: () => {},
              }),
              React.createElement(DirtyBar, {
                dirty: true,
                saveLabel: 'Save',
                discardLabel: 'Discard',
                onSave: () => {},
                onDiscard: () => {},
              }),
              React.createElement(Button, { variant: 'primary' }, 'Primary'),
              React.createElement(ConfirmButton, {
                label: 'Delete',
                confirmLabel: 'Confirm Delete',
                onConfirm: () => {},
              }),
            ),
          },
        ],
      },
    ),
  );

  assert.match(html, /data-dpui="v1"/);
  assert.match(html, /Example Provider/);
  assert.match(html, /Model One/);
  assert.match(html, /role="switch"/);
  assert.match(html, /role="tablist"/);

  const pillHtml = renderToStaticMarkup(
    React.createElement(
      ComposerQuotaPill,
      {
        label: 'Quota',
        value: '82%',
        ariaLabel: 'Quota 82%',
        tone: resolveQuotaTone(82),
        miniBars: [{ pct: 82, label: '5h' }],
        popoverTitle: 'Usage',
      },
      React.createElement(QuotaProgressBar, { pct: 82, label: '5h' }),
    ),
  );
  assert.match(pillHtml, /dpui-pill/);
  assert.match(pillHtml, /82%/);
  assert.match(pillHtml, /role="progressbar"/);
});

test('slot helpers register into canonical settings.section and conversation.input.right', () => {
  const registered = [];
  const ctx = {
    effect(fn) {
      return fn();
    },
    slots: {
      inject(_name, factory) {
        return factory();
      },
      register(meta, component) {
        registered.push({ meta, component });
        return () => {};
      },
    },
  };

  const Comp = () => null;
  registerProviderSettings(ctx, { id: 'demo', order: 40, label: () => 'Demo' }, Comp);
  registerComposerQuotaSlot(ctx, { id: 'demo-quota', order: 10 }, Comp);

  assert.equal(registered.length, 2);
  assert.equal(registered[0].meta.name, 'settings.section');
  assert.equal(registered[1].meta.name, 'conversation.input.right');
});
