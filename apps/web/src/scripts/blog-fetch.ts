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
  readingTimeMinutes: number | null;
  published: boolean;
}

const ARTICLES_ENDPOINT = '/api/v1/articles?limit=100';
const CATEGORIES_ENDPOINT = '/api/v1/categories';

/** Byline shown while the API does not expose author names publicly. */
const AUTHOR_BYLINE = 'Gabriel Zavando';

const EXCERPT_MAX_LENGTH = 150;
const WORDS_PER_MINUTE = 200;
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
 * Category names are resolved here; the cover comes from the derived
 * `cover_url` (the API owns media-id resolution and legacy passthrough,
 * design D6) and the display date prefers `published_at`, falling back to
 * `created_at`/`updated_at` for articles published before the field
 * existed. Pages only consume the final view (design.md D4).
 */
function articleToBlogPost(article: Article, categoryName: string | null): BlogPost {
  return {
    slug: article.slug,
    title: article.title,
    excerpt: deriveExcerpt(article.content),
    content: renderTiptapToHtml(article.content),
    coverImage: article.cover_url ?? null,
    category: categoryName,
    author: AUTHOR_BYLINE,
    publishedAt:
      article.published_at || article.created_at || article.updated_at,
    readingTimeMinutes: estimateReadingTimeMinutes(article.content),
    published: article.status === 'published',
  };
}

/**
 * Estimates reading time from the plain text of a Tiptap document.
 * Returns null when the document has no readable words.
 */
export function estimateReadingTimeMinutes(content: Article['content']): number | null {
  const words = extractTiptapText(content).split(/\s+/).filter(Boolean).length;
  if (words === 0) return null;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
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
