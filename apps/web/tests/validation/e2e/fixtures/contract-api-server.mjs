#!/usr/bin/env node
/**
 * Unified validation server for blog E2E (zero dependencies).
 *
 * Single foreground process owned by Playwright's webServer:
 *   1. Binds the contract fixture API on port 4318 immediately:
 *        - GET /api/v1/articles?limit=100  -> { data: Article[], meta }
 *        - GET /api/v1/articles/slug/:slug  -> { data: Article } | 404
 *        - GET /api/v1/categories          -> { data: Category[] }
 *        - GET /api/v1/categories/:id      -> { data: Category } | 404
 *      Any other route answers 404: if the frontend ever calls a ghost
 *      endpoint (e.g. /api/v1/blog/posts), tests fail by contract enforcement.
 *   2. Runs `astro build` as a child with PUBLIC_API_URL=http://localhost:4318,
 *      so getStaticPaths discovers real slugs at build time.
 *   3. After the build, serves the static dist/ output on port 4321 so the
 *      runtime performs REAL HTTP requests against this same process.
 *
 * Because everything lives in one foreground tree, Playwright's kill cleans
 * both ports reliably (no detached daemons, no orphans between runs).
 */

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT_API = Number(process.env.PORT || 4318);
const PORT_STATIC = Number(process.env.STATIC_PORT || 4321);
// apps/web/tests/validation/e2e/fixtures/ -> apps/web/dist/
const DIST_DIR = new URL('../../../../dist/', import.meta.url).pathname;

// ---------------------------------------------------------------------------
// Contract fixtures (mirror docs/api-spec.yml)
// ---------------------------------------------------------------------------

const FIXTURE_CATEGORIES = [
  {
    id: 'cat-marketing',
    name: 'Marketing',
    slug: 'marketing',
    description: 'Artículos sobre marketing digital',
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-20T10:00:00.000Z',
  },
  {
    id: 'cat-tecnologia',
    name: 'Tecnología',
    slug: 'tecnologia',
    description: null,
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-20T10:00:00.000Z',
  },
];

const longParagraph =
  'Aprende a optimizar tu sitio web para motores de búsqueda con esta guía ' +
  'completa de posicionamiento: desde la investigación de palabras clave hasta ' +
  'la velocidad de carga, pasando por la estructura de contenidos, enlaces ' +
  'internos y señales de experiencia de página que miden los algoritmos ' +
  'modernos para posicionar tu marca en los primeros resultados.';

const FIXTURE_ARTICLES = [
  {
    id: 'art-seo',
    title: 'Cómo optimizar tu sitio web para SEO',
    slug: 'como-optimizar-tu-sitio-web-para-seo',
    content: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Optimiza tu SEO' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Aprende a optimizar ' },
            { type: 'text', marks: [{ type: 'bold' }], text: 'tu sitio web' },
            { type: 'text', text: ' paso a paso.' },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Velocidad de carga' }] },
              ],
            },
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Contenido de valor' }] },
              ],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Guía completa',
              marks: [{ type: 'link', attrs: { href: 'https://example.com/guia' } }],
            },
          ],
        },
        { type: 'paragraph', content: [{ type: 'text', text: longParagraph }] },
      ],
    },
    cover_media_id: null,
    // Change fix-public-article-read-model: enriched read model fields.
    // Fixed (non-relative) published_at keeps the e2e date assertion
    // deterministic; cover_url mirrors a resolved media document URL.
    published_at: '2026-12-10T10:00:00.000Z',
    cover_url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
    category_id: 'cat-marketing',
    tags: ['seo'],
    status: 'published',
    author_id: 'user-admin',
    created_at: '2026-12-05T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'art-web',
    title: 'Tendencias de desarrollo web',
    slug: 'tendencias-de-desarrollo-web',
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Las tendencias que definirán la web este año.' },
          ],
        },
      ],
    },
    cover_media_id: null,
    // Legacy article published before published_at existed: exercises the
    // fallbacks (created_at for the date, default banner for the cover).
    // Fixed dates keep art-seo deterministically newer than this article.
    published_at: null,
    cover_url: null,
    category_id: 'cat-tecnologia',
    tags: null,
    status: 'published',
    author_id: 'user-admin',
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-02T10:00:00.000Z',
  },
];

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function send(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(payload));
}

