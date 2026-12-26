import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import React, { act } from 'react';
import {
  DEFAULT_UI_MESSAGES,
  DSH_OFFICIAL_THEME_TOKENS,
  LAYER_Z_INDEX,
  MOTION_DURATION_MS,
  PROVIDER_UI_STYLES,
  PROVIDER_UI_STYLE_REVISION,
  PROVIDER_UI_STYLE_VERSION,
  ZH_CN_UI_MESSAGES,
  acquireModal,
  acquirePopover,
  closeTopModal,
  inPageRect,
  inPageViewport,
  isReducedMotion,
  isTopModal,
  motionMs,
  mountProviderUiStyles,
  overlayRegistrySize,
  pageZoomFactor,
  resolveOverlayPosition,
  resolveUiMessages,
  useCommittedInput,
  useOptimisticSettings,
  useSettingsDraft,
} from '../dist/core/index.js';
import { UiProvider, useUi } from '../dist/context/index.js';
import { withDom } from './dom.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('stylesheet mounting is ref-counted and upgrades higher revisions in place', async () => {
  await withDom(async ({ document }) => {
    const unmountA = mountProviderUiStyles(document);
    const unmountB = mountProviderUiStyles(document);
    const styles = document.head.querySelectorAll(`style[data-dpui-style="${PROVIDER_UI_STYLE_VERSION}"]`);
    assert.equal(styles.length, 1);
    assert.equal(styles[0].getAttribute('data-dpui-rev'), PROVIDER_UI_STYLE_REVISION);
    assert.match(styles[0].textContent ?? '', /@layer dpui\.tokens, dpui\.base, dpui\.components;/);

    // Simulate an older mounted revision getting upgraded in place
    styles[0].setAttribute('data-dpui-rev', '2020-01-01.0');
    styles[0].textContent = '/* stale */';
    const unmountC = mountProviderUiStyles(document);
    assert.equal(styles[0].getAttribute('data-dpui-rev'), PROVIDER_UI_STYLE_REVISION);
    assert.equal(styles[0].textContent, PROVIDER_UI_STYLES);

    unmountA();
    unmountB();
    assert.equal(document.head.querySelectorAll(`style[data-dpui-style="${PROVIDER_UI_STYLE_VERSION}"]`).length, 1);
    unmountC();
    assert.equal(document.head.querySelectorAll(`style[data-dpui-style="${PROVIDER_UI_STYLE_VERSION}"]`).length, 0);
  });
});

test('dist/styles.css is emitted and matches PROVIDER_UI_STYLES', async () => {
  const raw = await fs.readFile(path.join(rootDir, 'dist/styles.css'), 'utf8');
  assert.equal(raw, PROVIDER_UI_STYLES);
  assert.equal(DSH_OFFICIAL_THEME_TOKENS.length, 40);
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--ds-font-family-code'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-border-l3'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-bg-mask-1'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-bg-module-platform'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-interactive-bg-hover-danger'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-menu-group-header-fill'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-menu-icon'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-scrollbar-bg-l2'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-scrollbar-hover-l2'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-appearance-selected-fill'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-alias-appearance-selected-border'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-focus-ring-color'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-radius-md'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-specific-selector'));
  assert.ok(DSH_OFFICIAL_THEME_TOKENS.includes('--dsw-font-family'));
  assert.ok(LAYER_Z_INDEX.modal > LAYER_Z_INDEX.popover);
});

test('motionMs respects body[data-dpui-motion="reduced"] and token fallbacks', async () => {
  await withDom(async ({ document }) => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    assert.equal(isReducedMotion(el), false);
    assert.equal(motionMs(el, 'open'), MOTION_DURATION_MS.open);

    document.body.setAttribute('data-dpui-motion', 'reduced');
    assert.equal(isReducedMotion(el), true);
    assert.equal(motionMs(el, 'open'), 0);
    assert.equal(motionMs(el, 'exit'), 0);
  });
});

