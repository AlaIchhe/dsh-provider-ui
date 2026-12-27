import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act } from 'react';
import {
  AccountCard,
  ComposerQuotaPill,
  ModelList,
  QuotaGrid,
  QuotaGroup,
  QuotaProgressBar,
  SegmentedQuotaBar,
  TurnUsageLine,
  UiProvider,
  resolveQuotaTone,
} from '../dist/index.js';
import { withDom } from './dom.mjs';

test('AccountCard composes independent actions and labelled quota groups without built-in account policy', async () => {
  await withDom(async ({ container, root }) => {
    const h = React.createElement;
    let clicks = 0;
    await act(async () => root.render(h(UiProvider, null,
      h(AccountCard, { title: 'Studio', subtitle: 'team@example.com',
        actions: h('button', { onClick: () => clicks++ }, 'Choose'), footer: 'Updated' },
      h(QuotaGrid, null, h(QuotaGroup, { title: 'Credits' },
        h(QuotaProgressBar, { label: 'Remaining', percent: 0.224 }),
        h(QuotaProgressBar, { label: 'Points', percent: 0.224, valueText: '4.48 / 2,000' })))),
      h(AccountCard, { title: 'Personal' }))));
    const [card, bare] = container.querySelectorAll('article');
    for (const node of [card, bare, card.querySelector('[role=group]')]) {
      assert.ok(node.querySelector('[id]').id === node.getAttribute('aria-labelledby'));
    }
    assert.notEqual(card.getAttribute('aria-labelledby'), bare.getAttribute('aria-labelledby'));
    assert.equal(bare.textContent, 'Personal');
    assert.equal(card.querySelector('.dp2-account-footer').textContent, 'Updated');
    card.querySelector('button').click();
    assert.equal(clicks, 1);
    assert.equal(card.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), '0.224');
    assert.deepEqual([...card.querySelectorAll('.dp2-quota-bar-value')].map(el => el.textContent), ['<1%', '4.48 / 2,000']);
  });
});

test('resolveQuotaTone distinguishes 0% error from unknown, disabled, and stale', () => {
  assert.equal(resolveQuotaTone(0), 'error');
  assert.equal(resolveQuotaTone(10), 'error');
  assert.equal(resolveQuotaTone(25), 'warn');
  assert.equal(resolveQuotaTone(75), 'ok');
  assert.equal(resolveQuotaTone(null), 'idle');
  assert.equal(resolveQuotaTone(undefined), 'idle');
  assert.equal(resolveQuotaTone(Number.NaN), 'idle');
  assert.equal(resolveQuotaTone(90, { stale: true }), 'warn');
  assert.equal(resolveQuotaTone(90, { disabled: true }), 'idle');
});

test('ModelList supports search, group folding, filtered-only batch toggle, and row actions', async () => {
  await withDom(async ({ container, root, document }) => {
    const models = [
      { id: 'm-fast', name: 'Fast Model', group: 'Core', tags: ['fast'] },
      { id: 'm-pro', name: 'Pro Model', group: 'Core', tags: [{ label: 'new', tone: 'brand' }] },
      { id: 'm-locked', name: 'Locked Model', group: 'Legacy', disabled: true },
    ];
    let enabled = new Set(['m-fast']);
    const toggled = [];
    const batchCalls = [];
    let search = '';

    const render = () =>
      React.createElement(ModelList, {
        models,
        enabledIds: enabled,
        search,
        onSearchChange: (q) => { search = q; },
        onToggle: (id, next) => {
          toggled.push([id, next]);
          enabled = new Set(enabled);
          if (next) enabled.add(id);
          else enabled.delete(id);
        },
        onBatchToggle: (ids, next) => {
          batchCalls.push([ids, next]);
        },
        renderActions: (model) =>
          React.createElement('span', { className: 'custom-row-action' }, model.id),
      });

    await act(async () => root.render(render()));
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 3);
    assert.equal(container.querySelectorAll('.custom-row-action').length, 3);

    // Collapse 'Core' group
    const groupButtons = container.querySelectorAll('.dp2-model-group-toggle');
    await act(async () => groupButtons[0].click());
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);
    await act(async () => groupButtons[0].click());
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 3);

    // Filter to 'Pro' -> batch enable only includes actionable filtered 'm-pro'
    search = 'pro';
    await act(async () => root.render(render()));
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);

    const enableAllBtn = Array.from(container.querySelectorAll('.dp2-model-toolbar-actions button')).find(
      (b) => b.textContent === 'Enable all (1)',
    );
    await act(async () => enableAllBtn.click());
    assert.deepEqual(batchCalls, [[['m-pro'], true]]);

    // Clear search button resets query
    await act(async () => container.querySelector('.dp2-model-search-clear').click());
    assert.equal(search, '');
    assert.equal(document.activeElement, container.querySelector('.dp2-model-search input'));
  });
});

