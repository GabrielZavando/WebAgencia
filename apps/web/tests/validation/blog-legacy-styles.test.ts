import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CSS_PATH = join(process.cwd(), 'src', 'styles', 'global.css');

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

const BLOG_REQUIRED_CLASSES = [
  'posts-grid',
  'post-card',
  'post-card__image',
  'post-card__content',
  'post-card__title',
  'post-card__meta',
  'post-card__excerpt',
  'post-card__category',
  'blog-section',
  'blog-status',
  'no-results-message',
  'blog-empty-message',
  'blog-error-message',
  'blog-error-retry',
] as const;

// Existing utility classes already present in the public blog markup. The
// exception covers the enumerated legacy blog BEM classes only; utilities
// remain allowed because templates already apply them.
const EXISTING_UTILITY_CLASSES = [
  'btn-cta',
  'material-symbols-outlined',
  'fade-in',
  'hidden',
] as const;

const ALLOWED_BLOG_CLASSES = new Set<string>([
  ...BLOG_REQUIRED_CLASSES,
  ...EXISTING_UTILITY_CLASSES,
]);

const BLOG_SCOPE_SELECTOR =
  /\.(posts-grid|post-card|post-card__[a-z-]+|blog-section|blog-status|no-results-message|blog-empty-message|blog-error-message|blog-error-retry)\b/;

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
const blogScopedRules = rules.filter((rule) =>
  splitSelectors(rule).some((selector) => BLOG_SCOPE_SELECTOR.test(selector)),
);

describe('global.css - excepción acotada de estilos legacy del blog', () => {
  it('define reglas para todos los selectores enumerados del blog', () => {
    const missing = BLOG_REQUIRED_CLASSES.filter((className) => {
      const pattern = new RegExp(`\\.${className}(?![\\w-])`);
      return !allSelectors.some((selector) => pattern.test(selector));
    });

    expect(missing).toEqual([]);
  });

  it('no expande clases BEM fuera del allowlist en reglas del scope blog', () => {
    const offenders: string[] = [];

    for (const rule of blogScopedRules) {
      for (const selector of splitSelectors(rule)) {
        for (const match of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
          const className = match[1];
          if (!ALLOWED_BLOG_CLASSES.has(className)) {
            offenders.push(`${selector} -> .${className}`);
          }
        }
      }
    }

    expect(blogScopedRules.length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });

  it('usa solo tokens existentes y ningún literal de color o custom property nuevo', () => {
    const definedTokens = new Set<string>();
    for (const match of sanitizedCss.matchAll(/(--[a-z0-9-]+)\s*:/gi)) {
      definedTokens.add(match[1]);
    }

    const usedTokens = new Set<string>();
    const offenders: string[] = [];

    for (const rule of blogScopedRules) {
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

  it('usa grid mobile-first de una columna y columnas múltiples en breakpoints', () => {
    const baseGridRules = rules.filter(
      (rule) =>
        !rule.ancestors.some((ancestor) => ancestor.startsWith('@media')) &&
        splitSelectors(rule).includes('.posts-grid'),
    );
    const baseDeclarations = baseGridRules.map((rule) => rule.declarations).join(';');

    expect(baseDeclarations).toMatch(/display\s*:\s*grid/);
    expect(baseDeclarations).toMatch(/grid-template-columns\s*:\s*(minmax\(0,\s*1fr\)|1fr)/);

    const responsiveGridRules = rules.filter(
      (rule) =>
        rule.ancestors.some((ancestor) => /^@media\s*\(min-width\s*:/.test(ancestor)) &&
        splitSelectors(rule).includes('.posts-grid') &&
        /grid-template-columns\s*:\s*repeat\(/.test(rule.declarations),
    );

    expect(responsiveGridRules.length).toBeGreaterThan(0);
  });

  it('expone estados hover y focus-within del card con tokens', () => {
    const hoverRule = rules.find((rule) =>
      splitSelectors(rule).includes('.post-card:hover'),
    );
    const focusRule = rules.find((rule) =>
      splitSelectors(rule).includes('.post-card:focus-within'),
    );

    expect(hoverRule).toBeDefined();
    expect(focusRule).toBeDefined();
    expect(hoverRule?.declarations ?? '').toMatch(/(box-shadow|border-color)\s*:/);
    expect(focusRule?.declarations ?? '').toMatch(/(box-shadow|border-color)\s*:/);
  });

  it('respeta prefers-reduced-motion en las transiciones del blog', () => {
    const reducedMotionRules = rules.filter(
      (rule) =>
        rule.ancestors.some((ancestor) =>
          /@media\s*\(prefers-reduced-motion\s*:\s*reduce\)/.test(ancestor),
        ) && splitSelectors(rule).some((selector) => selector.includes('.post-card')),
    );

    expect(reducedMotionRules.length).toBeGreaterThan(0);
    expect(
      reducedMotionRules.some((rule) =>
        /(transition|animation)\s*:\s*none/.test(rule.declarations),
      ),
    ).toBe(true);
  });
});
