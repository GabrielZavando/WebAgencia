import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Mocks the shared api-client so blog-fetch tests run against a controlled
 * HTTP layer without touching import.meta.env or the network.
 */
vi.mock('../lib/api-client', () => {
  class ApiError extends Error {
    type: string;
    status?: number;

    constructor(type: string, message: string, status?: number) {
      super(message);
      this.name = 'ApiError';
      this.type = type;
      this.status = status;
    }
  }

  return {
    ApiError,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

import { ApiError, apiClient } from '../lib/api-client';
import { fetchBlogPostBySlug, fetchBlogPosts } from './blog-fetch';

const mockGet = vi.mocked(apiClient.get);

const tiptapDoc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const LONG_TEXT = 'Lorem ipsum '.repeat(20).trim(); // > 150 chars

const buildArticle = (overrides: Record<string, unknown> = {
  // Defaults kept intentionally explicit for contract clarity.
}) => ({
  id: 'art-1',
  title: 'Cómo optimizar tu sitio web para SEO',
  slug: 'como-optimizar-tu-sitio-web-para-seo',
  content: tiptapDoc('Contenido'),
  cover_media_id: null,
  category_id: 'cat-123',
  tags: null,
  status: 'published',
  author_id: 'user-1',
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-02T10:00:00.000Z',
  ...overrides,
});

const buildArticlesResponse = (articles: unknown[]) => ({
  data: articles,
  meta: { total: articles.length, page: 1, limit: 100 },
});

const buildCategory = (overrides: Record<string, unknown> = {}) => ({
  id: 'cat-123',
  name: 'Marketing',
  slug: 'marketing',
  description: null,
  created_at: '2026-11-01T10:00:00.000Z',
  updated_at: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const buildCategoriesResponse = (categories: unknown[]) => ({
  data: categories,
});

describe('fetchBlogPosts - contract real /api/v1/articles', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockGet.mockReset();
  });

  it('requests GET /api/v1/articles?limit=100 (no ghost endpoints)', async () => {
    mockGet.mockResolvedValue(buildArticlesResponse([]));

    await fetchBlogPosts();

    expect(mockGet).toHaveBeenCalledWith('/api/v1/articles?limit=100');
    expect(mockGet.mock.calls[0]?.[0]).not.toContain('blog/posts');
  });

  it('unwraps the { data, meta } envelope and returns the posts', async () => {
    mockGet.mockResolvedValue(buildArticlesResponse([buildArticle()]));

    const posts = await fetchBlogPosts();

    expect(posts).toHaveLength(1);
    expect(posts[0]?.slug).toBe('como-optimizar-tu-sitio-web-para-seo');
    expect(posts[0]?.title).toBe('Cómo optimizar tu sitio web para SEO');
  });

  it('propagates ApiError when the API fails', async () => {
    mockGet.mockRejectedValue(
      new ApiError('HTTP_ERROR', 'Error en la petición API', 500),
    );

    await expect(fetchBlogPosts()).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
    });
  });

  it('caches posts in sessionStorage (blog_posts_cache) within the 5 min TTL', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([buildArticle()]);
    });

    await fetchBlogPosts();

    const raw = sessionStorage.getItem('blog_posts_cache');
    expect(raw).not.toBeNull();
    const entry = JSON.parse(raw!) as { timestamp: number; posts: unknown[] };
    expect(entry.posts).toHaveLength(1);

    // Second call within TTL is served from cache (no extra API calls).
    const callsAfterFirstLoad = mockGet.mock.calls.length;
    expect(callsAfterFirstLoad).toBeGreaterThan(0);
    await fetchBlogPosts();
    expect(mockGet.mock.calls.length).toBe(callsAfterFirstLoad);
  });

  it('refetches when the cache entry is older than 5 minutes', async () => {
    mockGet.mockResolvedValue(buildArticlesResponse([]));
    sessionStorage.setItem(
      'blog_posts_cache',
      JSON.stringify({
        timestamp: Date.now() - 5 * 60 * 1000 - 1,
        posts: [],
      }),
    );

    await fetchBlogPosts();

    expect(
      mockGet.mock.calls.some(([endpoint]) => endpoint === '/api/v1/articles?limit=100'),
    ).toBe(true);
  });
});

