import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  Card,
  Chip,
  CodeBlock,
  ConfirmButton,
  Field,
  Grid,
  KeyValueRow,
  Notice,
  Row,
  SecretInput,
  Select,
  Stack,
  StatusDot,
  Switch,
  Tag,
  TextInput,
  Textarea,
  UiProvider,
} from '../dist/index.js';
import { withDom } from './dom.mjs';

test('Switch stays un-animated (no data-moved) on initial paint and arms only after click', async () => {
  await withDom(async ({ container, root }) => {
    let checked = false;
    const render = () =>
      React.createElement(Switch, {
        checked,
        'aria-label': 'Enable',
        onChange: (next) => {
          checked = next;
        },
      });

    await act(async () => root.render(render()));
    const btn = container.querySelector('button[role="switch"]');
    assert.equal(btn.getAttribute('aria-checked'), 'false');
    assert.equal(btn.getAttribute('data-moved'), null);

    await act(async () => btn.click());
    await act(async () => root.render(render()));
    assert.equal(checked, true);
    assert.equal(btn.getAttribute('aria-checked'), 'true');
    assert.equal(btn.getAttribute('data-moved'), 'true');
  });
});

test('ConfirmButton requires second click, supports Escape cancel, and uses UiProvider messages', async () => {
  await withDom(async ({ container, root, win }) => {
    let confirmed = 0;
    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { messages: { confirm: '确认删除' } },
          React.createElement(ConfirmButton, {
            label: '删除',
            onConfirm: () => {
              confirmed += 1;
            },
          }),
        ),
      ),
    );
    const btn = container.querySelector('button');
    assert.equal(btn.textContent, '删除');

    await act(async () => btn.click());
    assert.equal(confirmed, 0);
    assert.equal(btn.textContent, '确认删除');
    assert.equal(btn.getAttribute('data-confirming'), 'true');

    await act(async () => {
      btn.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(btn.textContent, '删除');

    await act(async () => btn.click());
    await act(async () => btn.click());
    assert.equal(confirmed, 1);
  });
});

test('SecretInput toggles password visibility with localized aria-label', async () => {
  await withDom(async ({ container, root }) => {
    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { messages: { showSecret: '显示', hideSecret: '隐藏' } },
          React.createElement(SecretInput, { defaultValue: 'sk-123' }),
        ),
      ),
    );
    const input = container.querySelector('input');
    const toggle = container.querySelector('button');
    assert.equal(input.type, 'password');
    assert.equal(toggle.getAttribute('aria-label'), '显示');

    await act(async () => toggle.click());
    assert.equal(input.type, 'text');
    assert.equal(toggle.getAttribute('aria-label'), '隐藏');
  });
});

test('CodeBlock handles clipboard success and failure cleanly', async () => {
  await withDom(async ({ container, root }) => {
    let copied = '';
    let errored = false;

    // 1. Failure when clipboard unavailable
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    await act(async () =>
      root.render(
        React.createElement(
          CodeBlock,
          {
            copyText: 'npm i dsh-provider-ui',
            onCopy: (text) => { copied = text; },
            onCopyError: () => { errored = true; },
          },
          'npm i dsh-provider-ui',
        ),
      ),
    );
    const btn = container.querySelector('.dp2-code-block-copy');
    await act(async () => btn.click());
    assert.equal(errored, true);
    assert.equal(btn.getAttribute('data-copy-state'), 'failed');

    // 2. Success when clipboard available
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText: async () => undefined },
      configurable: true,
    });
    await act(async () => btn.click());
    assert.equal(copied, 'npm i dsh-provider-ui');
    assert.equal(btn.getAttribute('data-copy-state'), 'copied');
  });
});

