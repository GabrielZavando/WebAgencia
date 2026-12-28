import { describe, expect, it } from 'vitest';
import type { BlogPost } from './blog-fetch';
import {
  formatShortArticleDate,
  renderLatestArticle,
  selectLatestPost,
} from './blog-latest';

const buildPost = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  slug: 'como-optimizar-tu-sitio-web-para-seo',
  title: 'Cómo optimizar tu sitio web para SEO',
  excerpt: 'Aprende a optimizar tu sitio web paso a paso.',
  content: '<p>Aprende a optimizar tu sitio web paso a paso.</p>',
  coverImage: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
  category: 'Marketing',
  author: 'Gabriel Zavando',
  publishedAt: '2026-12-10T10:00:00.000Z',
  readingTimeMinutes: 1,
  published: true,
  ...overrides,
});

const FALLBACK_COVER = '/images/banner-blog.jpg';

describe('selectLatestPost', () => {
  it('returns null for an empty list', () => {
    expect(selectLatestPost([])).toBeNull();
  });

  it('ignores unpublished posts even when they have a newer date', () => {
    const draft = buildPost({
      slug: 'draft-newer',
      publishedAt: '2026-12-20T10:00:00.000Z',
      published: false,
    });
    const published = buildPost({
      slug: 'published-older',
      publishedAt: '2026-12-10T10:00:00.000Z',
      published: true,
    });

    expect(selectLatestPost([draft, published])?.slug).toBe('published-older');
  });

  it('selects the published post with the newest publishedAt regardless of array order', () => {
    const older = buildPost({
      slug: 'older',
      publishedAt: '2026-12-01T10:00:00.000Z',
    });
    const newest = buildPost({
      slug: 'newest',
      publishedAt: '2026-12-10T10:00:00.000Z',
    });
    const middle = buildPost({
      slug: 'middle',
      publishedAt: '2026-12-05T10:00:00.000Z',
    });

    expect(selectLatestPost([older, newest, middle])?.slug).toBe('newest');
    expect(selectLatestPost([newest, older, middle])?.slug).toBe('newest');
  });

  it('uses the legacy fallback date exposed as publishedAt', () => {
    const legacy = buildPost({
      slug: 'legacy-created-fallback',
      publishedAt: '2026-12-15T10:00:00.000Z',
    });
    const explicit = buildPost({
      slug: 'explicit-published-at',
      publishedAt: '2026-12-10T10:00:00.000Z',
    });

    expect(selectLatestPost([explicit, legacy])?.slug).toBe(
      'legacy-created-fallback',
    );
  });

  it('breaks equal-date ties deterministically by slug', () => {
    const beta = buildPost({
      slug: 'beta',
      publishedAt: '2026-12-10T10:00:00.000Z',
    });
    const alpha = buildPost({
      slug: 'alpha',
      publishedAt: '2026-12-10T10:00:00.000Z',
    });

    expect(selectLatestPost([beta, alpha])?.slug).toBe('alpha');
  });

  it('treats invalid dates as oldest so a valid post still wins', () => {
    const invalid = buildPost({
      slug: 'invalid-date',
      publishedAt: 'not-a-date',
    });
    const valid = buildPost({
      slug: 'valid-date',
      publishedAt: '2026-12-10T10:00:00.000Z',
    });

    expect(selectLatestPost([invalid, valid])?.slug).toBe('valid-date');
  });
});

describe('formatShortArticleDate', () => {
  it('formats a valid ISO date as a short Spanish date', () => {
    expect(formatShortArticleDate('2026-12-20T12:00:00.000Z')).toBe(
      '20 dic 2026',
    );
  });

  it('returns an empty string for an invalid date', () => {
    expect(formatShortArticleDate('not-a-date')).toBe('');
  });
});

describe('renderLatestArticle', () => {
  it('renders the featured card with an h2 title link, category badge, date, excerpt, cover, and CTA', () => {
    const html = renderLatestArticle(buildPost(), FALLBACK_COVER);

    expect(html).toContain('id="latestArticleCard"');
    expect(html).toContain('<h2');
    expect(html).toContain('href="/blog/como-optimizar-tu-sitio-web-para-seo"');
    expect(html).toContain('https://storage.googleapis.com/bucket/media/media-1-portada.jpg');
    expect(html).toContain('Marketing');
    expect(html).toContain('10 dic 2026');
    expect(html).toContain('2026-12-10T10:00:00.000Z');
    expect(html).toContain('Aprende a optimizar tu sitio web paso a paso.');
    expect(html).toContain('Leer artículo');
    expect(html).toContain('arrow_forward');
  });

  it('escapes markup in title, excerpt, cover URL, and alt text', () => {
    const html = renderLatestArticle(
      buildPost({
        title: '<script>alert("x")</script> & más',
        excerpt: '<img src=x onerror=1>',
        coverImage: 'https://example.com/cover.jpg?a=1&b="2"',
      }),
      FALLBACK_COVER,
    );

    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x onerror=1>');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; más');
    expect(html).toContain('&lt;img src=x onerror=1&gt;');
    expect(html).toContain('cover.jpg?a=1&amp;b=&quot;2&quot;');
  });

  it('omits the category badge when category is null', () => {
    const html = renderLatestArticle(
      buildPost({ category: null }),
      FALLBACK_COVER,
    );

    expect(html).not.toContain('data-latest-category');
    expect(html).not.toContain('latestArticleBadge');
  });

  it('uses the default banner cover when coverImage is null', () => {
    const html = renderLatestArticle(
      buildPost({ coverImage: null }),
      FALLBACK_COVER,
    );

    expect(html).toContain(`src="${FALLBACK_COVER}"`);
    expect(html).not.toContain('storage.googleapis.com');
  });

  it('encodes the slug in title and CTA links', () => {
    const post = buildPost({ slug: 'señal & ruido' });
    const encodedPath = '/blog/se%C3%B1al%20%26%20ruido';
    const html = renderLatestArticle(post, FALLBACK_COVER);

    expect(html.match(new RegExp(`href="${encodedPath}"`, 'g'))).toHaveLength(2);
  });
});