test('QuotaProgressBar, SegmentedQuotaBar, and ComposerQuotaPill render accurately', async () => {
  await withDom(async ({ container, root, document }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let refreshed = 0;

    await act(async () =>
      root.render(
        React.createElement(
          ComposerQuotaPill,
          {
            label: '68%',
            title: 'Quota',
            percent: 68,
            onRefresh: () => { refreshed += 1; },
          },
          React.createElement(QuotaProgressBar, { label: 'Primary', percent: 0 }),
          React.createElement(QuotaProgressBar, { label: 'Unknown', percent: null }),
          React.createElement(SegmentedQuotaBar, {
            label: 'Usage',
            total: 100,
            segments: [
              { id: 'a', label: 'Chat', value: 40, tone: 'brand', valueText: '40%' },
              { id: 'b', label: 'Code', value: 20, tone: 'ok', valueText: '20%' },
            ],
          }),
        ),
      ),
    );

    const pill = container.querySelector('.dp2-quota-pill');
    assert.equal(pill.getAttribute('data-tone'), 'ok');
    await act(async () => pill.click());

    const bars = container.querySelectorAll('[role="progressbar"]');
    assert.equal(bars.length, 2);
    assert.equal(bars[0].getAttribute('aria-valuenow'), '0');
    assert.equal(bars[1].getAttribute('aria-valuenow'), null);

    const slices = container.querySelectorAll('.dp2-segmented-quota-slice');
    assert.equal(slices.length, 2);

    const refreshBtn = container.querySelector('.dp2-quota-popover-footer button');
    await act(async () => refreshBtn.click());
    assert.equal(refreshed, 1);
  });
});

test('ComposerQuotaPill renders inline quota bars from percent and miniBars', async () => {
  await withDom(async ({ container, root }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Gemini · 68%',
          title: 'Quota',
          percent: 68,
          tone: 'ok',
        }),
      ),
    );

    let bars = container.querySelectorAll('.dp2-quota-pill .dp2-quota-mini-bar');
    assert.equal(bars.length, 1);
    assert.equal(bars[0].getAttribute('data-tone'), 'ok');
    assert.equal(bars[0].querySelector('.dp2-quota-mini-fill').style.width, '68%');

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Gemini · 10%',
          title: 'Quota',
          percent: 10,
          miniBars: [
            { percent: 80, label: '5h' },
            { percent: 10, label: 'weekly' },
            { percent: null, label: 'unknown', disabled: true },
          ],
        }),
      ),
    );

    bars = container.querySelectorAll('.dp2-quota-pill .dp2-quota-mini-bar');
    assert.equal(bars.length, 3);
    assert.deepEqual(
      Array.from(bars).map((bar) => bar.getAttribute('data-tone')),
      ['ok', 'error', 'idle'],
    );
    assert.deepEqual(
      Array.from(bars).map((bar) => bar.querySelector('.dp2-quota-mini-fill').style.width),
      ['80%', '10%', '0%'],
    );

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Gemini · 68%',
          title: 'Quota',
          percent: 68,
          miniBars: [],
        }),
      ),
    );
    assert.equal(container.querySelectorAll('.dp2-quota-pill .dp2-quota-mini-bar').length, 0);
  });
});

