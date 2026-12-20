import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Modal,
  Popover,
  PopoverDivider,
  PopoverItem,
  UiProvider,
  overlayRegistrySize,
} from '../dist/index.js';
import { withDom } from './dom.mjs';

test('Popover opens via trigger, renders through Portal inside data-dpui=v2, and closes on Escape/outside click', async () => {
  await withDom(async ({ container, root, document, win, createPortal }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');

    function HostPortal({ children, onKeyDownCapture }) {
      React.useEffect(() => {
        if (!onKeyDownCapture) return;
        document.addEventListener('keydown', onKeyDownCapture, true);
        return () => document.removeEventListener('keydown', onKeyDownCapture, true);
      }, [onKeyDownCapture]);
      return createPortal(children, document.body);
    }

    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { portal: HostPortal, theme: 'dark', messages: { close: '关闭' } },
          React.createElement(
            Popover,
            {
              trigger: React.createElement('button', { type: 'button' }, 'Open'),
              title: 'Menu',
            },
            React.createElement(PopoverItem, { description: 'Details' }, 'Item'),
            React.createElement(PopoverDivider),
          ),
        ),
      ),
    );

    const trigger = container.querySelector('button');
    await act(async () => trigger.click());

    const popover = document.body.querySelector('.dp2-popover');
    assert.ok(popover);
    assert.equal(popover.getAttribute('data-open'), 'true');
    assert.equal(popover.closest('[data-dpui="v2"]')?.getAttribute('data-dpui-theme'), 'dark');
    assert.equal(popover.querySelector('.dp2-overlay-close')?.getAttribute('aria-label'), '关闭');

    await act(async () => {
      document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(document.body.querySelector('.dp2-popover'), null);
    assert.equal(document.activeElement, trigger);

    // Re-open and verify outside pointerdown closes it
    await act(async () => trigger.click());
    assert.ok(document.body.querySelector('.dp2-popover'));
    await act(async () => {
      document.body.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    });
    assert.equal(document.body.querySelector('.dp2-popover'), null);
  });
});

test('Two Popovers are mutually exclusive across the page', async () => {
  await withDom(async ({ container, root, document }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    await act(async () =>
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(Popover, {
            trigger: React.createElement('button', { type: 'button', id: 'p1' }, 'One'),
            title: 'First',
          }, 'Body 1'),
          React.createElement(Popover, {
            trigger: React.createElement('button', { type: 'button', id: 'p2' }, 'Two'),
            title: 'Second',
          }, 'Body 2'),
        ),
      ),
    );

    await act(async () => container.querySelector('#p1').click());
    assert.equal(container.querySelectorAll('.dp2-popover').length, 1);

    await act(async () => container.querySelector('#p2').click());
    const openPopovers = container.querySelectorAll('.dp2-popover');
    assert.equal(openPopovers.length, 1);
    assert.equal(openPopovers[0].getAttribute('aria-label'), 'Second');
  });
});

test('Popover ignores clicks when trigger is inside [inert]', async () => {
  await withDom(async ({ container, root }) => {
    let called = false;
    await act(async () =>
      root.render(
        React.createElement(
          'div',
          { inert: true },
          React.createElement(Popover, {
            trigger: React.createElement('button', { type: 'button' }, 'Open'),
            title: 'Menu',
            onOpenChange: () => { called = true; },
          }, 'Body'),
        ),
      ),
    );
    await act(async () => container.querySelector('button').click());
    assert.equal(called, false);
    assert.equal(container.querySelector('.dp2-popover'), null);
  });
});

test('Popover and Modal expose accessible names for ReactNode titles via aria-labelledby', async () => {
  await withDom(async ({ container, root, document }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    await act(async () =>
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(
            Popover,
            {
              trigger: React.createElement('button', { type: 'button' }, 'Open'),
              title: React.createElement('span', null, 'Rich ', React.createElement('b', null, 'title')),
            },
            'Popover body',
          ),
          React.createElement(
            Modal,
            {
              open: true,
              title: React.createElement('span', null, 'Rich ', React.createElement('b', null, 'modal')),
            },
            'Modal body',
          ),
        ),
      ),
    );

    await act(async () => container.querySelector('button').click());
    const popover = container.querySelector('.dp2-popover');
    assert.ok(popover);
    assert.equal(popover.getAttribute('aria-label'), null);
    const popoverTitle = popover.querySelector('.dp2-overlay-title');
    assert.ok(popoverTitle?.id);
    assert.equal(popover.getAttribute('aria-labelledby'), popoverTitle.id);
    assert.equal(document.getElementById(popoverTitle.id), popoverTitle);
    assert.equal(popoverTitle.textContent, 'Rich title');

    const modal = container.querySelector('.dp2-modal');
    assert.ok(modal);
    assert.equal(modal.getAttribute('aria-label'), null);
    const modalTitle = modal.querySelector('.dp2-overlay-title');
    assert.ok(modalTitle?.id);
    assert.equal(modal.getAttribute('aria-labelledby'), modalTitle.id);
    assert.equal(document.getElementById(modalTitle.id), modalTitle);
    assert.equal(modalTitle.textContent, 'Rich modal');
  });
});