test('pageZoomFactor, inPageRect, and inPageViewport compensate CSS zoom attributes', async () => {
  await withDom(async ({ document }) => {
    assert.equal(pageZoomFactor(document), 1);
    document.body.setAttribute('data-dpui-page-zoom', '1.25');
    assert.equal(pageZoomFactor(document), 1.25);

    const rect = inPageRect({ top: 125, right: 500, bottom: 250, left: 250, width: 250, height: 125 }, 1.25);
    assert.deepEqual(rect, { top: 100, right: 400, bottom: 200, left: 200, width: 200, height: 100 });

    const vp = inPageViewport({ width: 1250, height: 1000 }, 1.25);
    assert.deepEqual(vp, { width: 1000, height: 800 });
  });
});

test('resolveOverlayPosition handles flipping, alignment, and viewport clamping', () => {
  const viewport = { width: 400, height: 300 };
  const nearTop = resolveOverlayPosition(
    { top: 16, right: 120, bottom: 40, left: 20 },
    { width: 200, height: 150 },
    viewport,
    { side: 'above', align: 'start' },
  );
  assert.equal(nearTop.side, 'below');
  assert.equal(nearTop.transformOrigin, 'left top');
  assert.equal(nearTop.left, 20);
  assert.equal(nearTop.top, 48);

  const nearRight = resolveOverlayPosition(
    { top: 240, right: 392, bottom: 268, left: 320 },
    { width: 240, height: 140 },
    viewport,
    { side: 'above', align: 'end' },
  );
  assert.equal(nearRight.side, 'above');
  assert.equal(nearRight.transformOrigin, 'right bottom');
  assert.ok(nearRight.left >= 12);
  assert.ok(nearRight.left + 240 <= viewport.width - 12);
});

test('overlay coordination stack enforces cross-copy popover mutex and nested modal stack', () => {
  let closedA = 0;
  let closedB = 0;
  const relA = acquirePopover('p-a', () => { closedA += 1; });
  const relB = acquirePopover('p-b', () => { closedB += 1; });
  assert.equal(closedA, 1);
  assert.equal(closedB, 0);
  relA();
  relB();
  assert.equal(overlayRegistrySize().popovers, 0);

  let modalClosed = '';
  const m1 = acquireModal('m-1', () => { modalClosed = 'm-1'; });
  const m2 = acquireModal('m-2', () => { modalClosed = 'm-2'; });
  assert.equal(isTopModal('m-1'), false);
  assert.equal(isTopModal('m-2'), true);
  closeTopModal();
  assert.equal(modalClosed, 'm-2');
  m2();
  assert.equal(isTopModal('m-1'), true);
  m1();
  assert.equal(overlayRegistrySize().modals, 0);
});

test('useCommittedInput protects IME composition and reverts on Escape', async () => {
  await withDom(async ({ container, root, win }) => {
    const committed = [];
    let latest;

    function Harness({ value }) {
      const state = useCommittedInput({ value, onCommit: (v) => committed.push(v) });
      latest = state;
      return React.createElement('input', state.inputProps);
    }

    await act(async () => {
      root.render(React.createElement(Harness, { value: 'hello' }));
    });
    const input = container.querySelector('input');
    assert.equal(input.value, 'hello');

    // Start IME composition: external updates must not clobber draft
    await act(async () => {
      latest.inputProps.onCompositionStart();
      latest.inputProps.onChange({ target: { value: 'nihao' } });
    });
    assert.equal(latest.composing, true);
    assert.equal(latest.value, 'nihao');

    await act(async () => {
      root.render(React.createElement(Harness, { value: 'external-update' }));
    });
    assert.equal(latest.value, 'nihao');

    // Finish composition then Escape -> reverts to pre-edit value
    await act(async () => {
      latest.inputProps.onCompositionEnd({ currentTarget: { value: '你好' } });
    });
    assert.equal(latest.composing, false);
    assert.equal(latest.value, '你好');

    await act(async () => {
      latest.inputProps.onKeyDown({
        key: 'Escape',
        nativeEvent: { isComposing: false },
        currentTarget: input,
        preventDefault: () => undefined,
      });
    });
    assert.equal(latest.value, 'hello');
    assert.equal(committed.length, 0);

    // Edit and blur commits
    await act(async () => {
      latest.inputProps.onChange({ target: { value: 'saved' } });
    });
    await act(async () => {
      latest.inputProps.onBlur();
    });
    assert.deepEqual(committed, ['saved']);
    assert.ok(win);
  });
});