test('ComposerQuotaPill forwards showClose, headerAction, and refreshPlacement', async () => {
  await withDom(async ({ container, root, document }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let refreshed = 0;

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Quota',
          title: 'Usage',
          percent: 50,
          showClose: false,
          refreshPlacement: 'header',
          headerAction: React.createElement('span', { className: 'extra-action' }, 'Info'),
          onRefresh: () => { refreshed += 1; },
        }, 'Details'),
      ),
    );

    await act(async () => container.querySelector('.dp2-quota-pill').click());
    assert.equal(container.querySelector('.dp2-overlay-close'), null);
    assert.equal(container.querySelector('.dp2-quota-popover-footer'), null);
    assert.ok(container.querySelector('.dp2-overlay-actions .extra-action'));
    const headerRefresh = container.querySelector('.dp2-overlay-actions button');
    assert.ok(headerRefresh);
    assert.equal(headerRefresh.getAttribute('data-variant'), 'subtle');
    await act(async () => headerRefresh.click());
    assert.equal(refreshed, 1);

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Quota',
          title: 'Usage',
          percent: 50,
          showClose: true,
          refreshPlacement: 'header',
          onRefresh: () => { refreshed += 1; },
        }, 'Details'),
      ),
    );
    assert.equal(container.querySelector('.dp2-overlay-actions .dp2-button')?.getAttribute('data-variant'), 'ghost');

    await act(async () =>
      root.render(
        React.createElement(ComposerQuotaPill, {
          label: 'Quota',
          title: 'Usage',
          percent: 50,
          refreshPlacement: 'none',
          onRefresh: () => { refreshed += 1; },
        }, 'Details'),
      ),
    );
    assert.equal(container.querySelector('.dp2-quota-popover-footer'), null);
    assert.equal(container.querySelector('.dp2-overlay-actions .dp2-button'), null);
  });
});

test('TurnUsageLine renders pure presentational metrics, approximate marker, loading state, and refresh', async () => {
  await withDom(async ({ container, root }) => {
    // Empty and not loading returns null (matches DSH turnTail contract).
    await act(async () => root.render(React.createElement(TurnUsageLine, { items: [] })));
    assert.equal(container.querySelector('.dp2-turn-usage'), null);

    // Loading with empty items shows placeholder and aria-busy.
    await act(async () =>
      root.render(React.createElement(TurnUsageLine, { items: [], loading: true, loadingLabel: 'Loading…' })),
    );
    const loadingEl = container.querySelector('.dp2-turn-usage');
    assert.ok(loadingEl);
    assert.equal(loadingEl.getAttribute('aria-busy'), 'true');
    assert.equal(loadingEl.textContent, 'Loading…');

    // Full metrics + line approximate + item approximate + tooltip + refresh.
    let refreshed = 0;
    await act(async () =>
      root.render(
        React.createElement(TurnUsageLine, {
          leading: React.createElement('span', { className: 'lead-icon' }, '*'),
          approximate: true,
          approximateLabel: 'Estimated values',
          tooltip: 'Turn usage summary',
          items: [
            { id: 'in', label: 'In', value: '1.2k', tooltip: 'Input tokens' },
            { id: 'out', label: 'Out', value: '340', tone: 'ok', approximate: true },
          ],
          onRefresh: () => { refreshed += 1; },
        }),
      ),
    );
    const el = container.querySelector('.dp2-turn-usage');
    assert.equal(el.getAttribute('title'), 'Turn usage summary');
    assert.equal(el.getAttribute('data-approximate'), 'true');
    assert.equal(el.querySelector('.dp2-turn-usage-approx').getAttribute('aria-label'), 'Estimated values');
    const items = el.querySelectorAll('.dp2-turn-usage-item');
    assert.equal(items.length, 2);
    assert.equal(items[0].getAttribute('title'), 'Input tokens');
    assert.equal(items[1].getAttribute('data-tone'), 'ok');
    assert.ok(items[1].querySelector('.dp2-turn-usage-approx'));

    await act(async () => el.querySelector('.dp2-turn-usage-refresh').click());
    assert.equal(refreshed, 1);
  });
});

