import { describe, expect, it } from 'vitest';
import { sanitizeBlogHtml } from './blog-sanitize';

describe('sanitizeBlogHtml', () => {
  it('removes entire script blocks including their content', () => {
    const html = '<p>antes</p><script>alert(1)</script><p>después</p>';
    expect(sanitizeBlogHtml(html)).toBe('<p>antes</p><p>después</p>');
  });

  it('removes stray script tags even without a closing pair', () => {
    const html = '<p>x</p><script src="evil.js">';
    expect(sanitizeBlogHtml(html)).not.toContain('script');
  });

  it('removes entire style blocks including their content', () => {
    const html = '<style>body { color: red; }</style><p>x</p>';
    expect(sanitizeBlogHtml(html)).toBe('<p>x</p>');
  });

  it('removes structural tags (html, head, body, meta, link, title)', () => {
    const html =
      '<html><head><meta charset="utf-8"><link rel="stylesheet" href="x.css"><title>T</title></head><body><p>x</p></body></html>';
    const safe = sanitizeBlogHtml(html);

    expect(safe).toContain('<p>x</p>');
    expect(safe).not.toMatch(/<\/?(html|head|body|meta|link|title)[^>]*>/i);
  });

  it('removes doctype and xml declarations', () => {
    const html = '<!DOCTYPE html><?xml version="1.0"?><p>x</p>';
    const safe = sanitizeBlogHtml(html);

    expect(safe).toBe('<p>x</p>');
  });

  it('strips on* attributes with double-quoted values', () => {
    const html = '<img src="x.png" onclick="steal()">';
    expect(sanitizeBlogHtml(html)).toBe('<img src="x.png">');
  });

  it('strips on* attributes with single-quoted values', () => {
    const html = "<a href=\"#\" onmouseover='bad()'>x</a>";
    expect(sanitizeBlogHtml(html)).toBe('<a href="#">x</a>');
  });

  it('strips on* attributes with unquoted values', () => {
    const html = '<img src="x.png" onload=alert(1)>';
    expect(sanitizeBlogHtml(html)).toBe('<img src="x.png">');
  });

  it('strips mixed-case on* attributes', () => {
    const html = '<div ONCLICK="steal()" onERROR=boom>x</div>';
    expect(sanitizeBlogHtml(html)).not.toMatch(/\son[a-z]+\s*=/i);
  });

  it('keeps safe markup intact (p, a with href, img with src/alt)', () => {
    const html = '<p>Hola <a href="https://example.com">mundo</a></p><img src="a.png" alt="alt texto" title="t">';
    expect(sanitizeBlogHtml(html)).toBe(
      '<p>Hola <a href="https://example.com">mundo</a></p><img src="a.png" alt="alt texto" title="t">',
    );
  });

  it('trims surrounding whitespace', () => {
    expect(sanitizeBlogHtml('   <p>x</p>   ')).toBe('<p>x</p>');
  });
});
