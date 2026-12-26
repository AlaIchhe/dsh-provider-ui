import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

const LAYER_ORDER = new Map([
  ['tokens', 0],
  ['generated', 0],
  ['core', 1],
  ['context', 2],
  ['primitives', 3],
  ['patterns', 4],
  ['adapters', 5],
]);

const FORBIDDEN_PACKAGE_PATTERNS = [
  { regex: /^@deepseek-ai\/dsh-client-ui-primitives(?:\/|$)/, reason: 'Forbidden private DSH UI primitives import' },
  { regex: /^@deepseek-ai\/dsh-client-[^/]+(?:\/|$)/, reason: 'Forbidden runtime DSH client package import (use type-only imports)' },
];
const FORBIDDEN_VENDOR_TEXT = /dsh-antigravity|dsh-qwenwork|dsh-hduhelp|dsh-claude/i;
const CSS_TIME = /(?<![\w.-])[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:ms|s)\b/gi;
const CSS_HEX_COLOR = /#[0-9a-fA-F]{3,8}\b/;
const CSS_COLOR_FUNCTION = /\b(?:rgba?|hsla?)\s*\(/i;
const FULL_ROUND_RADIUS = /var\(\s*--dpui-r-pill\s*\)|(?:^|\s)(?:50|100)%(?:\s|$)|(?:^|\s)(?:999|[1-9]\d{3,})px(?:\s|$)/i;
const ALLOWED_ROOT_FILES = new Set(['index.ts']);

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function layerFor(relPath) {
  const parts = relPath.split(path.sep);
  if (parts.length === 1 && ALLOWED_ROOT_FILES.has(parts[0])) return { name: 'entry', rank: Infinity };
  const name = parts[0];
  return LAYER_ORDER.has(name) ? { name, rank: LAYER_ORDER.get(name) } : null;
}

function getTsConfig(rootDir) {
  const configPath = path.join(rootDir, 'tsconfig.json');
  if (!fs.existsSync(configPath)) {
    return { options: { moduleResolution: ts.ModuleResolutionKind.NodeNext, module: ts.ModuleKind.NodeNext } };
  }
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  if (read.error) return { error: ts.flattenDiagnosticMessageText(read.error.messageText, '\n') };
  const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, rootDir, undefined, configPath);
  const errors = parsed.errors.map((e) => ts.flattenDiagnosticMessageText(e.messageText, '\n'));
  return { options: parsed.options, errors };
}

function isTypeOnlyImportEquals(node) {
  return Boolean(node.isTypeOnly);
}

function collectModuleSpecifiers(sourceFile) {
  const entries = [];
  const add = (specifier, typeOnly) => {
    if (specifier && ts.isStringLiteralLike(specifier)) {
      entries.push({ specifier: specifier.text, typeOnly });
    }
  };

  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      // verbatimModuleSyntax preserves even `import { type X }` as `import {}`.
      add(node.moduleSpecifier, Boolean(clause?.isTypeOnly));
    } else if (ts.isExportDeclaration(node)) {
      add(node.moduleSpecifier, Boolean(node.isTypeOnly));
    } else if (ts.isImportTypeNode(node)) {
      const argument = node.argument;
      if (ts.isLiteralTypeNode(argument)) add(argument.literal, true);
    } else if (ts.isImportEqualsDeclaration(node)) {
      if (ts.isExternalModuleReference(node.moduleReference)) {
        add(node.moduleReference.expression, isTypeOnlyImportEquals(node));
      }
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0], false);
      else if (ts.isIdentifier(node.expression) && node.expression.text === 'require') add(node.arguments[0], false);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return entries;
}

