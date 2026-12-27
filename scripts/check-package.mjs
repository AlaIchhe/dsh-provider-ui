import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const repo = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'));
const temp = mkdtempDisposableSync(path.join(tmpdir(), 'dpui-consumer-'));

try {
  const cwd = realpathSync(temp.path);
  assert(!cwd.startsWith(repo + path.sep), 'Consumer must be outside the checkout');
  const run = { cwd, stdio: 'inherit', timeout: 120_000 };
  const [packed] = JSON.parse(execFileSync('npm', [
    'pack', '--ignore-scripts', '--offline', '--json', '--pack-destination', cwd,
  ], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: run.timeout }));
  assert.equal(packed.name, 'dsh-provider-ui');
  assert.equal(packed.version, manifest.version);

  // Install real copies of the consumer's dependencies, not symlinks into the
  // development tree. Local file specs also work with an empty npm cache.
  const consumer = path.join(cwd, 'package.json');
  writeFileSync(consumer, JSON.stringify({ private: true, type: 'module' }));
  execFileSync('npm', [
    'install', '--offline', '--ignore-scripts', '--install-links', '--strict-peer-deps',
    '--no-audit', '--no-fund', '--no-package-lock', './' + packed.filename,
    ...['react', '@types/react', 'csstype'].map(name => path.join(repo, 'node_modules', name)),
  ], run);

  const fromConsumer = createRequire(consumer);
  const installed = path.join(cwd, 'node_modules', packed.name);
  const pkgPath = fromConsumer.resolve('dsh-provider-ui/package.json');
  assert.equal(realpathSync(pkgPath), path.join(installed, 'package.json'));
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  assert.equal(pkg.version, manifest.version);
  assert.equal(pkg.engines.dsh, `^${pkg.devDependencies['@deepseek-ai/dsh-client-ui-slots']}`);
  assert.deepEqual(pkg.exports, manifest.exports);
  assert.ok(pkg.peerDependencies?.react, 'React must be a peer');
  assert.equal(pkg.dependencies?.react, undefined);
  const react = fromConsumer.resolve('react');
  assert.equal(createRequire(pkgPath).resolve('react'), react, 'React must be shared with the consumer');
  for (const dep of ['react', '@types/react', 'csstype']) {
    const dir = path.join(cwd, 'node_modules', dep);
    assert.equal(realpathSync(dir), dir, `${dep} must be installed locally`);
  }

  const samples = {
    '.': 'Button', './core': 'PROVIDER_UI_STYLES', './context': 'UiProvider',
    './primitives': 'Button', './settings': 'SettingsPage', './models': 'ModelList',
    './quota': 'QuotaProgressBar', './dsh': 'registerProviderSettings',
  };
  const css = fromConsumer.resolve('dsh-provider-ui/styles.css');
  assert.equal(realpathSync(css), path.join(installed, 'dist/styles.css'));
  const styles = readFileSync(css, 'utf8');
  assert.match(styles, /@layer dpui\b/);
  assert.match(styles, /\.dp2-button\b/);
  assert.match(styles, /\.dp2-account\b/);

  // Type-check imports with consumer resolution, then execute the compiled ESM
  // from this same directory so Node exercises the published export map too.
  const imports = [], checks = [];
  for (const key of Object.keys(samples)) assert.ok(pkg.exports[key], `Missing export ${key}`);
  for (const [key, target] of Object.entries(pkg.exports)) {
    if (key === './styles.css' || key === './package.json') continue;
    const specifier = key === '.' ? pkg.name : pkg.name + key.slice(1);
    assert.ok(target.types && target.default, `Missing types or runtime target for ${key}`);
    for (const file of [target.types, target.default]) {
      assert.ok(realpathSync(path.resolve(installed, file)).startsWith(installed + path.sep), file);
    }
    const alias = `entry${imports.length}`;
    imports.push(`import * as ${alias} from ${JSON.stringify(specifier)};`);
    const value = samples[key] ? `${alias}.${samples[key]}` : `Object.keys(${alias}).length`;
    checks.push(`if (!${value}) throw new Error(${JSON.stringify(`Invalid export: ${specifier}`)});`);
  }
  writeFileSync(path.join(cwd, 'smoke.ts'), `
    ${imports.join('\n')}
    import { createElement, type ReactElement } from 'react';
    import { Button, PROVIDER_UI_STYLES } from 'dsh-provider-ui';
    import { AccountCard } from 'dsh-provider-ui/settings';
    import { QuotaGrid, QuotaGroup } from 'dsh-provider-ui/quota';
    createElement(AccountCard, { title: 'Studio' }, createElement(QuotaGrid, null, createElement(QuotaGroup, { title: 'Limits' })));
    const button: ReactElement = createElement(Button, { variant: 'primary' }, 'Save');
    if (!button || PROVIDER_UI_STYLES !== ${JSON.stringify(styles)}) throw new Error('Invalid UI or CSS');
    ${checks.join('\n')}
  `);
  execFileSync(process.execPath, [
    path.join(repo, 'node_modules/typescript/bin/tsc'), '--strict', '--module', 'NodeNext',
    '--target', 'ES2022', '--types', 'react', '--verbatimModuleSyntax', 'smoke.ts',
  ], run);
  execFileSync(process.execPath, ['smoke.js'], run);
  console.log(`[check-package] ${packed.name}@${packed.version}: ${imports.length} typed ESM entries, CSS, package.json and shared React peer OK`);
} finally {
  temp.remove();
}
