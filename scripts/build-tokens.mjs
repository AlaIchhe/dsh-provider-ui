import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokensPath = path.join(rootDir, 'src/tokens/tokens.json');
const outDir = path.join(rootDir, 'src/tokens/generated');

const spec = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

function decls(entries) {
  return entries.map(([key, value]) => `  ${key}: ${value};`).join('\n');
}

// Root-level tokens that do not depend on body-scoped --dsw-* variables,
// allowing theme plugins to override them on either :root or body.
const rootEntries = [
  ...Object.entries(spec.motion.durations).map(([k, v]) => [`--dpui-dur-${k}`, `${v}ms`]),
  ...Object.entries(spec.motion.easings).map(([k, v]) => [k === 'ease' ? '--dpui-ease' : `--dpui-ease-${k}`, v]),
  ['--dpui-spring', spec.motion.easings.spring],
  ...Object.entries(spec.motion.distances).map(([k, v]) => [`--dpui-dist-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, v]),
  ...Object.entries(spec.motion.scales).map(([k, v]) => [`--dpui-scale-${k}`, v]),
  ...Object.entries(spec.motion.blurs).map(([k, v]) => [`--dpui-blur-${k}`, v]),
  ...Object.entries(spec.layers).map(([k, v]) => [`--dpui-layer-${k}`, String(v)]),
  ['--dpui-control-h', spec.controls.height],
  ['--dpui-control-h-sm', spec.controls.heightSm],
  ['--dpui-menu-row-h', spec.controls.menuRowHeight],
];

const coarseControlEntries = [
  ['--dpui-control-h', spec.controls.coarseHeight],
  ['--dpui-control-h-sm', spec.controls.coarseHeightSm],
];

// Body-level tokens that resolve against official DSH --dsw-* / --ds-* tokens
// declared on :root or body. Declaring defaults on :where(body, :host) inside
// @layer dpui.tokens ensures:
// 1. Official --dsw-* overrides on html or body flow through automatically.
// 2. Unlayered body { --dpui-*: ... } overrides win without [data-dpui="v2"]
//    re-declarations shadowing inherited values.
const lightEntries = Object.entries(spec.surfaces.light).map(([k, v]) => [`--dpui-${k}`, v]);
const fontSizeEntries = Object.entries(spec.fontSizes).map(([k, v]) => [`--dpui-fs-${k}`, v]);
const bodyEntries = [
  ...Object.entries(spec.surfaces.common).map(([k, v]) => [`--dpui-${k}`, v]),
  ...lightEntries,
  ...Object.entries(spec.radii).map(([k, v]) => [`--dpui-r-${k}`, v]),
  ...fontSizeEntries,
];

const darkEntries = Object.entries(spec.surfaces.dark).map(([k, v]) => [`--dpui-${k}`, v]);

const css = [
  '/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT DIRECTLY */',
  ':where(:root, :host) {',
  decls(rootEntries),
  '}',
  '',
  '@media (pointer: coarse) {',
  '  :where(:root, :host) {',
  ...coarseControlEntries.map(([key, value]) => `    ${key}: ${value};`),
  '  }',
  '}',
  '',
  ':where(body, :host) {',
  decls(bodyEntries),
  '}',
  '',
  `/* Re-evaluate --dpui-font-scale at [data-dpui="${spec.version}"] so subtree scaling works on :root, body, or UiRoot */`,
  `:where([data-dpui="${spec.version}"]) {`,
  decls(fontSizeEntries),
  '}',
  '',
  ':where(body[data-ds-dark-theme], html[data-ds-dark-theme] body, html.dark body, body.dark) {',
  decls(darkEntries),
  '}',
  '',
  `/* Explicit subtree theme override only when UiRoot forces a mode differing from document */`,
  `:where([data-dpui="${spec.version}"][data-dpui-theme-force="light"]) {`,
  decls(lightEntries),
  '}',
  '',
  `:where([data-dpui="${spec.version}"][data-dpui-theme-force="dark"]) {`,
  decls(darkEntries),
  '}',
  '',
].join('\n');

const ts = [
  '/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT DIRECTLY */',
  `export const PROVIDER_UI_STYLE_VERSION = ${JSON.stringify(spec.version)} as const;`,
  `export const PROVIDER_UI_STYLE_REVISION = ${JSON.stringify(spec.revision)} as const;`,
  '',
  `export const DSH_OFFICIAL_THEME_TOKENS = ${JSON.stringify(spec.dshOfficialTokens, null, 2)} as const;`,
  '',
  `export const MOTION_DURATION_MS = ${JSON.stringify(spec.motion.durations, null, 2)} as const;`,
  '',
  'export type MotionDurationName = keyof typeof MOTION_DURATION_MS;',
  '',
  'export const MOTION_DURATION_VARS: Readonly<Record<MotionDurationName, string>> = {',
  ...Object.keys(spec.motion.durations).map((k) => `  ${k}: '--dpui-dur-${k}',`),
  '};',
  '',
  `export const LAYER_Z_INDEX = ${JSON.stringify(spec.layers, null, 2)} as const;`,
  '',
].join('\n');

fs.writeFileSync(path.join(outDir, 'tokens.css'), css, 'utf8');
fs.writeFileSync(path.join(outDir, 'tokens.ts'), ts, 'utf8');
console.log(`[build-tokens] generated tokens.css and tokens.ts (${spec.version} @ ${spec.revision})`);
