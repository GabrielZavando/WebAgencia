import { describe, it, expect } from 'vitest';
import {
  slugifyTitle,
  extractPlainTextFromTiptap,
  buildExcerpt,
  renderTiptapToHtml,
} from './tiptap';

describe('slugifyTitle', () => {
  it('normaliza acentos y minúsculas', () => {
    expect(slugifyTitle('Café con Leché')).toBe('cafe-con-leche');
  });

  it('reemplaza caracteres no alfanuméricos por guiones simples', () => {
    expect(slugifyTitle('Hola,   Mundo! 2026')).toBe('hola-mundo-2026');
  });

  it('recorta guiones de los extremos', () => {
    expect(slugifyTitle('--Título de ejemplo--')).toBe('titulo-de-ejemplo');
  });

  it('colapsa guiones consecutivos', () => {
    expect(slugifyTitle('a---b')).toBe('a-b');
  });
});

describe('extractPlainTextFromTiptap', () => {
  it('devuelve cadena vacía para doc null', () => {
    expect(extractPlainTextFromTiptap(null)).toBe('');
  });

  it('extrae texto de párrafos con separador de bloque', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Hola' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Mundo' }],
        },
      ],
    };

    expect(extractPlainTextFromTiptap(doc)).toBe('Hola Mundo');
  });

  it('convierte hardBreak en espacio', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'línea' },
            { type: 'hardBreak' },
            { type: 'text', text: 'dos' },
          ],
        },
      ],
    };

    expect(extractPlainTextFromTiptap(doc)).toBe('línea dos');
  });

  it('usa texto vacío para nodos de texto sin campo text', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text' }] },
      ],
    };

    expect(extractPlainTextFromTiptap(doc)).toBe('');
  });

  it('no usa separador de bloque en nodos inline con children', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'customInline',
          content: [{ type: 'text', text: 'inline' }],
        },
      ],
    };

    expect(extractPlainTextFromTiptap(doc)).toBe('inline');
  });

  it('colapsa espacios múltiples y recorta extremos', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '  mucho   espacio  ' }],
        },
      ],
    };

    expect(extractPlainTextFromTiptap(doc)).toBe('mucho espacio');
  });
});

describe('buildExcerpt', () => {
  const docOf = (text: string) => ({
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text }] },
    ],
  });

  it('devuelve el texto completo cuando no excede el máximo', () => {
    expect(buildExcerpt(docOf('texto corto'))).toBe('texto corto');
  });

  it('trunca con elipsis cuando excede el máximo', () => {
    const long = 'a'.repeat(200);
    const excerpt = buildExcerpt(docOf(long), 160);

    expect(excerpt).toBe(`${'a'.repeat(160)}...`);
    expect(excerpt.length).toBe(163);
  });
});

describe('renderTiptapToHtml', () => {
  it('devuelve cadena vacía para doc null', () => {
    expect(renderTiptapToHtml(null)).toBe('');
  });

  it('renderiza marcas inline escapando el texto', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'negrita <em> cruda',
              marks: [{ type: 'bold' }, { type: 'italic' }, { type: 'strike' }, { type: 'code' }],
            },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<p><code><s><em><strong>negrita &lt;em&gt; cruda</strong></em></s></code></p>',
    );
  });

  it('renderiza enlaces con protocolo seguro', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'sitio',
              marks: [
                { type: 'link', attrs: { href: 'https://ejemplo.com?a=1&b=2' } },
              ],
            },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<p><a href="https://ejemplo.com?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">sitio</a></p>',
    );
  });

  it('descarta enlaces con protocolo inseguro o inválido', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'uno',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'dos',
              marks: [{ type: 'link', attrs: { href: 'no-un-url' } }],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'tres', marks: [{ type: 'link' }] },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe('<p>uno</p><p>dos</p><p>tres</p>');
  });

  it('renderiza headings respetando el clamp de nivel 1 a 6', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'H1' }] },
        { type: 'heading', attrs: { level: 99 }, content: [{ type: 'text', text: 'Clamped' }] },
        { type: 'heading', attrs: { level: 'x' }, content: [{ type: 'text', text: 'Fallback' }] },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<h1>H1</h1><h6>Clamped</h6><h2>Fallback</h2>',
    );
  });

  it('renderiza listas anidadas y citas', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'text', text: 'uno' }] },
            { type: 'listItem', content: [{ type: 'text', text: 'dos' }] },
          ],
        },
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [{ type: 'text', text: 'tres' }] },
          ],
        },
        {
          type: 'blockquote',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'cita' }] },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<ul><li>uno</li><li>dos</li></ul><ol><li>tres</li></ol><blockquote><p>cita</p></blockquote>',
    );
  });

  it('renderiza codeBlock escapando el código', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'codeBlock',
          content: [{ type: 'text', text: 'const x = "<tag>";' }],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<pre><code>const x = &quot;&lt;tag&gt;&quot;;</code></pre>',
    );
  });

  it('renderiza imágenes con src seguro, alt y title', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: {
            src: 'https://ejemplo.com/foto.jpg',
            alt: 'Una foto',
            title: 'Fotito',
          },
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<img src="https://ejemplo.com/foto.jpg" alt="Una foto" title="Fotito" loading="lazy" />',
    );
  });

  it('descarta imágenes con src inseguro o inválido', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'image', attrs: { src: 'javascript:alert(1)' } },
        { type: 'image', attrs: { src: 'no-un-url' } },
        { type: 'image', attrs: { alt: 'sin src' } },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe('');
  });

  it('renderiza hardBreak y nodos desconocidos vía children', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'customWrapper',
          content: [
            { type: 'text', text: 'a' },
            { type: 'hardBreak' },
            { type: 'text', text: 'b' },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe('a<br />b');
  });

  it('explota atributos por defecto en nodos con attrs ausentes', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', content: [{ type: 'text', text: 'sin nivel' }] },
        { type: 'image' },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe('<h2>sin nivel</h2>');
  });

  it('devuelve cadena vacía para doc sin content', () => {
    expect(renderTiptapToHtml({ type: 'doc' })).toBe('');
  });

  it('renderiza marks desconocidos como texto plano', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'sub', marks: [{ type: 'underline' }] },
          ],
        },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe('<p>sub</p>');
  });

  it('renderiza texto sin campo text como vacío', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text' }] }],
    };

    expect(renderTiptapToHtml(doc)).toBe('<p></p>');
  });

  it('renderiza contenedores sin content como vacíos', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'bulletList' },
        { type: 'codeBlock' },
        { type: 'codeBlock', content: [{ type: 'text' }] },
      ],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<ul></ul><pre><code></code></pre><pre><code></code></pre>',
    );
  });

  it('renderiza imagen segura sin alt ni title', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'https://ejemplo.com/x.png' } }],
    };

    expect(renderTiptapToHtml(doc)).toBe(
      '<img src="https://ejemplo.com/x.png" alt="" loading="lazy" />',
    );
  });
});