test('Nested Modals close top-only on Escape and clean shared stack on unmount', async () => {
  await withDom(async ({ root, document, win }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let outerOpen = true;
    let innerOpen = true;
    const render = () =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(
          Modal,
          { open: outerOpen, title: 'Outer', onOpenChange: (v) => { outerOpen = v; } },
          React.createElement('button', { type: 'button' }, 'Outer action'),
        ),
        React.createElement(
          Modal,
          { open: innerOpen, title: 'Inner', onOpenChange: (v) => { innerOpen = v; } },
          React.createElement('button', { type: 'button' }, 'Inner action'),
        ),
      );

    await act(async () => root.render(render()));
    assert.equal(overlayRegistrySize().modals, 2);

    await act(async () => {
      document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(innerOpen, false);
    assert.equal(outerOpen, true);

    await act(async () => root.render(render()));
    assert.equal(overlayRegistrySize().modals, 1);

    await act(async () => root.unmount());
    assert.equal(overlayRegistrySize().modals, 0);
  });
});

test('Popover renders SSR trigger semantics without mounting panel', () => {
  const html = renderToStaticMarkup(
    React.createElement(Popover, {
      trigger: React.createElement('button', { type: 'button' }, 'Open'),
      title: 'Title',
    }),
  );
  assert.match(html, /aria-haspopup="dialog"/);
  assert.doesNotMatch(html, /dp2-popover/);
});

test('Popover titleActions render beside the title without joining the accessible name', async () => {
  await withDom(async ({ container, root, document, win }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let refreshes = 0;
    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { messages: { close: '关闭' } },
          React.createElement(
            Popover,
            {
              trigger: React.createElement('button', { type: 'button' }, 'Open'),
              title: 'Quota',
              titleActions: React.createElement(
                'button',
                { type: 'button', id: 'head-refresh', onClick: () => { refreshes += 1; } },
                '刷新',
              ),
            },
            'Popover body',
          ),
        ),
      ),
    );

    await act(async () => container.querySelector('button').click());
    const popover = container.querySelector('.dp2-popover');
    assert.ok(popover);

    const actions = popover.querySelector('.dp2-overlay-actions');
    assert.ok(actions);
    assert.equal(actions.textContent, '刷新');
    // The head slot must never leak into the dialog's accessible name.
    assert.equal(popover.getAttribute('aria-label'), 'Quota');
    assert.equal(popover.querySelector('.dp2-overlay-title')?.textContent, 'Quota');
    // Default behaviour is unchanged: the close button is still rendered.
    assert.ok(popover.querySelector('.dp2-overlay-close'));

    // Interacting with a head action keeps the popover open.
    const headAction = actions.querySelector('#head-refresh');
    assert.ok(headAction);
    await act(async () => {
      headAction.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
      headAction.click();
    });
    assert.equal(refreshes, 1);
    assert.ok(container.querySelector('.dp2-popover'));
  });
});

test('Popover hideClose drops the close button and keeps Escape and outside-click dismissal', async () => {
  await withDom(async ({ container, root, document, win }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { messages: { close: '关闭' } },
          React.createElement(
            Popover,
            {
              trigger: React.createElement('button', { type: 'button' }, 'Open'),
              title: 'Menu',
              hideClose: true,
              titleActions: React.createElement('button', { type: 'button' }, '刷新'),
            },
            'Body',
          ),
        ),
      ),
    );

    const trigger = container.querySelector('button');
    await act(async () => trigger.click());
    const popover = container.querySelector('.dp2-popover');
    assert.ok(popover);
    assert.equal(popover.querySelector('.dp2-overlay-close'), null);
    assert.ok(popover.querySelector('.dp2-overlay-actions'));

    await act(async () => {
      document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(container.querySelector('.dp2-popover'), null);
    assert.equal(document.activeElement, trigger);

    await act(async () => trigger.click());
    assert.ok(container.querySelector('.dp2-popover'));
    await act(async () => {
      container.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
    });
    assert.equal(container.querySelector('.dp2-popover'), null);
  });
});

test('Modal supports titleActions and hideClose while keeping focus trap and Escape dismissal', async () => {
  await withDom(async ({ container, root, document, win }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let open = true;
    await act(async () =>
      root.render(
        React.createElement(
          Modal,
          {
            open: true,
            onOpenChange: (next) => { open = next; },
            title: 'Details',
            hideClose: true,
            titleActions: React.createElement(
              React.Fragment,
              null,
              React.createElement('button', { type: 'button', id: 'head-a' }, 'A'),
              React.createElement('button', { type: 'button', id: 'head-b' }, 'B'),
            ),
          },
          'Modal body',
        ),
      ),
    );

    const modal = container.querySelector('.dp2-modal');
    assert.ok(modal);
    const actions = modal.querySelector('.dp2-overlay-actions');
    assert.ok(actions);
    assert.equal(actions.querySelectorAll('button').length, 2);
    assert.equal(modal.querySelector('.dp2-overlay-close'), null);
    assert.equal(modal.getAttribute('aria-label'), 'Details');
    // With the close button hidden, the first head action becomes the initial focus target.
    assert.equal(document.activeElement?.id, 'head-a');

    await act(async () => {
      document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(open, false);
  });
});
