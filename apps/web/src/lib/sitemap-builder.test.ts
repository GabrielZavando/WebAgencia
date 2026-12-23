import { describe, expect, it } from 'vitest';
import type { Article } from '@webastro/shared-types';
import { buildSitemapXml } from './sitemap-builder';

const buildArticle = (overrides: Partial<Article> = {}): Article => ({
  id: 'art-1',
  title: 'Título',
  slug: 'mi-post',
  content: { type: 'doc', content: [] },
  cover_media_id: null,
  category_id: 'cat-1',
  tags: null,
  status: 'published',
  author_id: 'user-1',
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-02T10:00:00.000Z',
  ...overrides,
});

const SITE_URL = 'https://gabrielzavando.cl';

describe('buildSitemapXml', () => {
  it('includes the static pages with their priorities', () => {
    const xml = buildSitemapXml([], SITE_URL);

    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`<loc>${SITE_URL}</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/contacto</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/blog</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/politica-de-privacidad</loc>`);
    expect(xml).not.toContain(`${SITE_URL}/servicios`);
    expect(xml).not.toContain(`${SITE_URL}/metodologia`);
    expect(xml).not.toContain(`${SITE_URL}/diagnostico`);
    expect(xml).toContain('<priority>1.0</priority>');
  });

  it('includes one entry per published article with ISO lastmod from updated_at', () => {
    const xml = buildSitemapXml(
      [buildArticle({ slug: 'post-uno', updated_at: '2026-12-02T10:00:00.000Z' })],
      SITE_URL,
    );

    expect(xml).toContain(`<loc>${SITE_URL}/blog/post-uno</loc>`);
    expect(xml).toContain('<lastmod>2026-12-02T10:00:00.000Z</lastmod>');
  });

  it('falls back to created_at when updated_at is missing', () => {
    const xml = buildSitemapXml(
      [buildArticle({ slug: 'post-dos', updated_at: '', created_at: '2026-11-20T10:00:00.000Z' })],
      SITE_URL,
    );

    expect(xml).toContain(`<loc>${SITE_URL}/blog/post-dos</loc>`);
    expect(xml).toContain('<lastmod>2026-11-20T10:00:00.000Z</lastmod>');
  });

  it('excludes non-published articles (contract status field)', () => {
    const xml = buildSitemapXml(
      [buildArticle({ slug: 'draft-post', status: 'draft' })],
      SITE_URL,
    );

    expect(xml).not.toContain(`<loc>${SITE_URL}/blog/draft-post</loc>`);
  });

  it('omits lastmod when an article has no usable dates', () => {
    const xml = buildSitemapXml(
      [buildArticle({ slug: 'sin-fechas', created_at: '', updated_at: '' })],
      SITE_URL,
    );

    expect(xml).toContain(`<loc>${SITE_URL}/blog/sin-fechas</loc>`);
    const entry = xml.split('<loc>https://gabrielzavando.cl/blog/sin-fechas</loc>')[1] ?? '';
    expect(entry.split('</url>')[0]).not.toContain('<lastmod>');
  });

  it('is valid XML-shaped output (single urlset root, closed)', () => {
    const xml = buildSitemapXml([buildArticle()], SITE_URL);

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.endsWith('</urlset>')).toBe(true);
    expect(xml.match(/<urlset/g)?.length).toBe(1);
  });
});
