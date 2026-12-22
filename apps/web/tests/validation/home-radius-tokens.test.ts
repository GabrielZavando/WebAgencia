import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function readFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

const globalStyles = readFile('src/styles/global.css');
const designTokens = readFile('../../docs/design/design-tokens.md');
const classNames = readFile('src/styles/class-names.ts');
const serviceCardStyles = readFile('src/components/landing/ServiceCard.astro');
const workflowStyles = readFile('src/components/landing/Workflow.astro');

describe('Global radius scale from modelo.html', () => {
  it('declares and documents the reference radius tokens', () => {
    const radiusTokens = [
      ['--radius', '12px'],
      ['--radius-sm', '6px'],
      ['--radius-md', '16px'],
      ['--radius-lg', '20px'],
      ['--radius-xl', '28px'],
      ['--radius-full', '9999px'],
    ] as const;

    for (const [token, value] of radiusTokens) {
      expect(globalStyles).toContain(`${token}: ${value};`);
      expect(designTokens).toContain(token);
      expect(designTokens).toContain(value);
    }

    expect(globalStyles).not.toContain('--radius-home-');
    expect(classNames).not.toContain('rounded-home-');
  });

  it('uses the radius tokens in shared and legacy component styles', () => {
    expect(globalStyles).toMatch(/\.btn-cta\s*\{[\s\S]*?border-radius:\s*var\(--radius-full\);/);
    expect(globalStyles).toMatch(
      /\.form-input,\s*\.form-select,\s*\.form-textarea,[\s\S]*?border-radius:\s*var\(--radius\);/,
    );
    expect(globalStyles).toMatch(/\.modal\s*\{[\s\S]*?border-radius:\s*var\(--radius-xl\);/);
    expect(globalStyles).toMatch(
      /\.modal-message__content\s*\{[\s\S]*?border-radius:\s*var\(--radius-xl\);/,
    );

    expect(serviceCardStyles).toContain('border-radius: var(--radius-lg);');
    expect(serviceCardStyles).not.toContain('border-radius: 0;');

    expect(workflowStyles).toContain('border-radius: var(--radius-lg);');
    expect(workflowStyles).toContain('border-radius: var(--radius-full);');
    expect(workflowStyles).not.toContain('border-radius: 50%;');
  });
});
