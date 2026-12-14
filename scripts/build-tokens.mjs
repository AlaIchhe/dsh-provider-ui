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

const commonEntries = [
  ...Object.entries(spec.surfaces.common).map(([k, v]) => [`--dpui-${k}`, v]),
  ...Object.entries(spec.surfaces.light).map(([k, v]) => [`--dpui-${k}`, v]),
  ...Object.entries(spec.radii).map(([k, v]) => [`--dpui-r-${k}`, v]),
  ...Object.entries(spec.fontSizes).map(([k, v]) => [`--dpui-fs-${k}`, v]),
  ...Object.entries(spec.motion.durations).map(([k, v]) => [`--dpui-dur-${k}`, `${v}ms`]),
  ...Object.entries(spec.motion.easings).map(([k, v]) => [k === 'ease' ? '--dpui-ease' : `--dpui-ease-${k}`, v]),
  ['--dpui-spring', spec.motion.easings.spring],
  ...Object.entries(spec.motion.distances).map(([k, v]) => [`--dpui-dist-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, v]),
  ...Object.entries(spec.motion.scales).map(([k, v]) => [`--dpui-scale-${k}`, v]),
  ...Object.entries(spec.motion.blurs).map(([k, v]) => [`--dpui-blur-${k}`, v]),
  ...Object.entries(spec.layers).map(([k, v]) => [`--dpui-layer-${k}`, String(v)]),
];

const darkEntries = Object.entries(spec.surfaces.dark).map(([k, v]) => [`--dpui-${k}`, v]);

const css = [
  '/* AUTO-GENERATED FROM src/tokens/tokens.json — DO NOT EDIT DIRECTLY */',
  `:where([data-dpui="${spec.version}"]) {`,
  decls(commonEntries),
  '}',
  '',
  `:where([data-dpui="${spec.version}"][data-dpui-theme="dark"]),`,
  `:where([data-ds-dark-theme] [data-dpui="${spec.version}"]:not([data-dpui-theme="light"])),`,
  `:where(html.dark [data-dpui="${spec.version}"]:not([data-dpui-theme="light"])) {`,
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