const notFound = (res, message) =>
  send(res, 404, { statusCode: 404, message, error: 'Not Found' });

/** Handles contract API requests (any other path is ghost-enforced 404). */
function handleApiRequest(req, res, pathname) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return true;
  }
  if (req.method !== 'GET') return false;

  if (pathname === '/api/v1/articles') {
    send(res, 200, {
      data: FIXTURE_ARTICLES,
      meta: { total: FIXTURE_ARTICLES.length, page: 1, limit: 100 },
    });
    return true;
  }

  const slugMatch = pathname.match(/^\/api\/v1\/articles\/slug\/([^/]+)$/);
  if (slugMatch) {
    const article = FIXTURE_ARTICLES.find(
      (item) => item.slug === decodeURIComponent(slugMatch[1]),
    );
    if (article) send(res, 200, { data: article });
    else notFound(res, 'Artículo no encontrado');
    return true;
  }

  if (pathname === '/api/v1/categories') {
    send(res, 200, { data: FIXTURE_CATEGORIES });
    return true;
  }

  const categoryMatch = pathname.match(/^\/api\/v1\/categories\/([^/]+)$/);
  if (categoryMatch) {
    const category = FIXTURE_CATEGORIES.find(
      (item) => item.id === decodeURIComponent(categoryMatch[1]),
    );
    if (category) send(res, 200, { data: category });
    else notFound(res, 'Categoría no encontrada');
    return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Static dist/ serving (port 4321, after the build completes)
// ---------------------------------------------------------------------------

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

let staticReady = false;

async function serveStatic(req, res, pathname) {
  if (!staticReady) {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('build in progress');
    return;
  }

  const safePath = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(DIST_DIR, safePath);

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) filePath = join(filePath, 'index.html');
  } catch {
    filePath = filePath.endsWith('/') ? join(filePath, 'index.html') : filePath;
  }

  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream',
    });
    res.end(body);
  } catch {
    try {
      const notFoundPage = await readFile(join(DIST_DIR, '404.html'));
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(notFoundPage);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
    }
  }
}

// ---------------------------------------------------------------------------
// Bootstrap: API first, build, then static serving
// ---------------------------------------------------------------------------

function listen(port, handler) {
  return new Promise((resolve, reject) => {
    const server = createServer(handler);
    server.on('error', reject);
    server.listen(port, () => resolve(server));
  });
}

const apiServerHandler = (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT_API}`);
  if (!handleApiRequest(req, res, pathname)) notFound(res, 'Not Found');
};

const staticServerHandler = (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT_STATIC}`);
  serveStatic(req, res, pathname);
};

async function main() {
  // 1. Contract API up before the build (getStaticPaths queries it).
  await listen(PORT_API, apiServerHandler);
  console.log(`[contract-api-server] API listening on http://localhost:${PORT_API}`);

  // 2. Build with PUBLIC_API_URL baked into the SSG output.
  console.log('[contract-api-server] running astro build...');
  const build = spawn('pnpm', ['build'], {
    env: { ...process.env, PUBLIC_API_URL: `http://localhost:${PORT_API}` },
    stdio: 'inherit',
  });
  const buildCode = await new Promise((resolve) => build.on('exit', resolve));
  if (buildCode !== 0) {
    console.error(`[contract-api-server] build failed with code ${buildCode}`);
    process.exit(1);
  }

  // 3. Serve the built site (readiness for Playwright's URL check).
  staticReady = true;
  await listen(PORT_STATIC, staticServerHandler);
  console.log(`[contract-api-server] static dist/ listening on http://localhost:${PORT_STATIC}`);
}

main().catch((error) => {
  console.error('[contract-api-server] fatal:', error);
  process.exit(1);
});