test('useSettingsDraft tracks dirty state, discard, and async save', async () => {
  await withDom(async ({ root }) => {
    let state;
    const saved = [];
    function Harness({ source }) {
      state = useSettingsDraft({
        source,
        onSave: async (draft) => {
          saved.push(draft);
        },
      });
      return null;
    }

    await act(async () => {
      root.render(React.createElement(Harness, { source: { enabled: false, url: 'https://a' } }));
    });
    assert.equal(state.dirty, false);

    await act(async () => {
      state.patch({ enabled: true });
    });
    assert.equal(state.dirty, true);
    assert.equal(state.draft.enabled, true);

    await act(async () => {
      state.discard();
    });
    assert.equal(state.dirty, false);
    assert.equal(state.draft.enabled, false);

    await act(async () => {
      state.patch({ url: 'https://b' });
    });
    await act(async () => {
      await state.save();
    });
    assert.deepEqual(saved, [{ enabled: false, url: 'https://b' }]);
    assert.equal(state.saving, false);
  });
});

test('useOptimisticSettings applies updates immediately, coalesces rapid edits, isolates rollbacks, prevents snap-back flicker, and supports retry', async () => {
  await withDom(async ({ root }) => {
    let state;
    const commits = [];
    const gates = [];

    function deferred() {
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    }

    function Harness({ source, revision }) {
      state = useOptimisticSettings({
        source,
        revision,
        onCommit: (patch, nextValue) => {
          const gate = deferred();
          commits.push({ patch, nextValue });
          gates.push(gate);
          return gate.promise;
        },
      });
      return null;
    }

    let source = { enabled: false, mode: 'auto', url: 'https://a.example' };
    let revision = 1;
    const rerender = () => root.render(React.createElement(Harness, { source, revision }));

    await act(async () => { rerender(); });
    assert.equal(state.pending, false);
    assert.equal(state.value.enabled, false);

    // 1. Rapid toggling on the same key: first goes in flight, next two coalesce into one queued write
    let p1, p2, p3;
    await act(async () => {
      p1 = state.setField('enabled', true);
      p2 = state.setField('enabled', false);
      p3 = state.setField('enabled', true);
    });
    assert.equal(state.value.enabled, true);
    assert.equal(state.pending, true);
    assert.equal(state.isPending('enabled'), true);
    assert.equal(commits.length, 1);
    assert.deepEqual(commits[0].patch, { enabled: true });

    // Even if first write fails while superseded by coalesced gen 3, gen 3's optimistic value stays intact!
    await act(async () => {
      gates[0].resolve(false);
      assert.equal(await p1, false);
    });
    assert.equal(state.value.enabled, true);
    assert.equal(state.errorOf('enabled'), undefined);
    assert.equal(commits.length, 2);
    assert.deepEqual(commits[1].patch, { enabled: true });

    // Coalesced write succeeds BEFORE source updates -> no snap-back flicker!
    await act(async () => {
      gates[1].resolve(true);
      assert.deepEqual(await Promise.all([p2, p3]), [true, true]);
    });
    assert.equal(state.pending, false);
    assert.equal(state.value.enabled, true, 'settled optimistic value must not snap back before source arrives');

    // Host delivers normalized value at a newer revision -> Host truth wins
    source = { ...source, enabled: true };
    revision = 2;
    await act(async () => { rerender(); });
    assert.equal(state.value.enabled, true);

    // 2. Field isolation: edit url (succeeds) and mode (fails -> rolls back ONLY mode)
    let pUrl, pMode;
    await act(async () => {
      pUrl = state.setField('url', 'https://b.example/');
      pMode = state.setField('mode', 'deep');
    });
    assert.equal(state.value.url, 'https://b.example/');
    assert.equal(state.value.mode, 'deep');

    await act(async () => {
      gates[2].resolve(true);
      assert.equal(await pUrl, true);
    });
    await act(async () => {
      gates[3].reject(new Error('quota tier required'));
      assert.equal(await pMode, false);
    });

    assert.equal(state.value.url, 'https://b.example/');
    assert.equal(state.value.mode, 'auto', 'failed mode write must roll back to source');
    assert.match(String(state.errorOf('mode')), /quota tier required/);
    assert.equal(state.errorOf('url'), undefined);

    // Host normalizes trailing slash on url at revision 3 -> settles to Host value
    source = { ...source, url: 'https://b.example' };
    revision = 3;
    await act(async () => { rerender(); });
    assert.equal(state.value.url, 'https://b.example');

    // 3. Retry re-applies failed mode patch and clears error on success
    let pRetry;
    await act(async () => {
      pRetry = state.retry('mode');
    });
    assert.equal(state.value.mode, 'deep');
    assert.equal(state.errorOf('mode'), undefined);
    await act(async () => {
      gates[4].resolve(true);
      assert.equal(await pRetry, true);
    });
    assert.equal(state.value.mode, 'deep');
    assert.equal(state.errorOf('mode'), undefined);

    // 4. Unmounting while a write is in flight resolves cleanly without errors
    let pUnmount;
    await act(async () => {
      pUnmount = state.setField('mode', 'fast');
    });
    await act(async () => {
      root.unmount();
    });
    gates[5].resolve(true);
    assert.equal(await pUnmount, true);
  });
});

