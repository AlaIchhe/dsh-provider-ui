import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  ComposerQuotaPill,
  DirtyBar,
  ModelList,
  Notice,
  PreviewCards,
  QuotaProgressBar,
  SegmentedControl,
  SegmentedQuotaBar,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsTabs,
  Switch,
  UiProvider,
} from '../dist/index.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CDP_BASE = process.env.DSH_CHROME_CDP || 'http://127.0.0.1:33817';

async function createCdpClient() {
  const versionRes = await fetch(`${CDP_BASE}/json/version`);
  if (!versionRes.ok) {
    throw new Error(`Headless Chrome CDP not reachable at ${CDP_BASE}`);
  }

  // Open an isolated tab target so we never touch any existing tab
  const targetRes = await fetch(`${CDP_BASE}/json/new?about:blank`, { method: 'PUT' });
  const target = await targetRes.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);

  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const close = async () => {
    ws.close();
    await fetch(`${CDP_BASE}/json/close/${target.id}`).catch(() => undefined);
  };

  return { send, close };
}

function buildShowcaseHtml(stylesCss) {
  const settingsMarkup = renderToStaticMarkup(
    React.createElement(
      UiProvider,
      { theme: 'light' },
      React.createElement(
        SettingsPage,
        { title: 'Provider Settings', description: 'Native preference row layout' },
        React.createElement(SettingsTabs, {
          tabs: [
            {
              id: 'general',
              label: 'General',
              content: React.createElement(
                React.Fragment,
                null,
                React.createElement(Notice, { kind: 'info' }, 'Connected to host tokens'),
                React.createElement(
                  SettingsGroup,
                  { title: 'Connection' },
                  React.createElement(SettingsRow, {
                    id: 'row-first',
                    title: 'Enable provider',
                    description: 'Route matching models through this provider.',
                    control: React.createElement(Switch, { checked: true, onChange: () => undefined, 'aria-label': 'Enable' }),
                  }),
                  React.createElement(SettingsRow, {
                    id: 'row-second',
                    title: 'Routing mode',
                    description: 'Select latency vs reasoning preference.',
                    controlWidth: 'wide',
                    control: React.createElement(SegmentedControl, {
                      ariaLabel: 'Routing mode',
                      value: 'balanced',
                      onChange: () => undefined,
                      options: [
                        { value: 'fast', label: 'Fast' },
                        { value: 'balanced', label: 'Balanced' },
                        { value: 'deep', label: 'Deep' },
                      ],
                    }),
                  }),
                  React.createElement(SettingsRow, {
                    id: 'row-sub',
                    title: 'Fallback endpoint',
                    description: 'Used when primary endpoint times out.',
                    sub: true,
                    disabled: true,
                    note: 'Enable failover to configure this option.',
                    control: React.createElement(Button, { size: 'sm' }, 'Configure'),
                  }),
                ),
                React.createElement(
                  SettingsGroup,
                  { title: 'Layout Density' },
                  React.createElement(SettingsRow, {
                    title: 'Preset',
                    layout: 'block',
                    control: React.createElement(PreviewCards, {
                      value: 'cozy',
                      onChange: () => undefined,
                      options: [
                        { value: 'compact', label: 'Compact', content: 'Dense rows' },
                        { value: 'cozy', label: 'Cozy', content: 'Native rhythm' },
                      ],
                    }),
                  }),
                ),
                React.createElement(ModelList, {
                  models: [
                    { id: 'gpt-demo', name: 'Demo Pro', group: 'Primary', tags: ['fast'] },
                  ],
                  enabledIds: ['gpt-demo'],
                  onToggle: () => undefined,
                }),
                React.createElement(QuotaProgressBar, { label: 'Daily quota', percent: 62 }),
                React.createElement(SegmentedQuotaBar, {
                  label: 'Breakdown',
                  total: 100,
                  segments: [
                    { id: 'chat', label: 'Chat', value: 45, tone: 'brand' },
                    { id: 'code', label: 'Code', value: 25, tone: 'ok' },
                  ],
                }),
                React.createElement(DirtyBar, { dirty: true, onSave: () => undefined, onDiscard: () => undefined }),
              ),
            },
            { id: 'models', label: 'Models', content: React.createElement('div', null, 'Models') },
            { id: 'quota', label: 'Quota', content: React.createElement('div', null, 'Quota') },
            { id: 'advanced', label: 'Advanced', content: React.createElement('div', null, 'Advanced') },
          ],
        }),
      ),
    ),
  );

  const composerMarkup = renderToStaticMarkup(
    React.createElement(ComposerQuotaPill, { label: '62%', title: 'Quota', percent: 62 }),
  );

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    :root {
      --dsw-alias-bg-base: #ffffff;
      --dsw-alias-bg-layer-1: #f6f7f9;
      --dsw-alias-bg-layer-2: #eceef2;
      --dsw-alias-bg-overlay: #ffffff;
      --dsw-alias-border-l1: rgba(20, 20, 19, 0.16);
      --dsw-alias-border-l2: rgba(20, 20, 19, 0.10);
      --dsw-alias-brand-primary: #2563eb;
      --dsw-alias-label-primary: #141413;
      --dsw-alias-label-secondary: #5f6368;
      --dsw-alias-state-error-primary: #dc2626;
      --dsw-alias-state-idle-primary: #6b7280;
      --dsw-alias-state-success-primary: #16a34a;
      --dsw-alias-state-warn-primary: #d97706;
      --dsw-specific-sidebar-fill: #f5f4ef;
    }
    [data-ds-dark-theme] {
      --dsw-alias-bg-base: #1b1d22;
      --dsw-alias-bg-layer-1: #23262d;
      --dsw-alias-bg-layer-2: #2c303a;
      --dsw-alias-bg-overlay: #262a33;
      --dsw-alias-border-l1: rgba(255, 255, 255, 0.16);
      --dsw-alias-border-l2: rgba(255, 255, 255, 0.10);
      --dsw-alias-label-primary: #f3f4f6;
      --dsw-alias-label-secondary: #9ca3af;
    }
    body {
      margin: 0;
      padding: 24px;
      background: var(--dsw-alias-bg-base);
      font-family: system-ui, -apple-system, sans-serif;
    }
    #shell { width: 680px; }
    #composer {
      position: fixed;
      right: 28px;
      bottom: 24px;
    }
  </style>
  <style data-dpui-style="v2">${stylesCss}</style>
