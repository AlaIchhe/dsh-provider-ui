import assert from 'node:assert/strict';
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { auditProject } from '../scripts/check-invariants.mjs';

test('layer rules resolve tsx, directories, aliases, generated imports and dynamic imports', t => {
  const dir = mkdtempDisposableSync(path.join(tmpdir(), 'dpui-guards-'));
  t.after(() => dir.remove());
  const put = (file, content) => {
    const target = path.join(dir.path, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  };
  put('tsconfig.json', JSON.stringify({ compilerOptions: { moduleResolution: 'bundler', module: 'esnext',
    jsx: 'react-jsx', paths: { '@ui/*': ['./src/primitives/*'] } } }));
  put('src/tokens/tokens.json', '{"revision":"2026-12-26.1","dshOfficialTokens":[]}');
  put('src/primitives/control/index.tsx', 'export const Button = 1;');
  put('src/index.ts', 'export * from "./primitives/control";');
  put('src/core/types.ts', 'import type {} from "@deepseek-ai/dsh-client-ui-settings/client";');
  assert.deepEqual(auditProject(dir.path), []);
  put('src/tokens/tokens.json', '{"revision":"invalid","dshOfficialTokens":[]}');
  put('src/core/low.ts', 'export * from "@ui/control"; import("../primitives/control/index.js"); import "../index.js";');
  put('src/misc/other.ts', '');
  put('src/generated/bad.ts', 'import "@deepseek-ai/dsh-client-ui-settings/client";');
  put('src/primitives/bad.css', '.dp2-button:is(.oops) { transition: opacity .2s; color: var(--dsw-invalid); background: var(--third-party-token); border-radius: var(--dpui-r-pill); }');
  put('src/primitives/good.css', '.dp2-pill { border-radius: var(--dpui-r-pill); corner-shape: round; }');
  const violations = auditProject(dir.path);
  assert.equal(violations.filter(v => v.includes('[layer-violation]')).length, 3, violations.join('\n'));
  for (const code of ['tokens-revision', 'unknown-layer', 'forbidden-import', 'class-prefix', 'raw-duration', 'dsw-token', 'foreign-token', 'corner-shape']) {
    assert.ok(violations.some(v => v.includes(`[${code}]`)), code);
  }
  assert.ok(!violations.some(v => v.includes('good.css')), violations.join('\n'));
});