test('resolveUiMessages and UiProvider auto-follow document lang while preserving custom overrides', async () => {
  assert.equal(resolveUiMessages('zh-CN'), ZH_CN_UI_MESSAGES);
  assert.equal(resolveUiMessages('zh'), ZH_CN_UI_MESSAGES);
  assert.equal(resolveUiMessages('en-US'), DEFAULT_UI_MESSAGES);
  assert.equal(resolveUiMessages(undefined), DEFAULT_UI_MESSAGES);

  await withDom(async ({ root, document }) => {
    let observed;
    function Reader() {
      observed = useUi();
      return null;
    }

    document.documentElement.lang = 'zh-CN';
    await act(async () => {
      root.render(
        React.createElement(
          UiProvider,
          { messages: { retry: '立即重试' } },
          React.createElement(Reader),
        ),
      );
    });
    assert.equal(observed.locale, 'zh-CN');
    assert.equal(observed.messages.showSecret, ZH_CN_UI_MESSAGES.showSecret);
    assert.equal(observed.messages.retry, '立即重试');

    // Switching <html lang> dynamically updates built-in defaults
    await act(async () => {
      document.documentElement.lang = 'en';
      await Promise.resolve();
    });
    assert.equal(observed.locale, 'en');
    assert.equal(observed.messages.showSecret, DEFAULT_UI_MESSAGES.showSecret);
    assert.equal(observed.messages.retry, '立即重试');
  });
});

test('useCommittedInput trims leading and trailing whitespace when trim is enabled', async () => {
  await withDom(async ({ root }) => {
    const committed = [];
    let latest;
    function Harness() {
      latest = useCommittedInput({
        value: 'https://a.example',
        trim: true,
        onCommit: (v) => committed.push(v),
      });
      return null;
    }
    await act(async () => { root.render(React.createElement(Harness)); });
    await act(async () => {
      latest.inputProps.onChange({ target: { value: '  https://b.example  ' } });
    });
    await act(async () => {
      latest.inputProps.onBlur();
    });
    assert.deepEqual(committed, ['https://b.example']);
    assert.equal(latest.value, 'https://b.example');
  });
});

