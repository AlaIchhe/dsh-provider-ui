import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CDP_BASE = process.env.DSH_CHROME_CDP || 'http://127.0.0.1:33817';
const ACTION_TIMEOUT_MS = 15_000;
const CDP_PROBE_TIMEOUT_MS = 3_000;

async function buildAppBundle() {
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, 'tests/browser/app.tsx')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    write: false,
    alias: {
      'dsh-provider-ui': path.join(rootDir, 'dist/index.js'),
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });
  return result.outputFiles[0].text;
}

async function isCdpReachable(baseUrl) {
  try {
    const res = await fetch(`${baseUrl}/json/version`, {
      signal: AbortSignal.timeout(CDP_PROBE_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function openBrowserPage() {
  const forcePlaywright = process.env.PLAYWRIGHT_CHROMIUM === '1';

  if (!forcePlaywright && (await isCdpReachable(CDP_BASE))) {
    const browser = await chromium.connectOverCDP(CDP_BASE, { timeout: ACTION_TIMEOUT_MS });
    const context = browser.contexts()[0] ?? (await browser.newContext({ viewport: { width: 1280, height: 800 } }));
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    page.setDefaultTimeout(ACTION_TIMEOUT_MS);
    return {
      mode: `Chrome CDP (${CDP_BASE})`,
      page,
      close: async () => {
        await page.close().catch(() => undefined);
        await browser.close().catch(() => undefined);
      },
    };
  }

  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;
  const browser = await chromium.launch({ headless: true, executablePath, timeout: ACTION_TIMEOUT_MS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(ACTION_TIMEOUT_MS);
  return {
    mode: 'Playwright Chromium',
    page,
    close: async () => {
      await context.close().catch(() => undefined);
      await browser.close().catch(() => undefined);
    },
  };
}

function buildPageHtml(dshThemeCss) {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style data-dsh-official-tokens="true">${dshThemeCss}</style>
  <style>
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
    }
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;
}

async function loadOfficialDshThemeCss() {
  const pkgDir = path.dirname(require.resolve('@deepseek-ai/dsh-client-ui-theme/package.json'));
  const candidates = [
    path.join(pkgDir, 'src/styles/design-platform.css'),
    path.join(pkgDir, 'lib/styles/design-platform.css'),
    path.join(pkgDir, 'dist/styles/design-platform.css'),
  ];
  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, 'utf8');
    } catch {
      // Try next candidate path
    }
  }
  throw new Error(`Unable to locate design-platform.css in ${pkgDir}`);
}

async function run() {
  const [bundleJs, dshThemeCss] = await Promise.all([
    buildAppBundle(),
    loadOfficialDshThemeCss(),
  ]);
  const html = buildPageHtml(dshThemeCss);

  const server = http.createServer((req, res) => {
    if (req.url === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(bundleJs);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/`;

  const session = await openBrowserPage();
  const { page } = session;
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(new Error(`console.error: ${msg.text()}`));
  });

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.firstPaint));

    // 1. Auto-mounted stylesheet + zero-animation first paint + armed Switch transition
    const firstPaint = await page.evaluate(() => ({
      styleMounted: Boolean(document.querySelector('style[data-dpui-style="v2"]')),
      firstPaint: window.firstPaint,
    }));
    assert.equal(firstPaint.styleMounted, true, 'UiRoot must auto-mount PROVIDER_UI_STYLES');
    assert.equal(firstPaint.firstPaint.placed, 'true');
    assert.equal(firstPaint.firstPaint.animated, false);
    assert.equal(firstPaint.firstPaint.duration, '0s');
    assert.equal(firstPaint.firstPaint.moved, false);

    await page.click('[role="switch"]');
    const switchState = await page.evaluate(() => {
      const el = document.querySelector('[role="switch"]');
      return {
        checked: el?.getAttribute('aria-checked'),
        moved: el?.hasAttribute('data-moved'),
      };
    });
    assert.equal(switchState.checked, 'true');
    assert.equal(switchState.moved, true);

    // 2. Real ResizeObserver + @container wide/narrow layout + sliding pill geometry (< 0.5px)
    const measureHighlight = () =>
      page.evaluate(async () => {
        // Let ResizeObserver -> reflow() rAF -> style recalc start any ::before transition, then wait for it to finish.
        for (let i = 0; i < 3; i += 1) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        const tabList = document.querySelector('[role="tablist"]');
        for (let round = 0; round < 4; round += 1) {
          const running = document.getAnimations().filter((a) => a.playState === 'running');
          if (running.length === 0) break;
          await Promise.allSettled(running.map((a) => a.finished));
          await new Promise((r) => requestAnimationFrame(r));
        }
        const active = tabList.querySelector('[aria-selected="true"]');
        const gr = tabList.getBoundingClientRect();
        const ir = active.getBoundingClientRect();
        const before = getComputedStyle(tabList, '::before');
        const expectedX = ir.left - gr.left - tabList.clientLeft;
        const expectedY = ir.top - gr.top - tabList.clientTop;
        const actualX = parseFloat(tabList.style.getPropertyValue('--dp2-highlight-x'));
        const actualY = parseFloat(tabList.style.getPropertyValue('--dp2-highlight-y'));
        return {
          display: getComputedStyle(tabList).display,
          overflow: tabList.scrollWidth > tabList.clientWidth + 1,
          scrollWidth: tabList.scrollWidth,
          clientWidth: tabList.clientWidth,
          animated: tabList.hasAttribute('data-pill-animated'),
          widthDiff: Math.abs(parseFloat(before.width) - ir.width),
          heightDiff: Math.abs(parseFloat(before.height) - ir.height),
          xDiff: Math.abs(actualX - expectedX),
          yDiff: Math.abs(actualY - expectedY),
          selectedLabel: active.textContent?.trim(),
        };
      });

    const wide = await measureHighlight();
    assert.equal(wide.display, 'flex');
    assert.equal(wide.overflow, false);
    assert.ok(wide.widthDiff < 0.5, `Wide pill width diff too large: ${wide.widthDiff}`);
    assert.ok(wide.heightDiff < 0.5, `Wide pill height diff too large: ${wide.heightDiff}`);
    assert.ok(wide.xDiff < 0.5, `Wide pill x diff too large: ${wide.xDiff}`);

    // Click second tab to exercise real React state + sliding pill relocation + ModelList toolbar alignment
    await page.click('[role="tab"]:has-text("Models")');
    const switched = await measureHighlight();
    assert.equal(switched.selectedLabel, 'Models');
    assert.equal(switched.animated, true);
    assert.ok(switched.widthDiff < 0.5, `Switched pill width diff too large: ${switched.widthDiff}`);
    assert.ok(switched.xDiff < 0.5, `Switched pill x diff too large: ${switched.xDiff}`);
    const toolbarAlign = await page.evaluate(() => {
      const input = document.querySelector('.dp2-model-search .dp2-input');
      const btn = document.querySelector('.dp2-model-toolbar-actions .dp2-button');
      return {
        inputH: Math.round(input.getBoundingClientRect().height),
        btnH: Math.round(btn.getBoundingClientRect().height),
        inputRadius: getComputedStyle(input).borderRadius,
        btnRadius: getComputedStyle(btn).borderRadius,
      };
    });
    assert.equal(toolbarAlign.inputH, toolbarAlign.btnH, JSON.stringify(toolbarAlign));
    assert.equal(toolbarAlign.inputRadius, toolbarAlign.btnRadius, JSON.stringify(toolbarAlign));

    // Resize container to 320px: ResizeObserver must track @container grid layout automatically
    await page.evaluate(() => {
      document.getElementById('shell').style.width = '320px';
    });
    const narrow = await measureHighlight();
    assert.equal(narrow.display, 'grid', JSON.stringify(narrow));
    assert.equal(narrow.overflow, false, JSON.stringify(narrow));
    assert.ok(narrow.widthDiff < 0.5, `Narrow pill width diff too large: ${narrow.widthDiff}`);
    assert.ok(narrow.xDiff < 0.5, `Narrow pill x diff too large: ${narrow.xDiff}`);
    assert.ok(narrow.yDiff < 0.5, `Narrow pill y diff too large: ${narrow.yDiff}`);

    // Restore wide container & verify inline Row controls + unified control heights + Menu rows in Quota tab
    await page.evaluate(() => {
      document.getElementById('shell').style.width = '680px';
    });
    await page.click('[role="tab"]:has-text("Quota")');
    const inlineRowReport = await page.evaluate(() => {
      const text = document.getElementById('row-text').getBoundingClientRect();
      const secretBox = document.querySelector('#inline-controls-row .dp2-secret-input').getBoundingClientRect();
      const select = document.getElementById('row-select').getBoundingClientRect();
      const btn = document.getElementById('row-save').getBoundingClientRect();
      const menuItem = document.querySelector('#menu-showcase .dp2-menu-item').getBoundingClientRect();
      return {
        singleLine:
          Math.abs(text.top - btn.top) < 2 &&
          Math.abs(secretBox.top - btn.top) < 2 &&
          Math.abs(select.top - btn.top) < 2,
        textH: Math.round(text.height),
        secretH: Math.round(secretBox.height),
        selectH: Math.round(select.height),
        btnH: Math.round(btn.height),
        secretW: Math.round(secretBox.width),
        selectW: Math.round(select.width),
        menuItemH: Math.round(menuItem.height),
      };
    });
    assert.equal(inlineRowReport.singleLine, true, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.textH, inlineRowReport.btnH, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.secretH, inlineRowReport.btnH, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.selectH, inlineRowReport.btnH, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.secretW, 200, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.selectW, 110, JSON.stringify(inlineRowReport));
    assert.equal(inlineRowReport.menuItemH, 34, JSON.stringify(inlineRowReport));

    const account = page.locator('#accounts article').first();
    await account.evaluate(el => {
      el.querySelector('.dp2-account-subtitle').textContent = 'long-identifier'.repeat(12);
    });
    for (const [width, columns] of [[640, 2], [320, 1]]) {
      const layout = await account.evaluate((el, cardWidth) => {
        el.style.width = `${cardWidth}px`;
        const [first, second] = el.querySelectorAll('.dp2-quota-group');
        const subtitle = el.querySelector('.dp2-account-subtitle');
        return {
          columns: first.offsetTop === second.offsetTop ? 2 : 1,
          clipped: subtitle.scrollWidth > subtitle.clientWidth,
          overflow: el.scrollWidth > el.clientWidth,
          actions: el.querySelector('.dp2-account-actions').getBoundingClientRect().right <= el.getBoundingClientRect().right,
        };
      }, width);
      assert.deepEqual(layout, { columns, clipped: true, overflow: false, actions: true });
    }
    const compact = await page.locator('#accounts article').last().evaluate(el => {
      el.style.width = '320px';
      const identity = el.querySelector('.dp2-account-identity').getBoundingClientRect();
      const actions = el.querySelector('.dp2-account-actions').getBoundingClientRect();
      return actions.top < identity.bottom && actions.left >= identity.right;
    });
    assert.ok(compact, 'Short actions without status should share the identity row');

    await page.click('[role="tab"]:has-text("General")');

    // 3. SettingsRow hairline dividers, disabled sub-row note legibility, and visual baseline invariants
    const rowReport = await page.evaluate(() => {
      const pageEl = document.querySelector('.dp2-settings-page');
      const tabList = document.querySelector('[role="tablist"]');
      const tag = document.getElementById('sample-tag');
      const openBtn = document.getElementById('open-modal');
      const r1 = document.getElementById('first');
      const r2 = document.getElementById('second');
      const sub = document.getElementById('sub');
      const subCtrl = sub.querySelector('.dp2-settings-row-control');
      const subNote = sub.querySelector('.dp2-settings-row-note');
      const root = document.querySelector('[data-dpui="v2"]');
      const rootCs = getComputedStyle(root);
      return {
        pagePaddingTop: parseFloat(getComputedStyle(pageEl).paddingTop),
        tabListBorder: parseFloat(getComputedStyle(tabList).borderTopWidth),
        tagBorder: parseFloat(getComputedStyle(tag).borderTopWidth),
        buttonShadow: getComputedStyle(openBtn).boxShadow,
        dpuiLine: rootCs.getPropertyValue('--dpui-line').trim(),
        dswBorderL1: rootCs.getPropertyValue('--dsw-alias-border-l1').trim(),
        r1TopBorder: parseFloat(getComputedStyle(r1).borderTopWidth),
        r2TopBorder: parseFloat(getComputedStyle(r2).borderTopWidth),
        subTopBorder: parseFloat(getComputedStyle(sub).borderTopWidth),
        subLeftBorder: parseFloat(getComputedStyle(sub).borderLeftWidth),
        subCtrlOpacity: parseFloat(getComputedStyle(subCtrl).opacity),
        subNoteOpacity: parseFloat(getComputedStyle(subNote).opacity),
        subNoteTone: subNote.getAttribute('data-tone'),
      };
    });
    assert.equal(rowReport.pagePaddingTop, 16);
    assert.equal(rowReport.tabListBorder, 0);
    assert.equal(rowReport.tagBorder, 0);
    assert.equal(rowReport.buttonShadow, 'none');
    assert.equal(rowReport.dpuiLine, rowReport.dswBorderL1, 'Hairline --dpui-line must track --dsw-alias-border-l1, not heavier l2');
    assert.equal(rowReport.r1TopBorder, 0);
    assert.ok(rowReport.r2TopBorder > 0);
    assert.equal(rowReport.subTopBorder, 0);
    assert.ok(rowReport.subLeftBorder >= 1);
    assert.ok(rowReport.subCtrlOpacity <= 0.6);
    assert.equal(rowReport.subNoteOpacity, 1);
    assert.equal(rowReport.subNoteTone, 'muted');

    // 4. Official DSH design-platform.css light/dark tokens + UiRoot MutationObserver + font-scale
    const lightReport = await page.evaluate(() => {
      const root = document.querySelector('[data-dpui="v2"]');
      const title = document.querySelector('.dp2-settings-title');
      const baseFontSize = parseFloat(getComputedStyle(title).fontSize);

      root.style.setProperty('--dpui-font-scale', '1.25');
      const scaledFontSize = parseFloat(getComputedStyle(title).fontSize);
      root.style.removeProperty('--dpui-font-scale');

      return {
        baseFontSize,
        scaledFontSize,
        lightAttr: root.getAttribute('data-dpui-theme'),
        lightSelected: getComputedStyle(root).getPropertyValue('--dpui-selected').trim(),
        lightTrack: getComputedStyle(root).getPropertyValue('--dpui-track').trim(),
      };
    });

    // Toggle official DSH dark marker on body; UiRoot MutationObserver must react automatically.
    await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
    await page.waitForFunction(
      () => document.querySelector('[data-dpui="v2"]')?.getAttribute('data-dpui-theme') === 'dark',
    );
    const darkReport = await page.evaluate(() => {
      const root = document.querySelector('[data-dpui="v2"]');
      return {
        darkAttr: root.getAttribute('data-dpui-theme'),
        darkSelected: getComputedStyle(root).getPropertyValue('--dpui-selected').trim(),
        darkTrack: getComputedStyle(root).getPropertyValue('--dpui-track').trim(),
      };
    });

    await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'));
    await page.waitForFunction(
      () => document.querySelector('[data-dpui="v2"]')?.getAttribute('data-dpui-theme') === null,
    );
    const themeReport = { ...lightReport, ...darkReport, restoredAttr: null };
    assert.ok(
      Math.abs(themeReport.scaledFontSize / themeReport.baseFontSize - 1.25) < 0.03,
      `Expected ~1.25x font scaling, got ${themeReport.scaledFontSize}/${themeReport.baseFontSize}`,
    );
    assert.equal(themeReport.lightAttr, null);
    assert.equal(themeReport.darkAttr, 'dark');
    assert.notEqual(themeReport.lightSelected, themeReport.lightTrack);
    assert.notEqual(themeReport.darkSelected, themeReport.darkTrack);
    assert.notEqual(themeReport.lightSelected, themeReport.darkSelected);

    // 5. Real hydrated ComposerQuotaPill -> Popover in DSH DocumentPortal under CSS zoom: 1.25
    await page.evaluate(async () => {
      document.body.style.zoom = '1.25';
      await new Promise((r) => requestAnimationFrame(r));
    });
    await page.click('.dp2-quota-pill');
    await page.waitForSelector('body > [data-document-portal] [data-dpui="v2"] .dp2-popover[data-open="true"]');

    const popoverReport = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const trigger = document.querySelector('.dp2-quota-pill');
      const popover = document.querySelector('body > [data-document-portal] [data-dpui="v2"] .dp2-popover');
      await Promise.all(popover.getAnimations().map((anim) => anim.finished.catch(() => undefined)));
      const tr = trigger.getBoundingClientRect();
      const pr = popover.getBoundingClientRect();
      const bar = trigger.querySelector('.dp2-quota-mini-bar');
      const fill = trigger.querySelector('.dp2-quota-mini-fill');
      const br = bar?.getBoundingClientRect();
      const fr = fill?.getBoundingClientRect();
      return {
        text: popover.textContent?.trim(),
        registrySize: window.overlayRegistrySize(),
        sideAbove: pr.bottom < tr.top,
        gapPx: tr.top - pr.bottom,
        rightEdgeDiff: Math.abs(pr.right - tr.right),
        inViewport:
          pr.left >= 0 &&
          pr.top >= 0 &&
          pr.right <= window.innerWidth + 1 &&
          pr.bottom <= window.innerHeight + 1,
        inlineBar: br && fr
          ? { width: br.width, height: br.height, fillRatio: fr.width / br.width }
          : null,
      };
    });
    assert.ok(popoverReport.text?.includes('Actual popover content'));
    assert.deepEqual(popoverReport.registrySize, { modals: 0, popovers: 1 });
    assert.equal(popoverReport.sideAbove, true);
    assert.equal(popoverReport.inViewport, true);
    assert.ok(popoverReport.inlineBar, 'ComposerQuotaPill must render an inline quota bar for a known percent');
    assert.ok(popoverReport.inlineBar.width > 10 && popoverReport.inlineBar.height > 2, 'Inline quota bar must have visible dimensions');
    assert.ok(
      Math.abs(popoverReport.inlineBar.fillRatio - 0.62) < 0.03,
      `Inline quota bar fill must reflect percent 62%, got ratio ${popoverReport.inlineBar.fillRatio}`,
    );
    assert.ok(popoverReport.rightEdgeDiff < 2.5, `Zoomed popover right edge drifted by ${popoverReport.rightEdgeDiff}px`);
    assert.ok(popoverReport.gapPx >= 6 && popoverReport.gapPx <= 16, `Zoomed popover gap unexpected: ${popoverReport.gapPx}px`);

    // Escape closes Popover inside DocumentPortal and restores focus to trigger
    await page.keyboard.press('Escape');
    await page.waitForSelector('body > [data-document-portal] .dp2-popover', { state: 'detached' });
    const afterPopoverEsc = await page.evaluate(() => ({
      registrySize: window.overlayRegistrySize(),
      focusRestored: document.activeElement === document.querySelector('.dp2-quota-pill'),
    }));
    assert.deepEqual(afterPopoverEsc.registrySize, { modals: 0, popovers: 0 });
    assert.equal(afterPopoverEsc.focusRestored, true);

    await page.evaluate(() => {
      document.body.style.zoom = '';
    });

    // 6. Real hydrated Modal in DSH DocumentPortal: focus trap, Escape, focus restore
    await page.focus('#open-modal');
    await page.click('#open-modal');
    await page.waitForSelector('body > [data-document-portal] [role="dialog"][aria-modal="true"]');

    const modalOpened = await page.evaluate(() => {
      const dialog = document.querySelector('body > [data-document-portal] [role="dialog"][aria-modal="true"]');
      return {
        registrySize: window.overlayRegistrySize(),
        title: dialog?.textContent?.includes('Live modal'),
        focusInside: Boolean(dialog?.contains(document.activeElement)),
      };
    });
    assert.deepEqual(modalOpened.registrySize, { modals: 1, popovers: 0 });
    assert.equal(modalOpened.title, true);
    assert.equal(modalOpened.focusInside, true);

    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press('Tab');
      const trapped = await page.evaluate(() => {
        const dialog = document.querySelector('body > [data-document-portal] [role="dialog"][aria-modal="true"]');
        return Boolean(dialog?.contains(document.activeElement));
      });
      assert.equal(trapped, true, `Focus escaped Modal on Tab #${i + 1}`);
    }

    await page.keyboard.press('Escape');
    await page.waitForSelector('body > [data-document-portal] [role="dialog"][aria-modal="true"]', { state: 'detached' });
    const afterModalEsc = await page.evaluate(() => ({
      registrySize: window.overlayRegistrySize(),
      focusRestored: document.activeElement === document.getElementById('open-modal'),
    }));
    assert.deepEqual(afterModalEsc.registrySize, { modals: 0, popovers: 0 });
    assert.equal(afterModalEsc.focusRestored, true);

    // 6.5 Theme Override Contract: official --dsw-*, body-level --dpui-*, and earlier unlayered .dp2-* rules
    await page.mouse.move(0, 0);
    const overrideReport = await page.evaluate(() => {
      document.body.setAttribute('data-dpui-motion', 'reduced');
      const earlierStyle = document.createElement('style');
      earlierStyle.id = 'dpui-theme-override-earlier';
      earlierStyle.textContent = `
        body {
          --dpui-plate: rgb(250, 240, 245);
          --dpui-plate-hover: rgb(245, 230, 238);
        }
        .dp2-button {
          letter-spacing: 1px;
        }
      `;
      // Prepend BEFORE dsh-provider-ui's <style> to prove unlayered beats @layer regardless of order
      document.head.prepend(earlierStyle);

      const themeStyle = document.createElement('style');
      themeStyle.id = 'dpui-theme-override-dsw';
      themeStyle.textContent = `
        body {
          --dsw-radius-sm: 2px;
          --dsw-alias-brand-primary: rgb(180, 60, 120);
        }
      `;
      // Append after official DSH design-platform.css, just like a real DSH theme plugin
      document.head.append(themeStyle);

      const btn = document.querySelector('[data-dpui="v2"] .dp2-button');
      const sw = document.querySelector('[data-dpui="v2"] .dp2-switch[data-checked="true"]');
      const report = {
        btnRadius: btn ? getComputedStyle(btn).borderTopLeftRadius : null,
        btnPlateVar: btn ? getComputedStyle(btn).getPropertyValue('--dpui-plate').trim() : null,
        btnBg: btn ? getComputedStyle(btn).backgroundColor : null,
        btnLetterSpacing: btn ? getComputedStyle(btn).letterSpacing : null,
        switchAccent: sw ? getComputedStyle(sw).backgroundColor : null,
      };
      earlierStyle.remove();
      themeStyle.remove();
      document.body.removeAttribute('data-dpui-motion');
      return report;
    });
    assert.equal(overrideReport.btnRadius, '2px', 'Official --dsw-radius-sm must flow into .dp2-button');
    assert.equal(overrideReport.btnPlateVar, 'rgb(250, 240, 245)', 'Unlayered body { --dpui-plate } must penetrate into [data-dpui="v2"]');
    assert.equal(overrideReport.btnBg, 'rgb(250, 240, 245)', 'Painted .dp2-button background must reflect body { --dpui-plate }');
    assert.equal(overrideReport.btnLetterSpacing, '1px', 'Earlier unlayered .dp2-* rule must beat @layer dpui.components');
    assert.equal(overrideReport.switchAccent, 'rgb(180, 60, 120)', 'Official --dsw-alias-brand-primary must flow into Switch');

    // 7. Unmount while an overlay is open must clean up DocumentPortal and overlay registry
    await page.click('.dp2-quota-pill');
    await page.waitForSelector('body > [data-document-portal] .dp2-popover[data-open="true"]');
    const afterUnmount = await page.evaluate(async () => {
      window.unmount();
      await new Promise((r) => requestAnimationFrame(r));
      return {
        registrySize: window.overlayRegistrySize(),
        portalsLeft: document.querySelectorAll('body > [data-document-portal]').length,
        dialogsLeft: document.querySelectorAll('[role="dialog"]').length,
      };
    });
    assert.deepEqual(afterUnmount.registrySize, { modals: 0, popovers: 0 });
    assert.equal(afterUnmount.portalsLeft, 0);
    assert.equal(afterUnmount.dialogsLeft, 0);

    assert.deepEqual(pageErrors, [], `Unexpected browser errors: ${pageErrors.map((e) => e.message).join('; ')}`);

    console.log(`[browser.e2e] ALL CHECKS PASSED (${session.mode}):`);
    console.log('  - first-paint invariants & armed Switch:', JSON.stringify({ firstPaint, switchState }));
    console.log('  - real ResizeObserver @container wide/switched/narrow pill (<0.5px):', JSON.stringify({ wide, switched, narrow }));
    console.log('  - native hairline dividers & disabled sub-row note:', JSON.stringify(rowReport));
    console.log('  - official DSH light/dark tokens + MutationObserver + 1.25x font-scale:', JSON.stringify(themeReport));
    console.log('  - hydrated zoom=1.25 Popover in DSH DocumentPortal + Escape:', JSON.stringify(popoverReport));
    console.log('  - hydrated Modal focus trap + Escape + unmount cleanup:', JSON.stringify({ modalOpened, afterModalEsc, afterUnmount }));
    console.log('  - theme override contract (--dsw-*, body --dpui-*, earlier unlayered .dp2-*):', JSON.stringify(overrideReport));
  } finally {
    await session.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('[browser.e2e] FAILED:', err);
  process.exit(1);
});
