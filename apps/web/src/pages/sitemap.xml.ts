import type { APIRoute } from 'astro';
import type { Article } from '@webastro/shared-types';
import { buildSitemapXml } from '../lib/sitemap-builder';

export const GET: APIRoute = async ({ request }) => {
  // Build-time fetch from the real public contract endpoint. A failed request
  // degrades to a sitemap with only the static pages (never breaks the build).
  const apiUrl = import.meta.env.PUBLIC_API_URL || import.meta.env.PUBLIC_API_BASE_URL || '';

  // Determine the site base URL: explicit env var, request origin, or the
  // production domain as a last resort for local builds.
  let siteUrl = import.meta.env.PUBLIC_SITE_URL;

  if (!siteUrl) {
    const origin = new URL(request.url).origin;
    if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
      siteUrl = 'https://gabrielzavando.cl';
    } else {
      siteUrl = origin;
    }
  }

  let articles: Article[] = [];

  try {
    const response = await fetch(`${apiUrl}/api/v1/articles?limit=100`);
    if (response.ok) {
      const payload = (await response.json()) as { data: Article[] };
      articles = payload.data;
    }
  } catch (error) {
    console.error('Error fetching published articles for sitemap:', error);
  }

  const sitemap = buildSitemapXml(articles, siteUrl);

  return new Response(sitemap, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate',
    },
  });
};