test('ModelList auto-expands collapsed groups on search, clears on Escape, renders loading skeletons, and filters enabled-only', async () => {
  await withDom(async ({ container, root, win }) => {
    const models = [
      { id: 'm-fast', name: 'Fast Model', group: 'Core' },
      { id: 'm-pro', name: 'Pro Model', group: 'Core' },
      { id: 'm-leg', name: 'Legacy Model', group: 'Legacy' },
    ];

    // 1. Skeleton rows appear when loading with empty models
    await act(async () => {
      root.render(
        React.createElement(ModelList, {
          models: [],
          enabledIds: [],
          loading: true,
          onToggle: () => {},
        }),
      );
    });
    assert.equal(container.querySelectorAll('.dp2-model-skeleton-row').length, 4);
    assert.equal(container.querySelector('.dp2-model-empty'), null);

    // 2. Collapsed group expands temporarily while searching, and restores when cleared via Escape
    await act(async () => {
      root.render(
        React.createElement(ModelList, {
          key: 'collapsed-case',
          models,
          enabledIds: ['m-pro'],
          defaultCollapsedGroups: ['Core'],
          showEnabledFilter: true,
          onToggle: () => {},
        }),
      );
    });
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);

    const searchInput = container.querySelector('.dp2-model-search input');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
      setter.call(searchInput, 'Pro');
      searchInput.dispatchEvent(new win.Event('input', { bubbles: true }));
    });
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);
    assert.equal(container.querySelector('.dp2-model-row-name').textContent, 'Pro Model');
    assert.match(container.querySelector('.dp2-model-count').textContent, /Matched 1\/3/);

    await act(async () => {
      searchInput.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(searchInput.value, '');
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);
    assert.equal(container.querySelector('.dp2-model-row-name').textContent, 'Legacy Model');

    // 3. Enabled-only chip reveals enabled model even inside default-collapsed group
    const filterChip = container.querySelector('.dp2-model-enabled-filter');
    await act(async () => filterChip.click());
    assert.equal(filterChip.getAttribute('aria-pressed'), 'true');
    assert.equal(container.querySelectorAll('.dp2-model-row').length, 1);
    assert.equal(container.querySelector('.dp2-model-row-name').textContent, 'Pro Model');
  });
});

test('ComposerQuotaPill supports compact mobile presentation and onOpenSettings footer action', async () => {
  await withDom(async ({ container, root, document }) => {
    document.body.setAttribute('data-dpui-motion', 'reduced');
    let openedSettings = 0;

    await act(async () =>
      root.render(
        React.createElement(
          UiProvider,
          { isMobile: true, locale: 'zh-CN' },
          React.createElement(
            ComposerQuotaPill,
            {
              label: '42%',
              title: '额度详情',
              percent: 42,
              stale: true,
              compact: 'auto',
              onRefresh: () => {},
              onOpenSettings: () => { openedSettings += 1; },
            },
            React.createElement(QuotaProgressBar, { label: '日配额', percent: 42 }),
          ),
        ),
      ),
    );

    const pill = container.querySelector('.dp2-quota-pill');
    assert.equal(pill.getAttribute('data-compact'), 'true');
    assert.equal(pill.getAttribute('aria-label'), null);
    assert.equal(pill.querySelector('.dp2-sr-only')?.textContent, '42%');
    assert.equal(pill.querySelector('.dp2-quota-pill-flag'), null);
    assert.ok(pill.querySelector('.dp2-quota-pill-bars'));

    await act(async () => pill.click());
    const footer = container.querySelector('.dp2-quota-popover-footer');
    assert.equal(footer.getAttribute('data-split'), 'true');
    const settingsBtn = footer.querySelector('.dp2-quota-settings-btn');
    assert.equal(settingsBtn.textContent, '设置');

    await act(async () => settingsBtn.click());
    assert.equal(openedSettings, 1);
    assert.equal(container.querySelector('.dp2-popover'), null);
  });
});
