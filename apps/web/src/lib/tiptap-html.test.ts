import { describe, expect, it } from 'vitest';
import type { TiptapJSON, TiptapNode } from '@webastro/shared-types';
import { extractTiptapText, renderTiptapToHtml } from './tiptap-html';

const text = (value: string, marks?: TiptapNode['marks']): TiptapNode => ({
  type: 'text',
  text: value,
  ...(marks ? { marks } : {}),
});

const doc = (content: TiptapNode[]): TiptapJSON => ({ type: 'doc', content });

describe('renderTiptapToHtml', () => {
  it('renders paragraphs and headings with escaped text', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'heading', attrs: { level: 2 }, content: [text('Título de sección')] },
        { type: 'paragraph', content: [text('Párrafo simple')] },
      ]),
    );

    expect(html).toBe('<h2>Título de sección</h2><p>Párrafo simple</p>');
  });

  it('normalizes body-level h1 headings to h2 so the page keeps a single h1', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'heading', attrs: { level: 1 }, content: [text('Título del cuerpo')] },
        { type: 'heading', attrs: { level: 2 }, content: [text('Sección')] },
      ]),
    );

    expect(html).toBe('<h2>Título del cuerpo</h2><h2>Sección</h2>');
  });

  it('clamps heading levels to 1-6 and defaults invalid levels', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'heading', attrs: { level: 3 }, content: [text('A')] },
        { type: 'heading', attrs: { level: '9' }, content: [text('B')] },
        { type: 'heading', content: [text('C')] },
      ]),
    );

    expect(html).toBe('<h3>A</h3><h2>B</h2><h2>C</h2>');
  });

  it('renders bullet and ordered lists with list items', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('Uno')] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('Dos')] }] },
          ],
        },
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('Tres')] }] },
          ],
        },
      ]),
    );

    expect(html).toBe('<ul><li><p>Uno</p></li><li><p>Dos</p></li></ul><ol><li><p>Tres</p></li></ol>');
  });

  it('renders blockquote, codeBlock, horizontalRule and hardBreak', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'blockquote', content: [{ type: 'paragraph', content: [text('Cita')] }] },
        { type: 'codeBlock', content: [text('const x = 1;')] },
        { type: 'paragraph', content: [text('Línea 1'), { type: 'hardBreak' }, text('Línea 2')] },
        { type: 'horizontalRule' },
      ]),
    );

    expect(html).toBe(
      '<blockquote><p>Cita</p></blockquote><pre><code>const x = 1;</code></pre>' +
        '<p>Línea 1<br>Línea 2</p><hr>',
    );
  });

  it('renders image with whitelisted attrs only (src, alt, title)', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'image',
          attrs: {
            src: 'https://example.com/img.jpg',
            alt: 'Imagen de prueba',
            title: 'Título',
            onclick: 'steal()',
            'data-evil': '1',
          },
        },
      ]),
    );

    expect(html).toBe('<img src="https://example.com/img.jpg" alt="Imagen de prueba" title="Título">');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('data-evil');
  });

  it('escapes attribute values in images', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'image',
          attrs: { src: 'https://example.com/a.jpg?x=1&y=2', alt: '"onclick="steal()' },
        },
      ]),
    );

    expect(html).toBe('<img src="https://example.com/a.jpg?x=1&amp;y=2" alt="&quot;onclick=&quot;steal()">');
  });

  it('renders an empty alt attribute when an image omits alt', () => {
    const html = renderTiptapToHtml(
      doc([{ type: 'image', attrs: { src: 'https://example.com/no-alt.jpg' } }]),
    );

    expect(html).toBe('<img src="https://example.com/no-alt.jpg" alt="">');
  });

  it('skips image nodes without a valid string src', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'image', attrs: { alt: 'sin src' } },
        { type: 'paragraph', content: [text('Visible')] },
      ]),
    );

    expect(html).toBe('<p>Visible</p>');
  });

  it('renders all supported marks', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'paragraph',
          content: [
            text('negrita', [{ type: 'bold' }]),
            text('cursiva', [{ type: 'italic' }]),
            text('tachado', [{ type: 'strike' }]),
            text('codigo', [{ type: 'code' }]),
            text('subrayado', [{ type: 'underline' }]),
          ],
        },
      ]),
    );

    expect(html).toBe(
      '<p><strong>negrita</strong><em>cursiva</em><s>tachado</s><code>codigo</code><u>subrayado</u></p>',
    );
  });

  it('renders link marks with href and safe rel/target, ignoring unknown attrs', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'paragraph',
          content: [
            text(
              'Guía completa',
              [{ type: 'link', attrs: { href: 'https://example.com', onclick: 'bad()' } }],
            ),
          ],
        },
      ]),
    );

    expect(html).toBe(
      '<p><a href="https://example.com" rel="noopener noreferrer" target="_blank">Guía completa</a></p>',
    );
  });

  it('skips link marks without a string href', () => {
    const html = renderTiptapToHtml(
      doc([
        {
          type: 'paragraph',
          content: [text('enlace', [{ type: 'link', attrs: { href: 123 } }])],
        },
      ]),
    );

    expect(html).toBe('<p>enlace</p>');
  });

  it('escapes malicious text content instead of injecting HTML', () => {
    const html = renderTiptapToHtml(
      doc([{ type: 'paragraph', content: [text('<script>alert(1)</script>')] }]),
    );

    expect(html).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('omits unknown node types including their children', () => {
    const html = renderTiptapToHtml(
      doc([
        { type: 'maliciousNode', attrs: { evil: 'yes' }, content: [text('oculto')] },
        { type: 'paragraph', content: [text('visible')] },
      ]),
    );

    expect(html).toBe('<p>visible</p>');
  });

  it('ignores unknown marks while keeping the text', () => {
    const html = renderTiptapToHtml(
      doc([{ type: 'paragraph', content: [text('texto', [{ type: 'evilMark' }])] }]),
    );

    expect(html).toBe('<p>texto</p>');
  });

  it('returns empty string for a document without content', () => {
    expect(renderTiptapToHtml({ type: 'doc', content: [] })).toBe('');
  });
});

describe('extractTiptapText', () => {
  it('concatenates plain text across blocks with separators', () => {
    const plain = extractTiptapText(
      doc([
        { type: 'heading', attrs: { level: 2 }, content: [text('Título')] },
        { type: 'paragraph', content: [text('Primer', [{ type: 'bold' }]), text(' párrafo')] },
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('Uno')] }] },
          ],
        },
      ]),
    );

    expect(plain).toBe('Título Primer párrafo Uno');
  });

  it('returns empty string for a document without text', () => {
    expect(extractTiptapText(doc([{ type: 'horizontalRule' }]))).toBe('');
  });
});