</head>
<body>
  <div id="shell">${settingsMarkup}</div>
  <div id="composer">${composerMarkup}</div>
  <div id="portal-popover-host" data-dpui="v2" style="display: contents;">
    <div id="test-popover" class="dp2-popover" data-open="true" style="width: 280px; height: 150px;">
      <div class="dp2-overlay-head"><strong class="dp2-overlay-title">Quota</strong></div>
      <div class="dp2-overlay-body">62% remaining</div>
    </div>
  </div>
</body>
</html>`;
}

async function run() {
  const stylesCss = await fs.readFile(path.join(rootDir, 'dist/styles.css'), 'utf8');
  const overlayJs = await fs.readFile(path.join(rootDir, 'dist/core/overlay/index.js'), 'utf8');
  const html = buildShowcaseHtml(stylesCss);

  const server = http.createServer((req, res) => {
    if (req.url === '/overlay.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      res.end(overlayJs);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/`;

  const cdp = await createCdpClient();
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Page.navigate', { url });
    await new Promise((resolve) => setTimeout(resolve, 350));

    const evalExpr = async (expression) => {
      const res = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (res.exceptionDetails) {
        throw new Error(`Browser eval failed: ${res.exceptionDetails.text}`);
      }
      return res.result.value;
    };

    // 1. Wide vs narrow @container tab layout + sliding highlight geometry (< 0.5px error)
    const layoutReport = await evalExpr(`(async () => {
      const shell = document.getElementById('shell');
      const tabList = document.querySelector('.dp2-settings-tab-list');
      const measureHighlight = () => {
        const active = tabList.querySelector('[data-active="true"]');
        const gr = tabList.getBoundingClientRect();
        const ir = active.getBoundingClientRect();
        const scale = tabList.offsetWidth ? gr.width / tabList.offsetWidth : 1;
        const x = (ir.left - gr.left) / scale - tabList.clientLeft;
        const y = (ir.top - gr.top) / scale - tabList.clientTop;
        const w = ir.width / scale;
        const h = ir.height / scale;
        tabList.style.setProperty('--dp2-highlight-x', x + 'px');
        tabList.style.setProperty('--dp2-highlight-y', y + 'px');
        tabList.style.setProperty('--dp2-highlight-w', w + 'px');
        tabList.style.setProperty('--dp2-highlight-h', h + 'px');
        tabList.setAttribute('data-has-highlight', 'true');
        const before = getComputedStyle(tabList, '::before');
        return {
          display: getComputedStyle(tabList).display,
          overflow: tabList.scrollWidth > tabList.clientWidth + 1,
          widthDiff: Math.abs(parseFloat(before.width) - ir.width),
          heightDiff: Math.abs(parseFloat(before.height) - ir.height),
        };
      };

      shell.style.width = '680px';
      await new Promise((r) => requestAnimationFrame(r));
      const wide = measureHighlight();

      shell.style.width = '320px';
      await new Promise((r) => requestAnimationFrame(r));
      const narrow = measureHighlight();

      shell.style.width = '680px';
      return { wide, narrow };
    })()`);

    assert.equal(layoutReport.wide.display, 'flex');
    assert.equal(layoutReport.wide.overflow, false);
    assert.ok(layoutReport.wide.widthDiff < 0.5, `Wide pill width diff too large: ${layoutReport.wide.widthDiff}`);
    assert.ok(layoutReport.wide.heightDiff < 0.5, `Wide pill height diff too large: ${layoutReport.wide.heightDiff}`);

    assert.equal(layoutReport.narrow.display, 'grid');
    assert.equal(layoutReport.narrow.overflow, false);
    assert.ok(layoutReport.narrow.widthDiff < 0.5, `Narrow pill width diff too large: ${layoutReport.narrow.widthDiff}`);

    // 2. SettingsRow hairline dividers & disabled-row note legibility
    const rowReport = await evalExpr(`(() => {
      const r1 = document.getElementById('row-first');
      const r2 = document.getElementById('row-second');
      const sub = document.getElementById('row-sub');
      const subCtrl = sub.querySelector('.dp2-settings-row-control');
      const subNote = sub.querySelector('.dp2-settings-row-note');
      return {
        r1TopBorder: parseFloat(getComputedStyle(r1).borderTopWidth),
        r2TopBorder: parseFloat(getComputedStyle(r2).borderTopWidth),
        subTopBorder: parseFloat(getComputedStyle(sub).borderTopWidth),
        subLeftBorder: parseFloat(getComputedStyle(sub).borderLeftWidth),
        subCtrlOpacity: parseFloat(getComputedStyle(subCtrl).opacity),
        subNoteOpacity: parseFloat(getComputedStyle(subNote).opacity),
      };
    })()`);

    assert.equal(rowReport.r1TopBorder, 0);
    assert.ok(rowReport.r2TopBorder > 0);
    assert.equal(rowReport.subTopBorder, 0);
    assert.ok(rowReport.subLeftBorder >= 1);
    assert.ok(rowReport.subCtrlOpacity <= 0.6);
    assert.equal(rowReport.subNoteOpacity, 1);

    // 3. Light vs Dark surface separation + interface font scale responsiveness
    const themeReport = await evalExpr(`(() => {
      const root = document.querySelector('[data-dpui="v2"]');
      const title = document.querySelector('.dp2-settings-title');
      const baseFontSize = parseFloat(getComputedStyle(title).fontSize);

      root.style.setProperty('--dsh-claude-interface-font-scale', '1.25');
      const scaledFontSize = parseFloat(getComputedStyle(title).fontSize);
      root.style.removeProperty('--dsh-claude-interface-font-scale');

      root.setAttribute('data-dpui-theme', 'light');
      const lightSelected = getComputedStyle(root).getPropertyValue('--dpui-selected').trim();
      const lightTrack = getComputedStyle(root).getPropertyValue('--dpui-track').trim();

      document.documentElement.setAttribute('data-ds-dark-theme', '');
      root.setAttribute('data-dpui-theme', 'dark');
      const darkSelected = getComputedStyle(root).getPropertyValue('--dpui-selected').trim();
      const darkTrack = getComputedStyle(root).getPropertyValue('--dpui-track').trim();

      document.documentElement.removeAttribute('data-ds-dark-theme');
      root.setAttribute('data-dpui-theme', 'light');
      return { baseFontSize, scaledFontSize, lightSelected, lightTrack, darkSelected, darkTrack };
    })()`);

    assert.ok(
      Math.abs(themeReport.scaledFontSize / themeReport.baseFontSize - 1.25) < 0.03,
      `Expected ~1.25x font scaling, got ${themeReport.scaledFontSize}/${themeReport.baseFontSize}`,
    );
    assert.notEqual(themeReport.lightSelected, themeReport.lightTrack);
    assert.notEqual(themeReport.darkSelected, themeReport.darkTrack);
    assert.notEqual(themeReport.lightSelected, themeReport.darkSelected);

    // 4. CSS zoom: 1.25 overlay positioning accuracy using real compiled dist/core/overlay/index.js
    const zoomReport = await evalExpr(`(async () => {
      const mod = await import('/overlay.js');
      document.body.style.zoom = '1.25';
      document.body.setAttribute('data-dsh-claude-page-zoom', '1.25');
      await new Promise((r) => requestAnimationFrame(r));

      const factor = mod.pageZoomFactor(document);
      const trigger = document.querySelector('.dp2-quota-pill');
      const popover = document.getElementById('test-popover');
      const anchorRect = mod.inPageRect(trigger.getBoundingClientRect(), factor);
      const vp = mod.pageViewport(window, factor);
      const pos = mod.resolveOverlayPosition(
        anchorRect,
        { width: popover.offsetWidth, height: popover.offsetHeight },
        vp,
        { side: 'above', align: 'end' },
      );

      popover.style.left = pos.left + 'px';
      popover.style.top = pos.top + 'px';
      popover.style.maxHeight = pos.maxHeight + 'px';
      await new Promise((r) => requestAnimationFrame(r));

      const tr = trigger.getBoundingClientRect();
      const pr = popover.getBoundingClientRect();
      return {
        factor,
        side: pos.side,
        rightEdgeDiff: Math.abs(pr.right - tr.right),
        gapPx: tr.top - pr.bottom,
        inViewport: pr.left >= 0 && pr.top >= 0 && pr.right <= window.innerWidth + 1 && pr.bottom <= window.innerHeight + 1,
      };
    })()`);

    assert.equal(zoomReport.factor, 1.25);
    assert.equal(zoomReport.side, 'above');
    assert.equal(zoomReport.inViewport, true);
    assert.ok(zoomReport.rightEdgeDiff < 1.5, `Zoomed popover right edge drifted by ${zoomReport.rightEdgeDiff}px`);
    assert.ok(zoomReport.gapPx >= 8 && zoomReport.gapPx <= 12, `Zoomed popover gap unexpected: ${zoomReport.gapPx}px`);

    console.log('[browser.e2e] ALL CHECKS PASSED (Chrome CDP):');
    console.log('  - wide/narrow @container tab layout & sliding pill (<0.5px):', JSON.stringify(layoutReport));
    console.log('  - native hairline dividers & disabled-row note legibility:', JSON.stringify(rowReport));
    console.log('  - light/dark surface separation & 1.25x font-scale:', JSON.stringify(themeReport));
    console.log('  - zoom=1.25 anchored popover geometry:', JSON.stringify(zoomReport));
  } finally {
    await cdp.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[browser.e2e] FAILED:', err);
  process.exit(1);
});
