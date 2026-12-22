import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const globalStyles = readFileSync(
  resolve(process.cwd(), 'src/styles/global.css'),
  'utf8',
);
const designTokens = readFileSync(
  resolve(process.cwd(), '../../docs/design/design-tokens.md'),
  'utf8',
);

describe('Home palette tokens', () => {
  it('declares and documents the approved Home-only colors', () => {
    const homeColors = [
      ['--color-home-neon-pink', '#FF0181'],
      ['--color-home-aquamarine', '#01FFE1'],
      ['--color-home-royal-violet', '#7C09D8'],
    ] as const;

    for (const [token, value] of homeColors) {
      expect(globalStyles).toContain(`${token}: ${value};`);
      expect(designTokens).toContain(token);
      expect(designTokens).toContain(value);
    }
  });

  it('keeps the existing font stack and type scale unchanged', () => {
    const existingTypographyTokens = [
      "--font-primary: 'Open Sans', system-ui, sans-serif;",
      "--font-headings: 'Montserrat', system-ui, sans-serif;",
      '--text-xs: 0.75rem;',
      '--text-sm: 0.875rem;',
      '--text-base: 1rem;',
      '--text-md: 1.125rem;',
      '--text-lg: 1.25rem;',
      '--text-xl: 1.5rem;',
      '--text-2xl: 2rem;',
      '--text-3xl: 2.5rem;',
      '--text-4xl: 3rem;',
      '--text-5xl: 4rem;',
    ] as const;

    for (const token of existingTypographyTokens) {
      expect(globalStyles).toContain(token);
    }
  });
});
