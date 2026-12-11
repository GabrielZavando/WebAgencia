import type { Article } from '@webastro/shared-types';

/**
 * Builds the site sitemap XML from the static pages plus the published
 * articles of the public contract (`GET /api/v1/articles` envelope).
 *
 * Extracted from `src/pages/sitemap.xml.ts` so the mapping rules
 * (status filter, ISO lastmod derivation) are unit-testable.
 */

interface StaticPage {
  path: string;
  priority: string;
}

const STATIC_PAGES: StaticPage[] = [
  { path: '', priority: '1.0' },
  { path: '/servicios', priority: '0.9' },
  { path: '/metodologia', priority: '0.9' },
  { path: '/diagnostico', priority: '0.9' },
  { path: '/blog', priority: '0.8' },
  { path: '/politica-de-privacidad', priority: '0.5' },
];

/** ISO lastmod candidate: freshest first (updated_at, then created_at). */
function deriveLastMod(article: Article): string | null {
  return article.updated_at || article.created_at || null;
}

export function buildSitemapXml(articles: Article[], siteUrl: string): string {
  let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  sitemap += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  for (const page of STATIC_PAGES) {
    sitemap += `  <url>\n`;
    sitemap += `    <loc>${siteUrl}${page.path}</loc>\n`;
    sitemap += `    <changefreq>weekly</changefreq>\n`;
    sitemap += `    <priority>${page.priority}</priority>\n`;
    sitemap += `  </url>\n`;
  }

  for (const article of articles) {
    // Only published articles are publicly reachable (contract status field).
    if (article.status !== 'published') continue;

    sitemap += `  <url>\n`;
    sitemap += `    <loc>${siteUrl}/blog/${article.slug}</loc>\n`;
    const lastMod = deriveLastMod(article);
    if (lastMod) {
      sitemap += `    <lastmod>${lastMod}</lastmod>\n`;
    }
    sitemap += `    <changefreq>monthly</changefreq>\n`;
    sitemap += `    <priority>0.6</priority>\n`;
    sitemap += `  </url>\n`;
  }

  sitemap += `</urlset>`;
  return sitemap;
}
