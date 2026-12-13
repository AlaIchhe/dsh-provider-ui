import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  Card,
  Chip,
  CodeBlock,
  ComposerQuotaPill,
  ConfirmButton,
  DirtyBar,
  Field,
  Grid,
  KeyValueRow,
  ModelList,
  Notice,
  PROVIDER_UI_STYLES,
  PROVIDER_UI_STYLE_REVISION,
  PROVIDER_UI_STYLE_VERSION,
  ProviderShell,
  QuotaProgressBar,
  Row,
  SETTINGS_SECTION_ICON_SLOT,
  SETTINGS_SECTION_SLOT,
  COMPOSER_QUOTA_SLOT,
  SecretInput,
  SegmentedControl,
  Select,
  Switch,
  SwitchRow,
  TextInput,
  Textarea,
  computePopoverPosition,
  mountProviderUiStyles,
  registerComposerQuotaSlot,
  registerProviderSettings,
  resolveQuotaTone,
} from '../dist/index.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let cachedReactDom;

async function withDom(fn) {
  const win = new Window({ url: 'https://dsh.local/', width: 1024, height: 768 });
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    HTMLElement: globalThis.HTMLElement,
    HTMLInputElement: globalThis.HTMLInputElement,
    HTMLTextAreaElement: globalThis.HTMLTextAreaElement,
    HTMLSelectElement: globalThis.HTMLSelectElement,
    Node: globalThis.Node,
    Event: globalThis.Event,
    MouseEvent: globalThis.MouseEvent,
    PointerEvent: globalThis.PointerEvent,
    KeyboardEvent: globalThis.KeyboardEvent,
    getComputedStyle: globalThis.getComputedStyle,
  };

  Object.assign(globalThis, {
    window: win,
    document: win.document,
    HTMLElement: win.HTMLElement,
    HTMLInputElement: win.HTMLInputElement,
    HTMLTextAreaElement: win.HTMLTextAreaElement,
    HTMLSelectElement: win.HTMLSelectElement,
    Node: win.Node,
    Event: win.Event,
    MouseEvent: win.MouseEvent,
    PointerEvent: win.PointerEvent ?? win.MouseEvent,
    KeyboardEvent: win.KeyboardEvent,
    getComputedStyle: win.getComputedStyle.bind(win),
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: win.navigator,
    configurable: true,
    writable: true,
  });

  if (!cachedReactDom) {
    const [reactDom, reactDomClient] = await Promise.all([
      import('react-dom'),
      import('react-dom/client'),
    ]);
    cachedReactDom = {
      createPortal: reactDom.createPortal,
      createRoot: reactDomClient.createRoot,
    };
  }

  const container = win.document.createElement('div');
  win.document.body.appendChild(container);
  const root = cachedReactDom.createRoot(container);

  const cleanup = async () => {
    await act(async () => {
      root.unmount();
    });
    await win.happyDOM.close();
    Object.assign(globalThis, {
      window: prev.window,
      document: prev.document,
      HTMLElement: prev.HTMLElement,
      HTMLInputElement: prev.HTMLInputElement,
      HTMLTextAreaElement: prev.HTMLTextAreaElement,
      HTMLSelectElement: prev.HTMLSelectElement,
      Node: prev.Node,
      Event: prev.Event,
      MouseEvent: prev.MouseEvent,
      PointerEvent: prev.PointerEvent,
      KeyboardEvent: prev.KeyboardEvent,
      getComputedStyle: prev.getComputedStyle,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: prev.navigator,
      configurable: true,
      writable: true,
    });
  };

  try {
    return await fn({
      win,
      document: win.document,
      container,
      root,
      createPortal: cachedReactDom.createPortal,
    });
  } finally {
    await cleanup();
  }
}

