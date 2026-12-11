import { describe, expect, it } from 'vitest';
import { escapeHtml } from './escape-html';

describe('escapeHtml', () => {
  it('escapes characters that break out of HTML text context', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;',
    );
  });

  it('escapes quotes so values cannot break out of attribute context', () => {
    expect(escapeHtml('" onmouseover="bad()')).toBe('&quot; onmouseover=&quot;bad()');
    expect(escapeHtml("' onclick='bad()")).toBe('&#39; onclick=&#39;bad()');
  });

  it('escapes ampersands first to avoid double-encoding artifacts', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  it('leaves safe text untouched', () => {
    expect(escapeHtml('Cómo optimizar tu sitio web para SEO')).toBe(
      'Cómo optimizar tu sitio web para SEO',
    );
  });
});
