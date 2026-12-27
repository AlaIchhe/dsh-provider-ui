import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DirtyBar,
  PreviewCards,
  SegmentedControl,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsTabs,
  UiProvider,
} from '../dist/index.js';
import { withDom } from './dom.mjs';

test('SettingsPage renders native row hierarchy, variants, and readOnly fieldset', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      SettingsPage,
      { title: 'Provider', description: 'Configure credentials', readOnly: true },
      React.createElement(
        SettingsGroup,
        { title: 'General' },
        React.createElement(SettingsRow, {
          title: 'Enabled',
          description: 'Use this provider',
          control: React.createElement('button', { type: 'button' }, 'On'),
        }),
        React.createElement(SettingsRow, {
          title: 'Fallback',
          sub: true,
          disabled: true,
          note: 'Enable parent option first',
        }),
        React.createElement(SettingsRow, {
          title: 'Managed row',
          note: 'Owned by another plugin',
          noteTone: 'accent',
        }),
        React.createElement(SettingsRow, {
          title: 'Warning row',
          note: 'Applies after restart',
          noteTone: 'warn',
        }),
        React.createElement(SettingsRow, {
          title: 'Error note row',
          note: 'Invalid endpoint',
          noteTone: 'error',
        }),
      ),
    ),
  );
  assert.match(html, /data-dpui="v2"/);
  assert.match(html, /dp2-settings-page/);
  assert.match(html, /role="heading" aria-level="2" class="dp2-settings-title"/);
  assert.match(html, /role="heading" aria-level="3" class="dp2-settings-group-title"/);
  assert.doesNotMatch(html, /<h[1-4]\b/);
  assert.match(html, /data-sub="true"/);
  assert.match(html, /dp2-settings-row-note" data-tone="muted"/);
  assert.match(html, /dp2-settings-row-note" data-tone="accent"/);
  assert.match(html, /dp2-settings-row-note" data-tone="warn"/);
  assert.match(html, /dp2-settings-row-note" data-tone="error"/);
  assert.match(html, /dp2-settings-fieldset[^>]*disabled/);
});

test('SettingsRow supports optimistic busy state, inline alert error, and localized retry action', async () => {
  await withDom(async ({ container, root }) => {
    let retried = 0;
    const render = (props) =>
      React.createElement(
        UiProvider,
        { messages: { retry: '重试' } },
        React.createElement(SettingsRow, {
          title: 'Auto routing',
          control: React.createElement('button', { type: 'button' }, 'On'),
          ...props,
        }),
      );

    await act(async () => {
      root.render(render({ busy: true }));
    });
    const row = container.querySelector('.dp2-settings-row');
    assert.equal(row.getAttribute('data-busy'), 'true');
    assert.equal(container.querySelector('.dp2-settings-row-control').getAttribute('aria-busy'), 'true');
    assert.equal(container.querySelector('.dp2-settings-row-error'), null);

    await act(async () => {
      root.render(render({
        busy: false,
        error: 'Save failed: version conflict',
        onRetry: () => { retried += 1; },
      }));
    });
    assert.equal(row.getAttribute('data-error'), 'true');
    const alert = container.querySelector('[role="alert"]');
    assert.ok(alert);
    assert.match(alert.textContent, /Save failed: version conflict/);
    const control = container.querySelector('.dp2-settings-row-control button');
    assert.equal(control.getAttribute('aria-labelledby'), row.querySelector('.dp2-settings-row-title').id);
    assert.equal(control.getAttribute('aria-describedby'), alert.id);
    assert.equal(control.getAttribute('aria-invalid'), 'true');
    const retryBtn = container.querySelector('.dp2-settings-row-retry');
    assert.equal(retryBtn.textContent, '重试');
    assert.equal(retryBtn.disabled, false);

    await act(async () => { retryBtn.click(); });
    assert.equal(retried, 1);

    await act(async () => {
      root.render(render({
        busy: true,
        error: 'Save failed: version conflict',
        onRetry: () => { retried += 1; },
      }));
    });
    assert.equal(container.querySelector('.dp2-settings-row-retry').disabled, true);
    await act(async () => root.render(render({ disabled: true })));
    assert.equal(control.disabled, true);
    assert.ok(control.closest('[inert]'));
  });
});

test('SettingsTabs supports keyboard navigation, directional switching, and keepMounted', async () => {
  await withDom(async ({ container, root, win }) => {
    const selected = [];
    await act(async () => {
      root.render(
        React.createElement(SettingsTabs, {
          defaultValue: 'two',
          onChange: (v) => selected.push(v),
          tabs: [
            { id: 'one', label: 'One', content: React.createElement('div', null, 'First'), keepMounted: true },
            { id: 'disabled', label: 'Off', content: React.createElement('div', null, 'Skip'), disabled: true },
            { id: 'two', label: 'Two', content: React.createElement('div', null, 'Second') },
          ],
        }),
      );
    });

    const tabs = container.querySelectorAll('[role="tab"]');
    assert.equal(tabs.length, 3);
    assert.equal(tabs[2].getAttribute('aria-selected'), 'true');

    // ArrowLeft skips disabled tab and lands on 'one'
    await act(async () => {
      tabs[2].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    assert.deepEqual(selected, ['one']);
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');

    // ArrowRight skips disabled tab and lands back on 'two'
    await act(async () => {
      tabs[0].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    assert.deepEqual(selected, ['one', 'two']);
    assert.equal(tabs[2].getAttribute('aria-selected'), 'true');

    // 'one' stays mounted (hidden) because keepMounted is true
    const panels = container.querySelectorAll('[role="tabpanel"]');
    assert.equal(panels.length, 2);
    assert.equal(panels[0].hidden, true);
    assert.equal(panels[1].hidden, false);
    assert.equal(panels[1].getAttribute('data-direction'), 'forward');
  });
});

test('SegmentedControl supports keyboard navigation (Arrow/Home/End)', async () => {
  await withDom(async ({ container, root, win }) => {
    let value = 'a';
    const render = () =>
      React.createElement(SegmentedControl, {
        ariaLabel: 'Mode',
        value,
        onChange: (next) => {
          value = next;
        },
        options: [
          { value: 'a', label: 'Auto' },
          { value: 'b', label: 'Fast' },
          { value: 'c', label: 'Deep' },
        ],
      });

    await act(async () => root.render(render()));
    const radios = container.querySelectorAll('[role="radio"]');
    assert.equal(radios.length, 3);
    assert.equal(radios[0].getAttribute('aria-checked'), 'true');

    await act(async () => {
      radios[0].dispatchEvent(new win.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    assert.equal(value, 'c');

    await act(async () => root.render(render()));
    await act(async () => {
      container.querySelectorAll('[role="radio"]')[2].dispatchEvent(
        new win.KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    assert.equal(value, 'a');
  });
});

test('PreviewCards and DirtyBar respect pressed semantics and UiProvider messages', async () => {
  await withDom(async ({ container, root }) => {
    let chosen = 'a';
    let saved = 0;
    let discarded = 0;
    await act(async () => {
      root.render(
        React.createElement(
          UiProvider,
          { messages: { save: '保存', discard: '放弃', unsavedChanges: '有未保存更改' } },
          React.createElement(PreviewCards, {
            value: chosen,
            onChange: (next) => { chosen = next; },
            options: [
              { value: 'a', label: 'Compact', content: 'A' },
              { value: 'b', label: 'Cozy', content: 'B' },
            ],
          }),
          React.createElement(DirtyBar, {
            dirty: true,
            onSave: () => { saved += 1; },
            onDiscard: () => { discarded += 1; },
          }),
        ),
      );
    });

    const cards = container.querySelectorAll('.dp2-preview-card');
    assert.equal(cards[0].getAttribute('aria-pressed'), 'true');
    await act(async () => cards[1].click());
    assert.equal(chosen, 'b');

    assert.match(container.textContent ?? '', /有未保存更改/);
    const dirtyButtons = container.querySelectorAll('.dp2-dirty-actions button');
    await act(async () => dirtyButtons[0].click());
    await act(async () => dirtyButtons[1].click());
    assert.equal(discarded, 1);
    assert.equal(saved, 1);
  });
});

test('SettingsTabs preserves directional animation under React.StrictMode controlled updates', async () => {
  await withDom(async ({ container, root, document }) => {
    const tabs = [
      { id: 'general', label: 'General', content: 'General body' },
      { id: 'models', label: 'Models', content: 'Models body' },
    ];
    const render = (value) =>
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(SettingsTabs, { tabs, value, onChange: () => {} }),
      );

    await act(async () => { root.render(render('general')); });
    assert.equal(container.querySelector('[role="tabpanel"]').getAttribute('data-direction'), null);

    await act(async () => { root.render(render('models')); });
    assert.equal(container.querySelector('[role="tabpanel"]').getAttribute('data-direction'), 'forward');

    await act(async () => { root.render(render('general')); });
    assert.equal(container.querySelector('[role="tabpanel"]').getAttribute('data-direction'), 'back');
    await act(async () => { root.render(render('removed')); });
    assert.equal(container.querySelector('[role="tab"]').getAttribute('aria-selected'), 'true');
    assert.equal(container.querySelector('[role="tab"]').tabIndex, 0);
    container.querySelector('[role="tab"]').focus();
    await act(async () => root.render(React.createElement(SettingsTabs, { tabs: tabs.slice(1), value: 'general' })));
    assert.equal(document.activeElement?.textContent, 'Models');
    const outside = document.createElement('button');
    container.append(outside);
    container.querySelector('[role="tabpanel"]').focus();
    await act(async () => outside.focus());
    assert.equal(document.activeElement, outside);
  });
});
