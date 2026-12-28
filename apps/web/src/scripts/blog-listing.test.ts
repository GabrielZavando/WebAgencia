import { describe, expect, it } from 'vitest';
import type { BlogPost } from './blog-fetch';
import {
  badgeToneForCategory,
  formatArticleCount,
  renderPostCard,
} from './blog-listing';

const buildPost = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  slug: 'tendencias-de-desarrollo-web',
  title: 'Tendencias de desarrollo web',
  excerpt: 'Las tendencias que definirán la web este año.',
  content: '<p>Las tendencias que definirán la web este año.</p>',
  coverImage: 'https://storage.googleapis.com/bucket/media/media-2-portada.jpg',
  category: 'Tecnología',
  author: 'Gabriel Zavando',
  publishedAt: '2026-12-01T10:00:00.000Z',
  readingTimeMinutes: 1,
  published: true,
  ...overrides,
});

describe('formatArticleCount', () => {
  it('uses singular for one article', () => {
    expect(formatArticleCount(1)).toBe('1 artículo');
  });

  it('uses plural for zero and multiple articles', () => {
    expect(formatArticleCount(0)).toBe('0 artículos');
    expect(formatArticleCount(2)).toBe('2 artículos');
    expect(formatArticleCount(6)).toBe('6 artículos');
  });
});

describe('badgeToneForCategory', () => {
  it('is deterministic for the same category', () => {
    const first = badgeToneForCategory('Marketing');
    const second = badgeToneForCategory('Marketing');

    expect(first).toBe(second);
    expect(['aquamarine', 'royal-violet']).toContain(first);
  });

  it('maps categories across the two approved brand palettes', () => {
    const tones = new Set([
      badgeToneForCategory('Marketing'),
      badgeToneForCategory('Tecnología'),
    ]);

    expect(tones.size).toBe(2);
  });

  it('handles empty and accented category names without throwing', () => {
    expect(['aquamarine', 'royal-violet']).toContain(badgeToneForCategory(''));
    expect(['aquamarine', 'royal-violet']).toContain(
      badgeToneForCategory('Automatización & IA'),
    );
  });
});

describe('renderPostCard', () => {
  it('renders a grid card with preserved filter hooks and metadata', () => {
    const html = renderPostCard(buildPost());

    expect(html).toContain('class="post-card fade-in');
    expect(html).toContain('data-title="tendencias de desarrollo web"');
    expect(html).toContain('data-category="tecnología"');
    expect(html).toContain('post-card__image');
    expect(html).toContain('post-card__content');
    expect(html).toContain('post-card__title');
    expect(html).toContain('post-card__meta');
    expect(html).toContain('post-card__category');
    expect(html).toContain('post-card__excerpt');
    expect(html).toContain('post-card__cta');
    expect(html).toContain('width="800"');
    expect(html).toContain('height="450"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('Gabriel Zavando');
    expect(html).toContain('href="/blog?category=Tecnolog%C3%ADa"');
  });

  it('uses an h3 title heading and renders the short publication date', () => {
    const html = renderPostCard(buildPost());

    expect(html).toContain('<h3 class="post-card__title');
    expect(html).not.toContain('<h2');
    expect(html).toContain('<time');
    expect(html).toContain('datetime="2026-12-01T10:00:00.000Z"');
    expect(html).toContain('1 dic 2026');
  });

  it('renders the full-width CTA with Leer artículo and encoded links', () => {
    const post = buildPost({ slug: 'señal & ruido' });
    const encodedPath = '/blog/se%C3%B1al%20%26%20ruido';
    const html = renderPostCard(post);

    expect(html.match(new RegExp(`href="${encodedPath}"`, 'g'))).toHaveLength(2);
    expect(html).toContain('Leer artículo');
    expect(html).toContain('arrow_forward');
    expect(html).toContain('aria-hidden="true"');
  });

  it('uses a deterministic brand badge palette class for the category', () => {
    const html = renderPostCard(buildPost({ category: 'Tecnología' }));
    const expectedClass =
      badgeToneForCategory('Tecnología') === 'aquamarine'
        ? 'bg-home-aquamarine/15'
        : 'bg-home-royal-violet/25';

    expect(html).toContain(expectedClass);
  });

  it('omits the category badge and link when category is null', () => {
    const html = renderPostCard(buildPost({ category: null }));

    expect(html).not.toContain('post-card__category');
    expect(html).toContain('data-category=""');
    expect(html).toContain('Gabriel Zavando');
    expect(html).toContain('1 dic 2026');
  });

  it('escapes markup in title, excerpt, category, author, cover URL, and alt text', () => {
    const html = renderPostCard(
      buildPost({
        title: '<script>alert("x")</script> & más',
        excerpt: '<img src=x onerror=1>',
        category: 'A & "<b>B</b>',
        author: 'Gabriel <Zavando>',
        coverImage: 'https://example.com/cover.jpg?a=1&b="2"',
      }),
    );

    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x onerror=1>');
    expect(html).not.toContain('<b>B</b>');
    expect(html).not.toContain('<Zavando>');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; más');
    expect(html).toContain('&lt;img src=x onerror=1&gt;');
    expect(html).toContain('cover.jpg?a=1&amp;b=&quot;2&quot;');
  });

  it('omits the cover image when coverImage is null', () => {
    const html = renderPostCard(buildPost({ coverImage: null }));

    expect(html).not.toContain('post-card__image');
    expect(html).not.toContain('<img');
  });
});