test('zero vendor hardcoding in source and styles', async () => {
  const srcFiles = [
    'src/index.ts',
    'src/styles.ts',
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

test('styles reference DSH tokens and include dark-mode, motion, and box-sizing fixes', () => {
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-bg-layer-1/);
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-brand-primary/);
  assert.match(PROVIDER_UI_STYLES, /--dsw-alias-state-error-primary/);
  assert.match(PROVIDER_UI_STYLES, new RegExp(`data-dpui="${PROVIDER_UI_STYLE_VERSION}"`));
  assert.match(PROVIDER_UI_STYLES, /\.dpui-switch-thumb[\s\S]*background:\s*#ffffff/);
  assert.match(PROVIDER_UI_STYLES, /translateX\(14px\)/);
  assert.match(PROVIDER_UI_STYLES, /\.dpui-seg-btn\[aria-checked="true"\]/);
  assert.doesNotMatch(PROVIDER_UI_STYLES, /\.dpui-seg-btn\[aria-selected="true"\]/);
  assert.match(PROVIDER_UI_STYLES, /\.dpui-seg-btn:disabled/);
  assert.match(PROVIDER_UI_STYLES, /\.dpui-popover[\s\S]*box-sizing:\s*border-box/);
  assert.match(PROVIDER_UI_STYLES, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(PROVIDER_UI_STYLES, /dpui-busy-pulse/);
});

test('mountProviderUiStyles is reference-counted, idempotent on double dispose, and upgrades older revisions', () => {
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
    const oldEl = makeEl();
    oldEl.setAttribute('data-dpui-style', PROVIDER_UI_STYLE_VERSION);
    oldEl.setAttribute('data-dpui-refs', '1');
    oldEl.setAttribute('data-dpui-rev', '2');
    oldEl.textContent = '/* old rev 2 */';
    children.push(oldEl);

    const d1 = mountProviderUiStyles();
    assert.equal(children.length, 1);
    assert.equal(children[0].getAttribute('data-dpui-refs'), '2');
    assert.equal(children[0].getAttribute('data-dpui-rev'), String(PROVIDER_UI_STYLE_REVISION));
    assert.equal(children[0].textContent, PROVIDER_UI_STYLES);

    // Calling the same disposer twice must only decrement once
    d1();
    d1();
    assert.equal(children[0].getAttribute('data-dpui-refs'), '1');

    // A higher revision already in head must never be downgraded
    children[0].setAttribute('data-dpui-rev', '999');
    children[0].textContent = '/* future rev 999 */';
    const d2 = mountProviderUiStyles();
    assert.equal(children[0].getAttribute('data-dpui-rev'), '999');
    assert.equal(children[0].textContent, '/* future rev 999 */');
    assert.equal(children[0].getAttribute('data-dpui-refs'), '2');

    d2();
    assert.equal(children[0].getAttribute('data-dpui-refs'), '1');

    // Clean mount from scratch and full unmount
    children.length = 0;
    const d3 = mountProviderUiStyles();
    const d4 = mountProviderUiStyles();
    assert.equal(children.length, 1);
    assert.equal(children[0].getAttribute('data-dpui-refs'), '2');
    d3();
    assert.equal(children.length, 1);
    d4();
    assert.equal(children.length, 0);
  } finally {
    globalThis.document = prev;
  }
});

test('computePopoverPosition places above by default and flips below near top edge', () => {
  const above = computePopoverPosition({ top: 680, bottom: 706, right: 980 }, 1024, 768);
  assert.equal(above.placement, 'above');
  assert.ok(above.bottom !== undefined && above.bottom >= 12);
  assert.equal(above.top, undefined);
  assert.ok(above.left >= 12 && above.left + 320 <= 1024 - 12);

  const below = computePopoverPosition({ top: 32, bottom: 58, right: 200 }, 1024, 768);
  assert.equal(below.placement, 'below');
  assert.equal(below.bottom, undefined);
  assert.equal(below.top, 66);
  assert.equal(below.left, 12);
});

test('resolveQuotaTone and QuotaProgressBar clamp and respect disabled ARIA', () => {
  assert.equal(resolveQuotaTone(undefined), 'idle');
  assert.equal(resolveQuotaTone(50, true), 'idle');
  assert.equal(resolveQuotaTone(10), 'error');
  assert.equal(resolveQuotaTone(25), 'warn');
  assert.equal(resolveQuotaTone(26), 'ok');

  const overHtml = renderToStaticMarkup(
    React.createElement(QuotaProgressBar, { pct: 135, label: 'Over' }),
  );
  assert.match(overHtml, /aria-valuenow="100"/);

  const disabledHtml = renderToStaticMarkup(
    React.createElement(QuotaProgressBar, { pct: 80, disabled: true, label: 'Off' }),
  );
  assert.doesNotMatch(disabledHtml, /aria-valuenow=/);
});

test('renders core shell, new primitives, ARIA semantics, and edge cases without DOM', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      ProviderShell,
      {
        title: 'Example Provider',
        subtitle: 'Unified UI test',
        headerExtra: React.createElement(SegmentedControl, {
          options: [
            { value: 'a', label: 'Region A' },
            { value: 'b', label: 'Region B', disabled: true },
          ],
          value: 'a',
          onChange: () => {},
        }),
        tabs: [
          {
            id: 'models',
            label: 'Models',
            badge: 0,
            content: React.createElement(
              React.Fragment,
              null,
              React.createElement(Notice, { kind: 'busy' }, 'Syncing'),
              React.createElement(
                Grid,
                null,
                React.createElement(
                  Field,
                  { label: 'API Key', htmlFor: 'api-key', error: 'Required' },
                  React.createElement(SecretInput, { id: 'api-key', defaultValue: 'sk-123' }),
                ),
                React.createElement(
                  Field,
                  { label: 'Region' },
                  React.createElement(
                    Select,
                    { defaultValue: 'us' },
                    React.createElement('option', { value: 'us' }, 'US'),
                  ),
                ),
              ),
              React.createElement(Textarea, { defaultValue: 'notes' }),
              React.createElement(
                Row,
                { between: true },
                React.createElement(KeyValueRow, { label: 'ID', value: 'x' }),
              ),
              React.createElement(CodeBlock, { copyable: true }, 'code-123'),
              React.createElement(ModelList, {
                items: [
                  { id: 'm1', name: 'Model One', group: 'Alpha', enabled: true, badges: [{ label: 'Default' }] },
                  { id: 'm2', name: 'Model Two', group: 'Beta', enabled: false },
                ],
                onToggle: () => {},
              }),
              React.createElement(Switch, { checked: true, 'aria-label': 'Standalone', onChange: () => {} }),
              React.createElement(SwitchRow, {
                label: 'Auto retry',
                description: 'Retry transient errors',
                checked: true,
                onChange: () => {},
              }),
              React.createElement(DirtyBar, {
                dirty: true,
                sticky: true,
                saveLabel: 'Save',
                discardLabel: 'Discard',
                onSave: () => {},
                onDiscard: () => {},
              }),
              React.createElement(Button, { variant: 'primary', size: 'sm' }, 'Primary'),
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
  assert.match(html, /role="radiogroup"/);
  assert.match(html, /role="radio"/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-controls=/);
  assert.match(html, /aria-labelledby=/);
  assert.match(html, /class="dpui-tag">0<\/span>/);
  assert.match(html, /data-kind="busy"/);
  assert.match(html, /role="alert">Required<\/span>/);
  assert.match(html, /type="password"/);
  assert.match(html, /data-sticky="true"/);
  assert.match(html, /dpui-code-wrap/);

  // DirtyBar with dirty=false and onReset without resetLabel renders nothing
  const emptyDirtyBar = renderToStaticMarkup(
    React.createElement(DirtyBar, {
      dirty: false,
      saveLabel: 'Save',
      onSave: () => {},
      onReset: () => {},
    }),
  );
  assert.equal(emptyDirtyBar, '');
});

test('slot helpers register settings.section, optional settings.section.icon, and conversation.input.right', () => {
  const registered = [];
  const injected = [];
  const ctx = {
    effect(fn) {
      return fn();
    },
    slots: {
      inject(name, factory) {
        injected.push(name);
        return factory();
      },
      register(meta, component) {
        registered.push({ meta, component });
        return () => {};
      },
    },
  };

  const SettingsComp = () => null;
  const IconComp = () => null;
  const QuotaComp = () => null;

  registerProviderSettings(
    ctx,
    { id: 'demo', order: 40, label: () => 'Demo', icon: IconComp },
    SettingsComp,
  );
  registerComposerQuotaSlot(ctx, { id: 'demo-quota', order: 10 }, QuotaComp);

  assert.deepEqual(injected, [
    SETTINGS_SECTION_SLOT,
    SETTINGS_SECTION_ICON_SLOT,
    COMPOSER_QUOTA_SLOT,
  ]);
  assert.equal(registered.length, 3);
  assert.equal(registered[0].meta.name, 'settings.section');
  assert.equal(registered[0].meta.id, 'demo');
  assert.equal(registered[0].component, SettingsComp);
  assert.equal(registered[1].meta.name, 'settings.section.icon');
  assert.equal(registered[1].meta.id, 'demo');
  assert.equal(registered[1].component, IconComp);
  assert.equal(registered[2].meta.name, 'conversation.input.right');
  assert.equal(registered[2].component, QuotaComp);
});

test('React 19 native ref props attach directly to DOM elements without forwardRef', async () => {
  await withDom(async ({ root }) => {
    const refs = {
      btn: React.createRef(),
      card: React.createRef(),
      sw: React.createRef(),
      input: React.createRef(),
      secret: React.createRef(),
      textarea: React.createRef(),
      select: React.createRef(),
      chip: React.createRef(),
    };

    await act(async () => {
      root.render(
        React.createElement(
          Card,
          { ref: refs.card },
          React.createElement(Button, { ref: refs.btn }, 'Btn'),
          React.createElement(Switch, { ref: refs.sw, checked: false, 'aria-label': 'Sw', onChange: () => {} }),
          React.createElement(TextInput, { ref: refs.input }),
          React.createElement(SecretInput, { ref: refs.secret }),
          React.createElement(Textarea, { ref: refs.textarea }),
          React.createElement(Select, { ref: refs.select }),
          React.createElement(Chip, { ref: refs.chip }, 'Chip'),
        ),
      );
    });

    assert.equal(refs.card.current?.tagName, 'SECTION');
    assert.equal(refs.btn.current?.tagName, 'BUTTON');
    assert.equal(refs.sw.current?.getAttribute('role'), 'switch');
    assert.equal(refs.input.current?.tagName, 'INPUT');
    assert.equal(refs.secret.current?.type, 'password');
    assert.equal(refs.textarea.current?.tagName, 'TEXTAREA');
    assert.equal(refs.select.current?.tagName, 'SELECT');
    assert.equal(refs.chip.current?.tagName, 'BUTTON');
  });
});

test('ConfirmButton handles two-step confirm, Escape cancel, and timeout reset', async () => {
  await withDom(async ({ container, root, win }) => {
    let confirmed = 0;
    await act(async () => {
      root.render(
        React.createElement(ConfirmButton, {
          label: 'Delete',
          confirmLabel: 'Confirm Delete',
          resetMs: 40,
          onConfirm: () => {
            confirmed += 1;
          },
        }),
      );
    });

    const btn = container.querySelector('button');
    assert.equal(btn.textContent, 'Delete');

    await act(async () => {
      btn.click();
    });
    assert.equal(btn.textContent, 'Confirm Delete');
    assert.equal(btn.getAttribute('data-confirm'), 'true');
    assert.equal(confirmed, 0);

    await act(async () => {
      btn.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(btn.textContent, 'Delete');
    assert.equal(confirmed, 0);

    await act(async () => {
      btn.click();
    });
    assert.equal(btn.textContent, 'Confirm Delete');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 70));
    });
    assert.equal(btn.textContent, 'Delete');

    await act(async () => {
      btn.click();
    });
    await act(async () => {
      btn.click();
    });
    assert.equal(confirmed, 1);
    assert.equal(btn.textContent, 'Delete');
  });
});

test('SecretInput toggles password visibility and CodeBlock copies to clipboard', async () => {
  await withDom(async ({ container, root, win }) => {
    const copiedTexts = [];
    Object.defineProperty(win.navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          copiedTexts.push(text);
        },
      },
      configurable: true,
    });

    await act(async () => {
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(SecretInput, { defaultValue: 'sk-secret' }),
          React.createElement(
            CodeBlock,
            { copyable: true, copyResetMs: 40 },
            'device-code-42',
          ),
        ),
      );
    });

    const input = container.querySelector('input');
    const toggleBtn = container.querySelector('.dpui-secret-wrap button');
    assert.equal(input.type, 'password');
    assert.equal(toggleBtn.textContent, 'Show');

    await act(async () => {
      toggleBtn.click();
    });
    assert.equal(input.type, 'text');
    assert.equal(toggleBtn.textContent, 'Hide');
    assert.equal(toggleBtn.getAttribute('aria-pressed'), 'true');

    const copyBtn = container.querySelector('.dpui-code-wrap button');
    assert.equal(copyBtn.textContent, 'Copy');
    await act(async () => {
      copyBtn.click();
      await Promise.resolve();
    });
    assert.deepEqual(copiedTexts, ['device-code-42']);
    assert.equal(copyBtn.textContent, 'Copied');

    await act(async () => {
      await new Promise((r) => setTimeout(r, 70));
    });
    assert.equal(copyBtn.textContent, 'Copy');
  });
});