test('Basic form, feedback, and layout primitives render clean SSR markup', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      Stack,
      { gap: '16px' },
      React.createElement(
        Row,
        { between: true },
        React.createElement(Button, { variant: 'primary', loading: true }, 'Save'),
        React.createElement(Tag, { tone: 'ok' }, 'Active'),
        React.createElement(Chip, { active: true }, 'Filter'),
        React.createElement(StatusDot, { tone: 'warn' }),
      ),
      React.createElement(Notice, { kind: 'error' }, 'Failed'),
      React.createElement(
        Field,
        { label: 'Endpoint', required: true, error: 'Required' },
        React.createElement(TextInput, { defaultValue: '' }),
      ),
      React.createElement(Textarea, { defaultValue: 'notes' }),
      React.createElement(Select, { defaultValue: 'a' }, React.createElement('option', { value: 'a' }, 'A')),
      React.createElement(
        Grid,
        { minColumn: '160px' },
        React.createElement(Card, { active: true }, React.createElement(KeyValueRow, { label: 'Region', value: 'US' })),
      ),
    ),
  );
  assert.match(html, /dp2-button/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /dp2-card"[^>]*data-active="true"/);
});

test('Field associates labels with controls without a dangling htmlFor', async () => {
  await withDom(async ({ container, root }) => {
    await act(async () =>
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Field,
            { label: 'Endpoint' },
            React.createElement(TextInput, { defaultValue: '' }),
          ),
          React.createElement(
            Field,
            { as: 'div', label: 'Token', htmlFor: 'token-input' },
            React.createElement(TextInput, { id: 'token-input', defaultValue: '' }),
          ),
          React.createElement(
            Field,
            { as: 'div', label: 'Notes' },
            React.createElement(Textarea, { defaultValue: '' }),
          ),
        ),
      ),
    );

    const fields = container.querySelectorAll('.dp2-field');
    assert.equal(fields.length, 3);

    // Default mode wraps the control in a native <label> so it is associated.
    const wrappingLabel = fields[0].closest('label');
    assert.equal(wrappingLabel, fields[0]);
    assert.equal(wrappingLabel.querySelector('.dp2-field-label')?.textContent, 'Endpoint');
    assert.ok(wrappingLabel.querySelector('input'));

    // Explicit div/htmlFor mode keeps the explicit association.
    const explicit = fields[1];
    assert.equal(explicit.querySelector('label')?.getAttribute('for'), 'token-input');
    assert.equal(explicit.querySelector('input')?.id, 'token-input');

    // Div mode without htmlFor must not emit a dangling label[for].
    assert.equal(fields[2].querySelector('label'), null);
    assert.equal(fields[2].querySelector('.dp2-field-label')?.tagName, 'SPAN');
  });
});

test('SecretInput defaults autoComplete/spellCheck, supports hideOnBlur, and Notice supports dismissible', async () => {
  await withDom(async ({ container, root }) => {
    let controlledDismissed = 0;
    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { locale: 'zh-CN' },
          React.createElement(SecretInput, { defaultValue: 'sk-test', hideOnBlur: true }),
          React.createElement(Notice, { kind: 'ok', dismissible: true }, '已连接'),
          React.createElement(
            Notice,
            {
              kind: 'warn',
              dismissible: true,
              onDismiss: () => { controlledDismissed += 1; },
            },
            '受控提示',
          ),
          React.createElement(KeyValueRow, { label: 'Endpoint', value: 'https://very-long.example/v1' }),
        ),
      ),
    );

    const input = container.querySelector('.dp2-secret-input input');
    const toggle = container.querySelector('.dp2-secret-input-toggle');
    assert.equal(input.getAttribute('autocomplete'), 'off');
    assert.equal(input.getAttribute('spellcheck'), 'false');
    assert.equal(toggle.getAttribute('aria-label'), '显示');

    await act(async () => toggle.click());
    assert.equal(input.type, 'text');
    // Leaving focus to outside node hides the secret when hideOnBlur is true
    await act(async () => {
      input.focus();
      input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    });
    assert.equal(input.type, 'password');

    // Uncontrolled dismissible Notice removes itself; controlled calls onDismiss
    const notices = container.querySelectorAll('.dp2-notice');
    assert.equal(notices.length, 2);
    await act(async () => notices[0].querySelector('.dp2-notice-dismiss').click());
    assert.equal(container.querySelectorAll('.dp2-notice').length, 1);

    await act(async () => container.querySelector('.dp2-notice .dp2-notice-dismiss').click());
    assert.equal(controlledDismissed, 1);
    assert.equal(container.querySelectorAll('.dp2-notice').length, 1);

    // KeyValueRow string value carries full title tooltip
    assert.equal(
      container.querySelector('.dp2-key-value-value').getAttribute('title'),
      'https://very-long.example/v1',
    );
  });
});