describe('fetchBlogPosts - Article to BlogPost mapping', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockGet.mockReset();
  });

  it('resolves the category name via GET /api/v1/categories', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') {
        return buildCategoriesResponse([buildCategory()]);
      }
      return buildArticlesResponse([buildArticle()]);
    });

    const posts = await fetchBlogPosts();

    expect(mockGet).toHaveBeenCalledWith('/api/v1/categories');
    expect(posts[0]?.category).toBe('Marketing');
  });

  it('degrades to category null when the categories request fails', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') {
        throw new ApiError('NETWORK_ERROR', 'Error de conexión con el servidor');
      }
      return buildArticlesResponse([buildArticle()]);
    });

    const posts = await fetchBlogPosts();

    expect(posts).toHaveLength(1);
    expect(posts[0]?.category).toBeNull();
  });

  it('degrades to category null when the category_id is unknown', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') {
        return buildCategoriesResponse([buildCategory({ id: 'cat-other' })]);
      }
      return buildArticlesResponse([buildArticle()]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.category).toBeNull();
  });

  it('uses the constant byline "Gabriel Zavando"', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([buildArticle()]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.author).toBe('Gabriel Zavando');
  });

  it('derives the excerpt from the Tiptap text, truncated to 150 chars', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([buildArticle({ content: tiptapDoc(LONG_TEXT) })]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.excerpt).toHaveLength(153); // 150 chars + "..."
    expect(posts[0]?.excerpt?.endsWith('...')).toBe(true);
  });

  it('keeps short excerpts untouched', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([buildArticle()]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.excerpt).toBe('Contenido');
  });

  it('maps coverImage from the resolved cover_url', async () => {
    // Change fix-public-article-read-model (design D6): the API owns the
    // cover resolution (media id -> url, legacy http passthrough); the
    // client no longer inspects cover_media_id.
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({
          id: 'a1',
          slug: 's1',
          cover_url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
        }),
        // Pre-change payload: no cover_url field at all.
        buildArticle({ id: 'a2', slug: 's2' }),
        buildArticle({ id: 'a3', slug: 's3', cover_url: null }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.coverImage).toBe(
      'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
    );
    expect(posts[1]?.coverImage).toBeNull();
    expect(posts[2]?.coverImage).toBeNull();
  });

  it('prefers published_at for publishedAt with created_at fallback', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({
          id: 'a1',
          slug: 's1',
          published_at: '2026-12-10T10:00:00.000Z',
        }),
        // Legacy article published before published_at existed.
        buildArticle({ id: 'a2', slug: 's2', published_at: null }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.publishedAt).toBe('2026-12-10T10:00:00.000Z');
    expect(posts[1]?.publishedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('maps publishedAt from created_at with updated_at fallback', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({ id: 'a1', slug: 's1' }),
        buildArticle({
          id: 'a2',
          slug: 's2',
          created_at: '',
          updated_at: '2026-12-05T10:00:00.000Z',
        }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.publishedAt).toBe('2026-12-01T10:00:00.000Z');
    expect(posts[1]?.publishedAt).toBe('2026-12-05T10:00:00.000Z');
  });

  it('maps published from the contract status field', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({ id: 'a1', slug: 's1', status: 'published' }),
        buildArticle({ id: 'a2', slug: 's2', status: 'draft' }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.published).toBe(true);
    expect(posts[1]?.published).toBe(false);
  });

  it('renders the Tiptap content into the post HTML', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({
          content: {
            type: 'doc',
            content: [
              { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Sección' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'Cuerpo' }] },
            ],
          },
        }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.content).toBe('<h2>Sección</h2><p>Cuerpo</p>');
  });

  it('derives reading time from Tiptap text at ~200 words/min and drops it for empty bodies', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') return buildCategoriesResponse([]);
      return buildArticlesResponse([
        buildArticle({
          id: 'a1',
          slug: 's1',
          content: tiptapDoc('palabra '.repeat(401).trim()),
        }),
        buildArticle({
          id: 'a2',
          slug: 's2',
          content: tiptapDoc('cuatro palabras solamente'),
        }),
        buildArticle({
          id: 'a3',
          slug: 's3',
          content: { type: 'doc', content: [{ type: 'horizontalRule' }] },
        }),
      ]);
    });

    const posts = await fetchBlogPosts();

    expect(posts[0]?.readingTimeMinutes).toBe(3);
    expect(posts[1]?.readingTimeMinutes).toBe(1);
    expect(posts[2]?.readingTimeMinutes).toBeNull();
  });

  it('caches the already-mapped posts (no re-mapping on cache hits)', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories') {
        return buildCategoriesResponse([buildCategory()]);
      }
      return buildArticlesResponse([buildArticle()]);
    });

    await fetchBlogPosts();

    const raw = sessionStorage.getItem('blog_posts_cache');
    const entry = JSON.parse(raw!) as { posts: Array<{ category: string | null; author: string }> };
    expect(entry.posts[0]?.category).toBe('Marketing');
    expect(entry.posts[0]?.author).toBe('Gabriel Zavando');
  });
});

