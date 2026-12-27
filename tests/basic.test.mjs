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
  EmptyState,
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
  Text,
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

test('Field connects generated labels, descriptions, errors and required state', async () => {
  await withDom(async ({ container, root }) => {
    await act(async () =>
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Field,
            { label: 'Endpoint', description: 'HTTPS only', required: true, error: 'Required' },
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

    const input = fields[0].querySelector('input');
    assert.equal(fields[0].tagName, 'DIV');
    assert.equal(fields[0].querySelector('label')?.getAttribute('for'), input.id);
    assert.deepEqual(input.getAttribute('aria-describedby').split(' '), [
      fields[0].querySelector('.dp2-field-description').id,
      fields[0].querySelector('.dp2-field-error').id,
    ]);
    assert.equal(input.required, true);
    assert.equal(input.getAttribute('aria-invalid'), 'true');

    // Explicit div/htmlFor mode keeps the explicit association.
    const explicit = fields[1];
    assert.equal(explicit.querySelector('label')?.getAttribute('for'), 'token-input');
    assert.equal(explicit.querySelector('input')?.id, 'token-input');

    const textarea = fields[2].querySelector('textarea');
    assert.equal(fields[2].querySelector('label')?.getAttribute('for'), textarea.id);
    assert.ok(textarea.id);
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

test('SecretInput routes layout style/className to outer box, Select renders direct element, and Row supports align', async () => {
  await withDom(async ({ container, root }) => {
    await act(async () =>
      root.render(
        React.createElement(
          Row,
          { align: 'end', wrap: false },
          React.createElement(SecretInput, {
            className: 'outer-secret',
            style: { width: '220px' },
            inputClassName: 'inner-secret',
            defaultValue: 'sk-1',
          }),
          React.createElement(
            Select,
            { className: 'direct-select', style: { width: '140px' }, defaultValue: 'a' },
            React.createElement('option', { value: 'a' }, 'A'),
          ),
        ),
      ),
    );

    const row = container.querySelector('.dp2-row');
    assert.equal(row.getAttribute('data-align'), 'end');
    assert.ok(row.classList.contains('dp2-row-nowrap'));

    const secretWrap = container.querySelector('.dp2-secret-input');
    assert.ok(secretWrap.classList.contains('outer-secret'));
    assert.equal(secretWrap.style.width, '220px');
    const secretInput = secretWrap.querySelector('input');
    assert.ok(secretInput.classList.contains('inner-secret'));
    assert.equal(secretInput.classList.contains('outer-secret'), false);

    // Select renders a direct <select> without an extra wrapper span
    const select = container.querySelector('select.dp2-select');
    assert.equal(select.parentElement, row);
    assert.ok(select.classList.contains('direct-select'));
    assert.equal(select.style.width, '140px');
  });
});

test('Text, EmptyState, and Notice (icon, title, action, dismissible) render semantic structure', async () => {
  await withDom(async ({ container, root }) => {
    let retried = 0;
    await act(async () =>
      root.render(
        React.createElement(
          Stack,
          null,
          React.createElement(
            Text,
            { as: 'p', size: 'xs', tone: 'muted', weight: 'medium', mono: true, truncate: true },
            'sk-123456',
          ),
          React.createElement(EmptyState, {
            icon: React.createElement('span', { className: 'ic' }, 'o'),
            title: 'No accounts yet',
            description: 'Add a provider credential to get started.',
            action: React.createElement(Button, { size: 'sm' }, 'Add account'),
            surface: 'plain',
            align: 'start',
            compact: true,
          }),
          React.createElement(
            Notice,
            {
              kind: 'error',
              icon: React.createElement('span', { className: 'err-ic' }, '!'),
              title: 'Connection failed',
              action: React.createElement(Button, { size: 'sm', onClick: () => { retried += 1; } }, 'Retry'),
              dismissible: true,
            },
            'Timeout reaching upstream.',
          ),
        ),
      ),
    );

    const text = container.querySelector('p.dp2-text');
    assert.equal(text.getAttribute('data-size'), 'xs');
    assert.equal(text.getAttribute('data-tone'), 'muted');
    assert.equal(text.getAttribute('data-weight'), 'medium');
    assert.equal(text.getAttribute('data-mono'), 'true');
    assert.equal(text.getAttribute('data-truncate'), 'true');

    const empty = container.querySelector('.dp2-empty-state');
    assert.equal(empty.getAttribute('data-surface'), 'plain');
    assert.equal(empty.getAttribute('data-align'), 'start');
    assert.equal(empty.getAttribute('data-compact'), 'true');
    assert.equal(empty.querySelector('.dp2-empty-state-title').textContent, 'No accounts yet');
    assert.equal(empty.querySelector('.dp2-empty-state-desc').textContent, 'Add a provider credential to get started.');
    assert.equal(empty.querySelector('.dp2-empty-state-action button').textContent, 'Add account');

    const notice = container.querySelector('.dp2-notice');
    assert.equal(notice.getAttribute('data-has-title'), 'true');
    assert.equal(notice.querySelector('.dp2-notice-icon .err-ic').textContent, '!');
    assert.equal(notice.querySelector('.dp2-notice-title').textContent, 'Connection failed');
    assert.equal(notice.querySelector('.dp2-notice-content').textContent, 'Timeout reaching upstream.');
    const actionBtn = notice.querySelector('.dp2-notice-actions .dp2-button');
    await act(async () => actionBtn.click());
    assert.equal(retried, 1);
    assert.ok(notice.querySelector('.dp2-notice-actions .dp2-notice-dismiss'));
  });
});
