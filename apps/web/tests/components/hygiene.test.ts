// Structural hygiene guards for apps/web (design.md, decision D4).
// These tests encode the acceptance criteria of the
// cleanup-web-hygiene-and-dedupe change as permanent repo invariants:
// no unused frontmatter imports, no dead CSS, no console.log in production
// code. They were born RED (see git history) and the cleanup turned them
// green; they stay in the suite to prevent regression.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(__dirname, '../..');
const SRC_DIR = join(WEB_ROOT, 'src');
const COMPONENTS_DIR = join(SRC_DIR, 'components');
const STYLES_DIR = join(SRC_DIR, 'styles');
const TESTS_DIR = join(WEB_ROOT, 'tests');

function walkFiles(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walkFiles(full, extensions));
    } else if (extensions.some((ext) => entry.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function readFiles(paths: string[]): Map<string, string> {
  const contents = new Map<string, string>();
  for (const p of paths) contents.set(p, readFileSync(p, 'utf-8'));
  return contents;
}

function relToWebRoot(p: string): string {
  return p.slice(WEB_ROOT.length + 1);
}

/**
 * Splits an .astro file into its frontmatter (between the --- fences) and
 * the rest of the file, plus the raw import lines inside the frontmatter.
 */
function extractFrontmatter(content: string): {
  contentWithoutImportLines: string;
  importLines: string[];
} {
  const lines = content.split('\n');
  const importLines: string[] = [];
  let frontmatterEnd = -1;
  if (lines[0]?.trim() === '---') {
    frontmatterEnd = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  }
  if (frontmatterEnd === -1) {
    return { contentWithoutImportLines: content, importLines };
  }
  const frontmatterLines = lines.slice(1, frontmatterEnd);
  for (const line of frontmatterLines) {
    if (/^\s*import\b/.test(line)) importLines.push(line);
  }
  const rest = [
    ...frontmatterLines.filter((line) => !/^\s*import\b/.test(line)),
    ...lines.slice(frontmatterEnd + 1),
  ].join('\n');
  return { contentWithoutImportLines: rest, importLines };
}

/**
 * Extracts the local identifiers introduced by a JS import statement line.
 * Handles default imports, named imports, `import type`, and `X as Y`
 * aliases. Side-effect imports (`import './x.css'`) yield no identifiers.
 */
function extractImportedIdentifiers(importLine: string): string[] {
  const names: string[] = [];
  const defaultMatch = importLine.match(
    /^import\s+(?:type\s+)?([A-Za-z_$][\w$]*)\s*(?:,|from)/,
  );
  if (defaultMatch) names.push(defaultMatch[1]);
  for (const namedMatch of importLine.matchAll(/\{([^}]+)\}/g)) {
    for (const rawPart of namedMatch[1].split(',')) {
      const part = rawPart.trim().replace(/^type\s+/, '');
      if (!part) continue;
      const aliasMatch = part.match(/\bas\s+([A-Za-z_$][\w$]*)\s*$/);
      names.push(aliasMatch ? aliasMatch[1] : part);
    }
  }
  return names;
}

describe('hygiene guard: no unused frontmatter imports in components', () => {
  it('every identifier imported by a component is used in that file', () => {
    const issues: string[] = [];
    const astroFiles = walkFiles(COMPONENTS_DIR, ['.astro']).sort();

    for (const filePath of astroFiles) {
      const content = readFileSync(filePath, 'utf-8');
      const { contentWithoutImportLines, importLines } =
        extractFrontmatter(content);

      for (const importLine of importLines) {
        for (const identifier of extractImportedIdentifiers(importLine)) {
          const usagePattern = new RegExp(`\\b${identifier}\\b`);
          if (!usagePattern.test(contentWithoutImportLines)) {
            issues.push(
              `${relToWebRoot(filePath)}: unused import '${identifier}'`,
            );
          }
        }
      }
    }

    expect(
      issues,
      `Unused frontmatter imports found:\n${issues.join('\n')}`,
    ).toEqual([]);
  });
});

// Classes toggled by client-side scripts. They never appear in static markup,
// so the consumer scan alone cannot prove they are alive; the guard allows
// them explicitly. Keep this list in sync with the scripts that use them.
const JS_TOGGLED_STATE_CLASSES = [
  'active',
  'open',
  'animate',
  'visible',
  'scrolled',
  'menu-active',
  'loading',
  'warning',
  'success',
  'error',
];

function extractCssClassSelectors(cssContent: string): Set<string> {
  const classes = new Set<string>();
  for (const line of cssContent.split('\n')) {
    const braceIndex = line.indexOf('{');
    if (braceIndex === -1) continue;
    const prelude = line.slice(0, braceIndex);
    for (const match of prelude.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) {
      classes.add(match[1]);
    }
  }
  return classes;
}

function extractZTokens(cssContent: string): string[] {
  const tokens: string[] = [];
  for (const match of cssContent.matchAll(/^\s*(--z-[a-z-]+)\s*:/gm)) {
    tokens.push(match[1]);
  }
  return tokens;
}

/**
 * Extracts dynamic class prefixes composed via template literals inside
 * class attributes, e.g. `class={`banner banner--${size}`}` yields the prefix
 * "banner--" so that "banner--full"/"banner--half" count as consumed. Only
 * hyphen-terminated prefixes are kept: `${expr}` slots that inject a whole
 * class name (e.g. `${className}` or ternaries) carry their own literals,
 * which the plain consumer scan already finds.
 */
function extractDynamicClassPrefixes(contents: string[]): string[] {
  const prefixes = new Set<string>();
  for (const content of contents) {
    for (const match of content.matchAll(
      /class(?:[:=]|:list)?[^\n]{0,120}?`([^`\n]*?)\$\{/g,
    )) {
      const beforeSlot = match[1];
      const lastToken = beforeSlot.split(/[\s"']+/, ).pop() ?? '';
      if (lastToken.endsWith('-') && lastToken.length >= 2) {
        prefixes.add(lastToken);
      }
    }
  }
  return [...prefixes];
}

describe('hygiene guard: no dead CSS in global.css', () => {
  it('every class defined in global.css has a consumer in src or tests', () => {
    const globalCssPath = join(STYLES_DIR, 'global.css');
    const cssContent = readFileSync(globalCssPath, 'utf-8');
    const definedClasses = extractCssClassSelectors(cssContent);

    // Consumers: all web sources except global.css itself, plus tests.
    // JSON data files count because class strings can be data-driven.
    const consumerPaths = walkFiles(SRC_DIR, [
      '.astro',
      '.ts',
      '.tsx',
      '.js',
      '.json',
    ]).filter((p) => p !== globalCssPath);
    for (const p of walkFiles(TESTS_DIR, ['.ts', '.tsx'])) consumerPaths.push(p);
    const consumerContents = readFiles(consumerPaths);
    const dynamicPrefixes = extractDynamicClassPrefixes([
      ...consumerContents.values(),
    ]);

    const issues: string[] = [];
    for (const cls of [...definedClasses].sort()) {
      if (JS_TOGGLED_STATE_CLASSES.includes(cls)) continue;
      // Exact-token match: a class is only consumed when it appears as a
      // whole class token, so a bare base rule is not kept alive merely
      // because a hyphenated child class exists elsewhere. The wording
      // here intentionally avoids writing class tokens of dead candidates:
      // this file is scanned as a consumer and would keep them alive.
      const usagePattern = new RegExp(`(?<![\\w-])${cls}(?![\\w-])`);
      const isConsumed =
        [...consumerContents.values()].some((content) =>
          usagePattern.test(content),
        ) ||
        dynamicPrefixes.some(
          (prefix) => cls.startsWith(prefix) && cls !== prefix,
        );
      if (!isConsumed) {
        issues.push(`${relToWebRoot(globalCssPath)}: dead class '.${cls}'`);
      }
    }

    expect(
      issues,
      `Dead CSS classes (defined but never consumed):\n${issues.join('\n')}`,
    ).toEqual([]);
  });

  it('every --z-* token defined in @theme has a var() consumer in src', () => {
    const globalCssPath = join(STYLES_DIR, 'global.css');
    const cssContent = readFileSync(globalCssPath, 'utf-8');
    const zTokens = extractZTokens(cssContent);

    // var() consumers can live anywhere in src, including global.css itself.
    const searchTargets = readFiles(
      walkFiles(SRC_DIR, ['.css', '.astro', '.ts', '.tsx']),
    );

    const issues: string[] = [];
    for (const token of zTokens) {
      const usagePattern = new RegExp(`var\\(\\s*${token}\\s*\\)`);
      const isConsumed = [...searchTargets.values()].some((content) =>
        usagePattern.test(content),
      );
      if (!isConsumed) {
        issues.push(
          `${relToWebRoot(globalCssPath)}: orphan token '${token}' (no var() consumer)`,
        );
      }
    }

    // Only the --z-* family is audited: the other @theme namespaces back
    // Tailwind-generated utilities and must not be flagged here.
    expect(
      issues,
      `Orphan --z-* tokens (defined but never consumed via var()):\n${issues.join('\n')}`,
    ).toEqual([]);
  });
});

describe('hygiene guard: no console.log in production components/scripts', () => {
  it('src/components and src/scripts contain no console.log calls', () => {
    const issues: string[] = [];
    const sourceFiles = [
      ...walkFiles(COMPONENTS_DIR, ['.astro', '.ts']),
      ...walkFiles(join(SRC_DIR, 'scripts'), ['.ts']),
    ].sort();

    for (const filePath of sourceFiles) {
      const content = readFileSync(filePath, 'utf-8');
      for (const match of content.matchAll(/console\.log\s*\(/g)) {
        const line =
          content.slice(0, match.index ?? 0).split('\n').length ?? 0;
        issues.push(
          `${relToWebRoot(filePath)}:${line}: console.log in production code`,
        );
      }
    }

    // console.warn/console.error are allowed: they are legitimate signals.
    expect(
      issues,
      `console.log calls found in production sources:\n${issues.join('\n')}`,
    ).toEqual([]);
  });
});

// Freezes the dedupe verdict of the cleanup-web-hygiene-and-dedupe change
// (design.md, decision D1): two dialog systems exist because they hold two
// DIFFERENT contracts — content dialog (data-modal triggers, onclick wiring)
// vs status dialog (CustomEvents + window.modalHelpers with focus
// management). Exactly one component per contract; a third parallel system
// must never be introduced without updating this guard and the design docs.
describe('hygiene guard: single component per dialog contract', () => {
  const CONTENT_SHELL = 'class="modal"';
  const CONTENT_TRIGGER_BINDER = "querySelectorAll('[data-modal]')";
  const STATUS_SHELL = 'class="modal-message"';
  const STATUS_HELPERS_PROVIDER = 'window.modalHelpers =';

  const componentFiles = () =>
    walkFiles(COMPONENTS_DIR, ['.astro'])
      .map((p) => ({ path: p, content: readFileSync(p, 'utf-8') }))
      .sort((a, b) => a.path.localeCompare(b.path));

  it('exactly one component implements the content dialog (Modal)', () => {
    const withShell = componentFiles().filter((f) =>
      f.content.includes(CONTENT_SHELL),
    );
    const withBinder = componentFiles().filter((f) =>
      f.content.includes(CONTENT_TRIGGER_BINDER),
    );

    expect(withShell.map((f) => relToWebRoot(f.path))).toEqual([
      'src/components/shared/Modal.astro',
    ]);
    expect(withBinder.map((f) => relToWebRoot(f.path))).toEqual([
      'src/components/shared/Modal.astro',
    ]);
  });

  it('exactly one component implements the status dialog (ModalMessage)', () => {
    const withShell = componentFiles().filter((f) =>
      f.content.includes(STATUS_SHELL),
    );
    const withHelpers = componentFiles().filter((f) =>
      f.content.includes(STATUS_HELPERS_PROVIDER),
    );

    expect(withShell.map((f) => relToWebRoot(f.path))).toEqual([
      'src/components/shared/ModalMessage.astro',
    ]);
    expect(withHelpers.map((f) => relToWebRoot(f.path))).toEqual([
      'src/components/shared/ModalMessage.astro',
    ]);
  });
});
