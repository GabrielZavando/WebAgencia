import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const globalStyles = readFileSync(resolve(process.cwd(), 'src/styles/global.css'), 'utf8');
const designTokens = readFileSync(resolve(process.cwd(), '../../docs/design/design-tokens.md'), 'utf8');

const REQUIRED_TOKENS = [
  ['--color-header-bg', '#23053D'],
  ['--color-header-divider', '#34194C'],
  ['--color-banner-bg', '#24053D'],
  ['--color-search-bg', '#2D0A4A'],
  ['--color-search-border', '#351451'],
  ['--color-cta', '#C40062'],
] as const;

const REDESIGNED_COMPONENTS = [
  'src/components/shared/Header.astro',
  'src/components/shared/Search.astro',
  ...(existsSync(resolve(process.cwd(), 'src/components/blog'))
    ? readdirSync(resolve(process.cwd(), 'src/components/blog'))
        .filter((entry) => entry.endsWith('.astro'))
        .map((entry) => `src/components/blog/${entry}`)
    : []),
] as const;

describe('Header and Blog banner design tokens', () => {
  it('declares and documents the redesign tokens', () => {
    for (const [token, value] of REQUIRED_TOKENS) {
      expect(globalStyles).toContain(`${token}: ${value};`);
      expect(designTokens).toContain(token);
      expect(designTokens).toContain(value);
    }

    expect(globalStyles).toMatch(/--shadow-search-glow:\s*[^;]+;/);
    expect(designTokens).toContain('--shadow-search-glow');
  });

  it('documents that accent tokens are reusable by Header and Blog banner', () => {
    expect(designTokens).toContain('--color-home-neon-pink');
    expect(designTokens).toContain('--color-home-aquamarine');
    expect(designTokens).toMatch(/Header[\s\S]*Blog|Blog[\s\S]*Header/i);
  });

  it('uses no raw hex colors in the redesigned components', () => {
    const offenders: string[] = [];

    for (const relativePath of REDESIGNED_COMPONENTS) {
      const content = readFileSync(resolve(process.cwd(), relativePath), 'utf8');
      for (const match of content.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        offenders.push(`${relativePath}: ${match[0]}`);
      }
    }

    expect(offenders).toEqual([]);
  });
});