test('ProviderShell uncontrolled tabs handle onTabChange, disabled defaults, dynamic removal, and keyboard nav', async () => {
  await withDom(async ({ container, root, win }) => {
    const events = [];
    const initialTabs = [
      { id: 'disabled-first', label: 'Locked', disabled: true, content: React.createElement('p', null, 'Locked') },
      { id: 'general', label: 'General', content: React.createElement('p', null, 'General Body') },
      { id: 'models', label: 'Models', content: React.createElement('p', null, 'Models Body') },
    ];

    await act(async () => {
      root.render(
        React.createElement(ProviderShell, {
          tabs: initialTabs,
          onTabChange: (id) => events.push(id),
        }),
      );
    });

    const tabs = () => Array.from(container.querySelectorAll('[role="tab"]'));
    assert.equal(tabs()[1].getAttribute('aria-selected'), 'true');
    assert.match(container.textContent, /General Body/);

    await act(async () => {
      tabs()[1].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    assert.deepEqual(events, ['models']);
    assert.equal(tabs()[2].getAttribute('aria-selected'), 'true');
    assert.match(container.textContent, /Models Body/);

    await act(async () => {
      root.render(
        React.createElement(ProviderShell, {
          tabs: [initialTabs[1]],
          onTabChange: (id) => events.push(id),
        }),
      );
    });
    assert.match(container.textContent, /General Body/);
  });
});

test('SegmentedControl supports keyboard radio navigation skipping disabled options', async () => {
  await withDom(async ({ container, root, win }) => {
    let current = 'a';
    const render = () =>
      React.createElement(SegmentedControl, {
        options: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B', disabled: true },
          { value: 'c', label: 'C' },
        ],
        value: current,
        onChange: (next) => {
          current = next;
        },
      });

    await act(async () => {
      root.render(render());
    });

    const radios = Array.from(container.querySelectorAll('[role="radio"]'));
    assert.equal(radios[0].getAttribute('aria-checked'), 'true');
    assert.equal(radios[0].tabIndex, 0);
    assert.equal(radios[2].tabIndex, -1);

    await act(async () => {
      radios[0].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    assert.equal(current, 'c');
  });
});

test('ModelList searches badges/meta, distinguishes no-match with clear, and passes visibleIds', async () => {
  await withDom(async ({ container, root, win }) => {
    const items = [
      {
        id: 'm-1',
        name: 'Alpha',
        enabled: true,
        badges: [{ label: 'Vision' }],
        meta: ['128k context'],
      },
      {
        id: 'm-2',
        name: 'Beta',
        enabled: false,
        badges: [{ label: 'Fast' }],
        meta: ['32k context'],
      },
    ];
    let selectedAllIds = null;
    const toggled = [];

    await act(async () => {
      root.render(
        React.createElement(ModelList, {
          items,
          searchable: true,
          onToggle: (id, next) => toggled.push([id, next]),
          onSelectAll: (ids) => {
            selectedAllIds = ids;
          },
          emptyText: 'Empty catalog',
          noMatchText: 'Nothing matched',
          clearSearchLabel: 'Reset search',
        }),
      );
    });

    const input = container.querySelector('input[type="search"]');
    const setInputValue = async (val) => {
      const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
      await act(async () => {
        setter.call(input, val);
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
        input.dispatchEvent(new win.Event('change', { bubbles: true }));
      });
    };

    await setInputValue('vision');
    assert.equal(container.querySelectorAll('.dpui-model-row').length, 1);

    const allBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'All');
    await act(async () => {
      allBtn.click();
    });
    assert.deepEqual(selectedAllIds, ['m-1']);

    await setInputValue('32k');
    assert.equal(container.querySelectorAll('.dpui-model-row').length, 1);
    assert.match(container.textContent, /Beta/);

    await setInputValue('nonexistent');
    assert.match(container.textContent, /Nothing matched/);
    assert.doesNotMatch(container.textContent, /Empty catalog/);
    const clearBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Reset search');
    assert.ok(clearBtn);

    await act(async () => {
      clearBtn.click();
    });
    assert.equal(container.querySelectorAll('.dpui-model-row').length, 2);

    const firstSwitch = container.querySelector('[role="switch"]');
    await act(async () => {
      firstSwitch.click();
    });
    assert.deepEqual(toggled, [['m-1', false]]);
  });
});

test('ComposerQuotaPill uses DSH DocumentPortal & DocumentViewport, fires onOpenChange once in StrictMode, and restores focus on Escape', async () => {
  await withDom(async ({ container, document, root, win, createPortal }) => {
    const DocumentPortal = ({ children }) =>
      createPortal(
        React.createElement('div', { 'data-document-portal': '' }, children),
        document.body,
      );

    const openEvents = [];
    const renderPill = (viewport) =>
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(
          ComposerQuotaPill,
          {
            portal: DocumentPortal,
            viewport,
            label: 'Quota',
            value: '82%',
            ariaLabel: 'Quota 82%',
            stale: true,
            popoverTitle: 'Usage Details',
            onOpenChange: (next) => openEvents.push(next),
          },
          React.createElement(QuotaProgressBar, { pct: 82, label: '5h' }),
        ),
      );

    await act(async () => {
      root.render(renderPill({ width: 1024, height: 768 }));
    });

    const pill = container.querySelector('.dpui-pill');
    pill.getBoundingClientRect = () => ({
      top: 680,
      bottom: 706,
      left: 880,
      right: 980,
      width: 100,
      height: 26,
      x: 880,
      y: 680,
      toJSON: () => ({}),
    });

    assert.equal(pill.getAttribute('data-stale'), 'true');
    assert.equal(pill.getAttribute('data-interactive'), null);

    await act(async () => {
      pill.click();
    });
    assert.deepEqual(openEvents, [true]);

    const portalHost = document.body.querySelector('[data-document-portal]');
    const dialog = portalHost?.querySelector('.dpui-popover[role="dialog"]');
    assert.ok(dialog);
    assert.equal(dialog.getAttribute('data-dpui'), PROVIDER_UI_STYLE_VERSION);
    assert.equal(dialog.style.left, '660px');

    // Updating DSH viewport prop repositions the open popover immediately
    await act(async () => {
      root.render(renderPill({ width: 420, height: 768 }));
    });
    assert.equal(dialog.style.left, '88px');

    // Clicking inside popover does NOT close it
    await act(async () => {
      dialog.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    });
    assert.ok(document.body.querySelector('.dpui-popover'));

    // Escape closes popover and restores focus to pill
    await act(async () => {
      document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.deepEqual(openEvents, [true, false]);
    assert.equal(document.body.querySelector('.dpui-popover'), null);
    assert.equal(document.activeElement, pill);

    // Re-open and close via outside pointerdown
    await act(async () => {
      pill.click();
    });
    assert.ok(document.body.querySelector('.dpui-popover'));
    await act(async () => {
      document.body.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    });
    assert.equal(document.body.querySelector('.dpui-popover'), null);
    assert.deepEqual(openEvents, [true, false, true, false]);
  });
});

test('ComposerQuotaPill without popover content is marked non-interactive', async () => {
  await withDom(async ({ container, document, root }) => {
    await act(async () => {
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Quota',
          value: '100%',
          ariaLabel: 'Quota 100%',
        }),
      );
    });

    const pill = container.querySelector('.dpui-pill');
    assert.equal(pill.getAttribute('data-interactive'), 'false');
    assert.equal(pill.getAttribute('aria-haspopup'), null);
    await act(async () => {
      pill.click();
    });
    assert.equal(document.body.querySelector('.dpui-popover'), null);
  });
});
