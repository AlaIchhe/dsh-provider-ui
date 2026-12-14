import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');
const tokensSpec = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/tokens/tokens.json'), 'utf8'));
const officialDswSet = new Set(tokensSpec.dshOfficialTokens);

const LAYER_ORDER = new Map([
  ['tokens', 0],
  ['generated', 0],
  ['core', 1],
  ['context', 2],
  ['primitives', 3],
  ['patterns', 4],
  ['adapters', 5],
]);

const FORBIDDEN_PATTERNS = [
  { regex: /@deepseek-ai\/dsh-client-ui-primitives/, reason: 'Forbidden private DSH UI primitives import' },
  { regex: /@deepseek-ai\/dsh-client-/, reason: 'Forbidden runtime DSH client package import (use structural types only)' },
  { regex: /dsh-antigravity|dsh-qwenwork|dsh-hduhelp/i, reason: 'Provider-specific vendor name leaked into UI kit' },
];

const errors = [];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function layerOf(relPath) {
  const parts = relPath.split(path.sep);
  if (parts.length < 2) return null;
  return LAYER_ORDER.has(parts[0]) ? { name: parts[0], rank: LAYER_ORDER.get(parts[0]) } : null;
}

const files = walk(srcDir);

for (const file of files) {
  const rel = path.relative(srcDir, file);
  const content = fs.readFileSync(file, 'utf8');

  // 1. Forbidden patterns across all source files
  if (!rel.startsWith(`generated${path.sep}`)) {
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(content)) {
        errors.push(`[forbidden] ${rel}: ${rule.reason}`);
      }
    }
  }

  // 2. Unidirectional layer import guard for TS/TSX
  if ((file.endsWith('.ts') || file.endsWith('.tsx')) && !rel.startsWith(`generated${path.sep}`)) {
    const fromLayer = layerOf(rel);
    if (fromLayer) {
      const importRegex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
      let match;
      while ((match = importRegex.exec(content)) !== null) {
        const spec = match[1];
        if (!spec.startsWith('.')) continue;
        const resolved = path.resolve(path.dirname(file), spec.replace(/\.js$/, '.ts'));
        const targetRel = path.relative(srcDir, resolved);
        const toLayer = layerOf(targetRel);
        if (toLayer && toLayer.rank > fromLayer.rank) {
          errors.push(
            `[layer-violation] ${rel} (${fromLayer.name}:${fromLayer.rank}) imports ${targetRel} (${toLayer.name}:${toLayer.rank})`,
          );
        }
      }
    }
  }

  // 3. CSS invariants (skip generated tokens.css which legitimately defines palette fallbacks)
  if (file.endsWith('.css')) {
    // Official DSH token whitelist check for ALL CSS files
    const dswRegex = /var\(\s*(--dsw-[a-z0-9-]+)/g;
    let m;
    while ((m = dswRegex.exec(content)) !== null) {
      if (!officialDswSet.has(m[1])) {
        errors.push(`[dsw-token] ${rel}: unknown or non-official DSH token ${m[1]}`);
      }
    }

    if (!rel.startsWith(`tokens${path.sep}`)) {
      const stripped = content.replace(/\/\*[\s\S]*?\*\//g, '');

      // No raw hex colors in component CSS
      const hexMatch = stripped.match(/#[0-9a-fA-F]{3,8}\b/);
      if (hexMatch) {
        errors.push(`[raw-color] ${rel}: raw hex color "${hexMatch[0]}" must live in tokens.json`);
      }

      // No raw rgb/rgba/hsl colors in component CSS
      const rgbMatch = stripped.match(/\b(?:rgba?|hsla?)\s*\(/);
      if (rgbMatch) {
        errors.push(`[raw-color] ${rel}: raw color function "${rgbMatch[0]}" must live in tokens.json`);
      }

      // No raw ms durations in component CSS (must use --dpui-dur-*)
      const msMatch = stripped.match(/(?<![\w-])\d+(?:\.\d+)?ms\b/);
      if (msMatch) {
        errors.push(`[raw-duration] ${rel}: raw duration "${msMatch[0]}" must use var(--dpui-dur-*)`);
      }

      // No hardcoded z-index >= 10 in component CSS (must use --dpui-layer-*)
      const zRegex = /z-index\s*:\s*(\d+)/g;
      let zm;
      while ((zm = zRegex.exec(stripped)) !== null) {
        if (Number(zm[1]) >= 10) {
          errors.push(`[raw-z-index] ${rel}: hardcoded z-index ${zm[1]} must use var(--dpui-layer-*)`);
        }
      }

      // Keyframes must be prefixed dp2-
      const kfRegex = /@keyframes\s+([a-zA-Z0-9_-]+)/g;
      let kfm;
      while ((kfm = kfRegex.exec(stripped)) !== null) {
        if (!kfm[1].startsWith('dp2-')) {
          errors.push(`[keyframe-prefix] ${rel}: @keyframes ${kfm[1]} must start with "dp2-"`);
        }
      }

      // Class selectors must be prefixed .dp2-
      const clsRegex = /(^|[\s,>+~(:])\.([a-zA-Z_-][a-zA-Z0-9_-]*)/gm;
      let cm;
      while ((cm = clsRegex.exec(stripped)) !== null) {
        if (!cm[2].startsWith('dp2-')) {
          errors.push(`[class-prefix] ${rel}: class selector ".${cm[2]}" must start with ".dp2-"`);
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`[check-invariants] FAILED with ${errors.length} violation(s):`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`[check-invariants] OK (${files.length} source files checked)`);
