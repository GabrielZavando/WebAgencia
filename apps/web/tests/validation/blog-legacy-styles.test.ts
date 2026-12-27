import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CSS_PATH = join(process.cwd(), 'src', 'styles', 'global.css');
const CLASS_NAMES_PATH = join(process.cwd(), 'src', 'styles', 'class-names.ts');

interface CssRule {
  selector: string;
  declarations: string;
  ancestors: string[];
}

/**
 * Removes comments and quoted strings so brace/selector scanning is not
 * confused by content inside them.
 */
function sanitizeCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''");
}

/**
 * Minimal flat rule scanner for global.css: records declaration blocks with
 * their enclosing grouping at-rules (for example @media). Keyframe steps are
 * also recorded as rules but never match the blog selector scope.
 */
function parseCssRules(css: string): CssRule[] {
  const source = sanitizeCss(css);
  const rules: CssRule[] = [];
  const stack: string[] = [];
  let index = 0;

  while (index < source.length) {
    while (index < source.length && /\s/.test(source[index])) index += 1;
    if (index >= source.length) break;

    if (source[index] === '}') {
      stack.pop();
      index += 1;
      continue;
    }

    const headerStart = index;
    while (
      index < source.length &&
      source[index] !== '{' &&
      source[index] !== ';' &&
      source[index] !== '}'
    ) {
      index += 1;
    }
    const header = source.slice(headerStart, index).trim();

    if (source[index] === ';') {
      index += 1;
      continue;
    }
    if (source[index] === '}') {
      stack.pop();
      index += 1;
      continue;
    }
    if (source[index] !== '{') break;
    index += 1;

    if (header.startsWith('@')) {
      stack.push(header);
      continue;
    }

    const bodyStart = index;
    while (index < source.length && source[index] !== '}') index += 1;
    const declarations = source.slice(bodyStart, index);
    if (source[index] === '}') index += 1;

    rules.push({ selector: header, declarations, ancestors: [...stack] });
  }

  return rules;
}

