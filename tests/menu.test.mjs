import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import {
  MenuDivider,
  MenuGroup,
  MenuItem,
  MenuRadioItem,
  MenuSwitchItem,
  Popover,
} from '../dist/index.js';
import { withDom } from './dom.mjs';

test('MenuGroup, MenuItem, MenuRadioItem, MenuSwitchItem, and MenuDivider emit DSH-compatible semantics', async () => {
  await withDom(async ({ container, root, document }) => {
    let switched = false;
    let selected = 'fast';

    const render = () =>
      React.createElement(
        'div',
        { role: 'menu' },
        React.createElement(
          MenuGroup,
          { label: 'Routing', sticky: true },
          React.createElement(MenuItem, {
            id: 'acct-item',
            label: 'Account',
            value: 'Work',
            paneKey: 'provider-account',
          }),
          React.createElement(MenuSwitchItem, {
            id: 'cache-switch',
            label: 'Prompt cache',
            description: 'Reuse recent prefixes',
            checked: switched,
            onCheckedChange: (next) => { switched = next; },
          }),
        ),
        React.createElement(MenuDivider),
        React.createElement(
          MenuGroup,
          { label: 'Tier' },
          React.createElement(MenuRadioItem, {
            id: 'tier-fast',
            label: 'Fast',
            checked: selected === 'fast',
            onClick: () => { selected = 'fast'; },
          }),
          React.createElement(MenuRadioItem, {
            id: 'tier-pro',
            label: 'Pro',
            checked: selected === 'pro',
            loading: true,
          }),
        ),
      );

    await act(async () => root.render(render()));

    const groups = container.querySelectorAll('section[role="group"].dp2-menu-group');
    assert.equal(groups.length, 2);
    assert.equal(groups[0].getAttribute('data-sticky'), 'true');
    const headingId = groups[0].getAttribute('aria-labelledby');
    assert.ok(headingId);
    assert.equal(document.getElementById(headingId).textContent, 'Routing');

    // MenuItem with paneKey exposes data-model-menu-pane and auto-renders trailing chevron
    const acct = container.querySelector('#acct-item');
    assert.equal(acct.getAttribute('role'), 'menuitem');
    assert.equal(acct.getAttribute('data-model-menu-pane'), 'provider-account');
    assert.equal(acct.querySelector('.dp2-menu-item-value').textContent, 'Work');
    assert.ok(acct.querySelector('.dp2-menu-item-chevron svg'));

    // MenuSwitchItem is a single accessible button[role="switch"] with armed-motion guard
    const sw = container.querySelector('#cache-switch');
    assert.equal(sw.getAttribute('role'), 'switch');
    assert.equal(sw.getAttribute('aria-checked'), 'false');
    assert.equal(sw.getAttribute('data-moved'), null);
    await act(async () => sw.click());
    await act(async () => root.render(render()));
    assert.equal(switched, true);
    assert.equal(sw.getAttribute('aria-checked'), 'true');
    assert.equal(sw.getAttribute('data-moved'), 'true');

    // MenuRadioItem checked vs loading states
    const fast = container.querySelector('#tier-fast');
    assert.equal(fast.getAttribute('role'), 'menuitemradio');
    assert.equal(fast.getAttribute('aria-checked'), 'true');
    assert.ok(fast.querySelector('.dp2-menu-item-check svg'));

    const pro = container.querySelector('#tier-pro');
    assert.equal(pro.getAttribute('aria-checked'), 'false');
    assert.equal(pro.getAttribute('aria-busy'), 'true');
    assert.equal(pro.disabled, true);
    assert.ok(pro.querySelector('.dp2-menu-item-spinner'));

    assert.ok(container.querySelector('hr[role="separator"].dp2-menu-divider'));
  });
});

test('Popover keyboard navigation works seamlessly across MenuItem, MenuRadioItem, and MenuSwitchItem', async () => {
  await withDom(async ({ container, root, document, win }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    await act(async () =>
      root.render(
        React.createElement(
          Popover,
          {
            trigger: React.createElement('button', { type: 'button', id: 'open-menu' }, 'Options'),
            title: 'Model options',
          },
          React.createElement(MenuItem, { id: 'm-1', label: 'Account', paneKey: 'acct' }),
          React.createElement(MenuRadioItem, { id: 'm-2', label: 'Disabled', checked: false, disabled: true }),
          React.createElement(MenuSwitchItem, { id: 'm-3', label: 'Thinking', checked: true }),
        ),
      ),
    );

    await act(async () => container.querySelector('#open-menu').click());
    const panel = container.querySelector('.dp2-popover');
    assert.equal(document.activeElement, panel);

    await act(async () => {
      panel.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    assert.equal(document.activeElement?.id, 'm-1');

    // Skips disabled MenuRadioItem and focuses MenuSwitchItem
    await act(async () => {
      panel.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    assert.equal(document.activeElement?.id, 'm-3');

    await act(async () => {
      panel.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    assert.equal(document.activeElement?.id, 'm-1');
  });
});