function inspectCss(content, rel, officialDswSet, errors) {
  const generatedPalette = rel === path.join('tokens', 'generated', 'tokens.css');
  let root;
  try {
    root = postcss.parse(content, { from: rel });
  } catch (error) {
    errors.push(`[css-parse] ${rel}: ${error.reason ?? error.message}`);
    return;
  }

  root.walkDecls((decl) => {
    const value = decl.value;
    const varRegex = /var\(\s*(--[a-z0-9-]+)/gi;
    let match;
    while ((match = varRegex.exec(value)) !== null) {
      const token = match[1];
      if (token.startsWith('--dsw-') || token.startsWith('--ds-')) {
        if (!officialDswSet.has(token)) {
          errors.push(`[dsw-token] ${rel}: unknown or non-official DSH token ${token}`);
        }
      } else if (!token.startsWith('--dpui-') && !token.startsWith('--dp2-')) {
        errors.push(`[foreign-token] ${rel}: non-official external CSS token ${token} is forbidden (only official --dsw-*/--ds-* and --dpui-*/--dp2-* tokens are allowed)`);
      }
    }

    // Token generation intentionally owns its palette fallbacks and duration literals.
    if (generatedPalette) return;

    const hex = value.match(CSS_HEX_COLOR);
    if (hex) errors.push(`[raw-color] ${rel}: raw hex color "${hex[0]}" must live in tokens.json`);
    const colorFn = value.match(CSS_COLOR_FUNCTION);
    if (colorFn) errors.push(`[raw-color] ${rel}: raw color function "${colorFn[0]}" must live in tokens.json`);
    const time = value.match(CSS_TIME);
    if (time) errors.push(`[raw-duration] ${rel}: raw duration "${time[0]}" must use var(--dpui-dur-*)`);

    if (decl.prop.toLowerCase() === 'z-index') {
      const z = value.trim().match(/^([+-]?\d+)$/);
      if (z && Number(z[1]) >= 10) {
        errors.push(`[raw-z-index] ${rel}: hardcoded z-index ${z[1]} must use var(--dpui-layer-*)`);
      }
    }
  });

  root.walkAtRules((rule) => {
    if (/(?:^|-)keyframes$/i.test(rule.name)) {
      const name = rule.params.trim().split(/\s+/)[0]?.replace(/^(["'])(.*)\1$/, '$2') ?? '';
      if (!name.startsWith('dp2-')) {
        errors.push(`[keyframe-prefix] ${rel}: @${rule.name} ${name} must start with "dp2-"`);
      }
    }
  });

  root.walkRules((rule) => {
    if (!rule.selector) return;
    try {
      selectorParser((selectors) => {
        selectors.walkClasses((classNode) => {
          const prevVal = classNode.prev()?.value;
          if (generatedPalette && classNode.value === 'dark' && (prevVal === 'html' || prevVal === 'body')) return;
          if (!classNode.value.startsWith('dp2-')) {
            errors.push(`[class-prefix] ${rel}: class selector ".${classNode.value}" must start with ".dp2-"`);
          }
        });
      }).processSync(rule.selector);
    } catch (error) {
      errors.push(`[selector-parse] ${rel}: ${error.message}`);
    }

    if (!generatedPalette) {
      let hasFullRoundRadius = false;
      let hasRoundCornerShape = false;
      rule.each((node) => {
        if (node.type !== 'decl') return;
        const prop = node.prop.toLowerCase();
        if (prop === 'border-radius' && FULL_ROUND_RADIUS.test(node.value)) {
          hasFullRoundRadius = true;
        } else if (prop === 'corner-shape' && node.value.trim().toLowerCase() === 'round') {
          hasRoundCornerShape = true;
        }
      });
      if (hasFullRoundRadius && !hasRoundCornerShape) {
        errors.push(`[corner-shape] ${rel}: "${rule.selector}" uses a full-round border-radius without pairing "corner-shape: round"`);
      }
    }
  });
}

export function auditProject(rootDir) {
  const srcDir = path.join(rootDir, 'src');
  const errors = [];
  if (!fs.existsSync(srcDir)) return [`[missing-src] ${srcDir} does not exist`];

  let tokensSpec;
  try {
    tokensSpec = JSON.parse(fs.readFileSync(path.join(srcDir, 'tokens/tokens.json'), 'utf8'));
  } catch (error) {
    return [`[tokens-config] unable to read src/tokens/tokens.json: ${error.message}`];
  }
  const officialDswSet = new Set(tokensSpec.dshOfficialTokens ?? []);
  if (typeof tokensSpec.revision !== 'string' || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(tokensSpec.revision)) {
    errors.push(`[tokens-revision] src/tokens/tokens.json revision "${String(tokensSpec.revision)}" must match YYYY-MM-DD.N`);
  }
  const config = getTsConfig(rootDir);
  if (config.error) errors.push(`[tsconfig] ${config.error}`);
  for (const error of config.errors ?? []) errors.push(`[tsconfig] ${error}`);

  const files = walk(srcDir);
  const normalizedSrc = path.resolve(srcDir) + path.sep;
  const moduleHost = ts.createCompilerHost(config.options ?? {});

  for (const file of files) {
    const rel = path.relative(srcDir, file);
    const content = fs.readFileSync(file, 'utf8');
    const rootName = rel.split(path.sep)[0];
    const isRootFile = !rel.includes(path.sep);

    if ((isRootFile && !ALLOWED_ROOT_FILES.has(rel)) || (!isRootFile && !LAYER_ORDER.has(rootName))) {
      errors.push(`[unknown-layer] ${rel}: source must live under a known layer directory (${[...LAYER_ORDER.keys()].join(', ')})${isRootFile ? ' or be src/index.ts' : ''}`);
    }

    if (FORBIDDEN_VENDOR_TEXT.test(content)) {
      errors.push(`[forbidden-vendor] ${rel}: provider-specific vendor name leaked into UI kit`);
    }

    if (/\.(?:ts|tsx|mts|cts)$/i.test(file)) {
      const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const fromLayer = layerFor(rel);
      if (!fromLayer) continue;

      for (const entry of collectModuleSpecifiers(sourceFile)) {
        for (const rule of FORBIDDEN_PACKAGE_PATTERNS) {
          if (rule.regex.test(entry.specifier) && (!entry.typeOnly || rule.regex.source.includes('ui-primitives'))) {
            errors.push(`[forbidden-import] ${rel}: ${rule.reason}: ${entry.specifier}`);
          }
        }

        const resolved = ts.resolveModuleName(entry.specifier, file, config.options ?? {}, moduleHost).resolvedModule?.resolvedFileName;
        if (!resolved) continue;
        const realResolved = path.resolve(resolved);
        if (!realResolved.startsWith(normalizedSrc)) continue;
        const targetRel = path.relative(srcDir, realResolved);
        const toLayer = layerFor(targetRel);
        if (!toLayer) {
          errors.push(`[unknown-layer] ${rel}: imports ${targetRel}, which is outside the recognized source layers`);
        } else if (fromLayer.name !== 'entry' && toLayer.rank > fromLayer.rank) {
          errors.push(`[layer-violation] ${rel} (${fromLayer.name}:${fromLayer.rank}) imports ${targetRel} (${toLayer.name}:${toLayer.rank})`);
        }
      }
    } else if (file.endsWith('.css')) {
      inspectCss(content, rel, officialDswSet, errors);
    }
  }

  return errors;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const thisPath = fileURLToPath(import.meta.url);
if (invokedPath === thisPath) {
  const rootDir = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(thisPath), '..');
  const errors = auditProject(rootDir);
  if (errors.length > 0) {
    console.error(`[check-invariants] FAILED with ${errors.length} violation(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
  } else {
    const count = walk(path.join(rootDir, 'src')).length;
    console.log(`[check-invariants] OK (${count} source files checked)`);
  }
}