function splitSelectors(rule: CssRule): string[] {
  return rule.selector
    .split(',')
    .map((selector) => selector.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function splitDeclarations(declarations: string): Array<{ property: string; value: string }> {
  return declarations
    .split(';')
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .map((declaration) => {
      const separator = declaration.indexOf(':');
      return {
        property: declaration.slice(0, separator).trim().toLowerCase(),
        value: declaration.slice(separator + 1).trim(),
      };
    })
    .filter((declaration) => declaration.property.length > 0);
}

// After the listing redesign, card/grid/section visuals live in literal
// Tailwind constants (class-names.ts). global.css keeps only the shared blog
// status/empty/error/retry states (also used by the article detail page).
const REMAINING_LEGACY_CLASSES = [
  'blog-status',
  'no-results-message',
  'blog-empty-message',
  'blog-error-message',
  'blog-error-retry',
] as const;

const ALLOWED_LEGACY_CLASSES = new Set<string>([
  ...REMAINING_LEGACY_CLASSES,
  'material-symbols-outlined',
]);

const MIGRATED_LEGACY_SELECTOR =
  /\.(posts-grid|post-card|post-card__[a-z-]+|blog-section)\b/;

const REMAINING_SCOPE_SELECTOR =
  /\.(blog-status|no-results-message|blog-empty-message|blog-error-message|blog-error-retry)\b/;

const RAW_COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;

const TOKEN_COLOR_PROPERTIES = new Set([
  'color',
  'background',
  'background-color',
  'background-image',
  'border',
  'border-color',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'box-shadow',
  'outline',
  'outline-color',
  'text-decoration-color',
  'font-family',
  'font-size',
]);

const css = readFileSync(CSS_PATH, 'utf-8');
const sanitizedCss = sanitizeCss(css);
const rules = parseCssRules(css);
const allSelectors = rules.flatMap(splitSelectors);
const remainingScopedRules = rules.filter((rule) =>
  splitSelectors(rule).some((selector) => REMAINING_SCOPE_SELECTOR.test(selector)),
);
const classNamesSource = readFileSync(CLASS_NAMES_PATH, 'utf-8');

describe('blog listing visual migration guard', () => {
  it('removes migrated card, grid, and section rules from global.css', () => {
    const migratedOffenders = allSelectors.filter((selector) =>
      MIGRATED_LEGACY_SELECTOR.test(selector),
    );

    expect(migratedOffenders).toEqual([]);
  });

  it('keeps the shared remaining legacy status selectors defined', () => {
    const missing = REMAINING_LEGACY_CLASSES.filter((className) => {
      const pattern = new RegExp(`\\.${className}(?![\\w-])`);
      return !allSelectors.some((selector) => pattern.test(selector));
    });

    expect(missing).toEqual([]);
  });

  it('does not expand BEM classes outside the remaining allowlist in scoped rules', () => {
    const offenders: string[] = [];

    for (const rule of remainingScopedRules) {
      for (const selector of splitSelectors(rule)) {
        for (const match of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
          const className = match[1];
          if (!ALLOWED_LEGACY_CLASSES.has(className)) {
            offenders.push(`${selector} -> .${className}`);
          }
        }
      }
    }

    expect(remainingScopedRules.length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });

  it('uses only defined tokens and no raw color literals in remaining legacy rules', () => {
    const definedTokens = new Set<string>();
    for (const match of sanitizedCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
      definedTokens.add(match[1]);
    }

    const usedTokens = new Set<string>();
    const offenders: string[] = [];

    for (const rule of remainingScopedRules) {
      for (const { property, value } of splitDeclarations(rule.declarations)) {
        if (property.startsWith('--')) {
          offenders.push(`${rule.selector}: custom property ${property}`);
        }
        if (RAW_COLOR_LITERAL.test(value)) {
          offenders.push(`${rule.selector}: literal de color en ${property}: ${value}`);
        }
        if (TOKEN_COLOR_PROPERTIES.has(property)) {
          const tokenValue = value.includes('var(--');
          const allowedKeyword = /^(none|transparent|inherit|currentColor|0)$/.test(value);
          if (!tokenValue && !allowedKeyword) {
            offenders.push(`${rule.selector}: ${property} sin token (${value})`);
          }
        }
        for (const match of value.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) {
          usedTokens.add(match[1]);
        }
      }
    }

    const missingTokens = [...usedTokens].filter((token) => !definedTokens.has(token));

    expect(offenders).toEqual([]);
    expect(missingTokens).toEqual([]);
    expect(usedTokens.size).toBeGreaterThan(0);
  });

  it('declares the responsive grid with literal mobile-first Tailwind classes', () => {
    expect(classNamesSource).toMatch(/grid-cols-1/);
    expect(classNamesSource).toMatch(/md:grid-cols-2/);
    expect(classNamesSource).toMatch(/min-\[1200px\]:!?grid-cols-3/);
    expect(classNamesSource).not.toMatch(/`[^`]*\$\{[^`]*grid-cols/);
  });

  it('declares card hover/focus affordance and reduced-motion handling in literal classes', () => {
    expect(classNamesSource).toMatch(/hover:border-home-aquamarine/);
    expect(classNamesSource).toMatch(/focus-within:border-home-aquamarine/);
    expect(classNamesSource).toMatch(/motion-reduce:transition-none/);
  });

  it('declares the redesigned card and CTA tokens through literal utility classes', () => {
    expect(classNamesSource).toMatch(/bg-search-bg/);
    expect(classNamesSource).toMatch(/border-search-border/);
    expect(classNamesSource).toMatch(/rounded-md/);
    expect(classNamesSource).toMatch(/bg-cta/);
    expect(classNamesSource).toMatch(/bg-banner-bg/);
    expect(classNamesSource).toMatch(/ring-home-aquamarine/);
  });
});