describe('fetchBlogPostBySlug - detail endpoint /api/v1/articles/slug/:slug', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mockGet.mockReset();
  });

  it('requests GET /api/v1/articles/slug/:slug and maps the article', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories/cat-123') {
        return { data: buildCategory() };
      }
      return { data: buildArticle() };
    });

    const post = await fetchBlogPostBySlug('como-optimizar-tu-sitio-web-para-seo');

    expect(mockGet).toHaveBeenCalledWith('/api/v1/articles/slug/como-optimizar-tu-sitio-web-para-seo');
    expect(post?.slug).toBe('como-optimizar-tu-sitio-web-para-seo');
    expect(post?.title).toBe('Cómo optimizar tu sitio web para SEO');
    expect(post?.author).toBe('Gabriel Zavando');
    expect(post?.content).toBe('<p>Contenido</p>');
  });

  it('maps cover_url and published_at on the detail view', async () => {
    // Change fix-public-article-read-model (task 7.1): the detail view
    // consumes the enriched read model like the list does.
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories/cat-123') {
        return { data: buildCategory() };
      }
      return {
        data: buildArticle({
          cover_url: 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
          published_at: '2026-12-10T10:00:00.000Z',
        }),
      };
    });

    const post = await fetchBlogPostBySlug('como-optimizar-tu-sitio-web-para-seo');

    expect(post?.coverImage).toBe(
      'https://storage.googleapis.com/bucket/media/media-1-portada.jpg',
    );
    expect(post?.publishedAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it('resolves the detail category name via GET /api/v1/categories/:id', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories/cat-123') {
        return { data: buildCategory() };
      }
      return { data: buildArticle() };
    });

    const post = await fetchBlogPostBySlug('como-optimizar-tu-sitio-web-para-seo');

    expect(post?.category).toBe('Marketing');
  });

  it('degrades gracefully when the category fetch fails', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories/cat-123') {
        throw new ApiError('NETWORK_ERROR', 'Error de conexión con el servidor');
      }
      return { data: buildArticle() };
    });

    const post = await fetchBlogPostBySlug('como-optimizar-tu-sitio-web-para-seo');

    expect(post?.category).toBeNull();
    expect(post?.slug).toBe('como-optimizar-tu-sitio-web-para-seo');
  });

  it('returns null on 404 (unknown or unpublished slug)', async () => {
    mockGet.mockRejectedValue(new ApiError('HTTP_ERROR', 'Artículo no encontrado', 404));

    const post = await fetchBlogPostBySlug('no-existe');

    expect(post).toBeNull();
  });

  it('rethrows non-404 API errors', async () => {
    mockGet.mockRejectedValue(new ApiError('HTTP_ERROR', 'Error interno', 500));

    await expect(fetchBlogPostBySlug('x')).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
    });
  });

  it('encodes the slug in the request path', async () => {
    mockGet.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/api/v1/categories/cat-123') {
        return { data: buildCategory() };
      }
      return { data: buildArticle() };
    });

    await fetchBlogPostBySlug('a b/c');

    expect(mockGet).toHaveBeenCalledWith('/api/v1/articles/slug/a%20b%2Fc');
  });
});