test('useSettingsDraft deduplicates identical concurrent saves and serializes newer edits', async () => {
  await withDom(async ({ root }) => {
    const calls = [];
    const gates = [];
    let latest;

    function Harness({ source }) {
      latest = useSettingsDraft({
        source,
        onSave: (draft) => {
          calls.push(draft);
          let resolve;
          const promise = new Promise((r) => { resolve = r; });
          gates.push({ resolve });
          return promise;
        },
      });
      return null;
    }

    await act(async () => { root.render(React.createElement(Harness, { source: { url: 'a' } })); });
    await act(async () => { latest.patch({ url: 'b' }); });

    let p1;
    let p2;
    await act(async () => {
      p1 = latest.save();
      p2 = latest.save();
    });
    assert.equal(calls.length, 1, 'identical concurrent save must be deduplicated');
    assert.equal(p1, p2, 'deduplicated save returns the same in-flight promise');

    // Editing while saving and triggering save again must serialize after the first save completes
    let p3;
    await act(async () => {
      latest.patch({ url: 'c' });
      p3 = latest.save();
    });
    assert.equal(calls.length, 1, 'newer save waits for the active save to settle');

    await act(async () => {
      gates[0].resolve();
      assert.equal(await p1, true);
    });
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], { url: 'c' });

    await act(async () => {
      gates[1].resolve();
      assert.equal(await p3, true);
    });
    assert.equal(latest.saving, false);
  });
});

test('useSettingsDraft keeps queued writes bound to their original save target', async () => {
  await withDom(async ({ root }) => {
    const calls = [];
    const gate = Promise.withResolvers();
    const saveA = (value) => {
      calls.push(['A', value]);
      return gate.promise;
    };
    const saveB = (value) => { calls.push(['B', value]); };
    let state;
    function Harness({ onSave }) {
      state = useSettingsDraft({ source: 0, onSave });
      return null;
    }
    const render = (onSave) => act(async () => { root.render(React.createElement(Harness, { onSave })); });
    await render(saveA);
    const writes = [];
    await act(async () => {
      state.setDraft(1);
      writes.push(state.save());
      state.setDraft(2);
      writes.push(state.save());
    });
    await render(saveA);
    assert.equal(state.save(), writes[1], 'same target and snapshot still share a queued write');
    await render(saveB);
    await act(async () => {
      writes.push(state.save());
      gate.resolve();
      assert.deepEqual(await Promise.all(writes), [true, true, true]);
    });
    assert.deepEqual(calls, [['A', 1], ['A', 2], ['B', 2]]);
  });
});

test('useSettingsDraft recovers from synchronous save errors without editing again', async () => {
  await withDom(async ({ root }) => {
    let state;
    let attempts = 0;
    const failure = new Error('invalid');
    const onSave = () => { if (++attempts === 1) throw failure; };
    function Harness() {
      state = useSettingsDraft({ source: 0, onSave });
      return null;
    }
    await act(async () => { root.render(React.createElement(Harness)); });
    await act(async () => {
      state.setDraft(1);
      assert.equal(await state.save(), false);
    });
    assert.equal(state.error, failure);
    assert.equal(state.saving, false);
    await act(async () => { assert.equal(await state.save(), true); });
    assert.equal(attempts, 2);
    assert.equal(state.error, null);
  });
});

test('useOptimisticSettings permanently retires confirmed writes without a revision', async () => {
  await withDom(async ({ root }) => {
    let state;
    const commits = [];
    function Harness({ enabled }) {
      state = useOptimisticSettings({ source: { enabled }, onCommit: (patch) => { commits.push(patch); } });
      return null;
    }
    const render = (enabled) => act(async () => { root.render(React.createElement(Harness, { enabled })); });
    await render(false);
    await act(async () => { await state.setField('enabled', true); });
    assert.equal(state.value.enabled, true);
    await render(true);
    await render(false);
    assert.equal(state.value.enabled, false);
    await act(async () => { await state.setField('enabled', true); });
    assert.deepEqual(commits, [{ enabled: true }, { enabled: true }]);
  });
});

test('useOptimisticSettings supports custom rejectedMessage', async () => {
  await withDom(async ({ root }) => {
    let state;
    function Harness() {
      state = useOptimisticSettings({
        source: { enabled: false },
        rejectedMessage: '版本冲突，已回滚',
        onCommit: async () => false,
      });
      return null;
    }
    await act(async () => { root.render(React.createElement(Harness)); });
    await act(async () => {
      assert.equal(await state.setField('enabled', true), false);
    });
    assert.equal(state.value.enabled, false);
    assert.match(String(state.errorOf('enabled')), /版本冲突，已回滚/);
  });
});
