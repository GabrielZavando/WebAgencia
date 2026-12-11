import type { Article, Category } from '@webastro/shared-types';
import { ApiError, apiClient } from '../lib/api-client';
import { extractTiptapText, renderTiptapToHtml } from '../lib/tiptap-html';

/**
 * View model consumed by the blog pages.
 *
 * `content` is HTML rendered client-side from the article's Tiptap JSON
 * (see `src/lib/tiptap-html.ts`); `author` is a constant byline because the
 * public API does not expose author names (`GET /api/v1/users` is admin-only).
 */
export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  category: string | null;
  author: string;
  publishedAt: string;
  published: boolean;
}

const ARTICLES_ENDPOINT = '/api/v1/articles?limit=100';
const CATEGORIES_ENDPOINT = '/api/v1/categories';

/** Byline shown while the API does not expose author names publicly. */
const AUTHOR_BYLINE = 'Gabriel Zavando';

const EXCERPT_MAX_LENGTH = 150;
const STORAGE_KEY = 'blog_posts_cache';
const CACHE_TTL_MS = 5 * 60 * 1000;

interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
}

interface ArticlesListResponse {
  data: Article[];
  meta: PaginationMeta;
}

interface CategoriesListResponse {
  data: Category[];
}

interface ArticleBySlugResponse {
  data: Article;
}

interface CategoryResponse {
  data: Category;
}

interface CacheEntry {
  timestamp: number;
  posts: BlogPost[];
}

function getCache(): BlogPost[] | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const entry: CacheEntry = JSON.parse(raw);
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return entry.posts;
  } catch {
    return null;
  }
}

function setCache(posts: BlogPost[]): void {
  try {
    const entry: CacheEntry = { timestamp: Date.now(), posts };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // sessionStorage unavailable (private mode, disabled storage)
  }
}

/**
 * Maps a contract `Article` to the blog view model.
 *
 * Category names, excerpt, cover and rendered HTML are derived here so the
 * pages only consume the final view (design.md D4).
 */
function articleToBlogPost(article: Article, categoryName: string | null): BlogPost {
  return {
    slug: article.slug,
    title: article.title,
    excerpt: deriveExcerpt(article.content),
    content: renderTiptapToHtml(article.content),
    coverImage: resolveCoverImage(article.cover_media_id),
    category: categoryName,
    author: AUTHOR_BYLINE,
    publishedAt: article.created_at || article.updated_at,
    published: article.status === 'published',
  };
}

/** Derives a short excerpt from the plain text of a Tiptap document. */
function deriveExcerpt(content: Article['content']): string {
  const text = extractTiptapText(content);
  if (text.length > EXCERPT_MAX_LENGTH) {
    return `${text.slice(0, EXCERPT_MAX_LENGTH)}...`;
  }
  return text;
}

/**
 * Uses `cover_media_id` as a cover image only when it is an http(s) URL
 * (api-spec allows "media ID or temporary URL"). Media IDs cannot be
 * resolved publicly yet, so anything else falls back to the default banner.
 */
function resolveCoverImage(coverMediaId: string | null): string | null {
  if (!coverMediaId) return null;
  return /^https?:\/\//i.test(coverMediaId) ? coverMediaId : null;
}

/**
 * Fetches the public category list and indexes it by id.
 * Degrades to an empty map on failure so posts render without a chip.
 */
async function fetchCategoryMap(): Promise<Map<string, string>> {
  try {
    const response = await apiClient.get<CategoriesListResponse>(CATEGORIES_ENDPOINT);
    return new Map(response.data.map((category: Category) => [category.id, category.name]));
  } catch {
    return new Map();
  }
}

export async function fetchBlogPosts(): Promise<BlogPost[]> {
  const cached = getCache();
  if (cached) return cached;

  const [response, categories] = await Promise.all([
    apiClient.get<ArticlesListResponse>(ARTICLES_ENDPOINT),
    fetchCategoryMap(),
  ]);

  const posts = response.data.map((article) =>
    articleToBlogPost(article, categories.get(article.category_id) ?? null),
  );

  setCache(posts);
  return posts;
}

/**
 * Fetches a single published article by slug from the public detail endpoint.
 * A 404 (unknown or unpublished slug) resolves to null so the UI can show a
 * friendly "not found" state; any other failure propagates as ApiError.
 */
export async function fetchBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  let response: ArticleBySlugResponse;
  try {
    response = await apiClient.get<ArticleBySlugResponse>(
      `/api/v1/articles/slug/${encodeURIComponent(slug)}`,
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }

  const category = await fetchCategoryName(response.data.category_id);
  return articleToBlogPost(response.data, category);
}

/** Resolves a single category name by id, degrading to null on failure. */
async function fetchCategoryName(categoryId: string): Promise<string | null> {
  try {
    const response = await apiClient.get<CategoryResponse>(
      `/api/v1/categories/${encodeURIComponent(categoryId)}`,
    );
    return response.data.name;
  } catch {
    return null;
  }
}
