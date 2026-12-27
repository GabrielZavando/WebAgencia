import type { BlogPost } from './blog-fetch';
import { escapeHtml } from '../lib/escape-html';
import { classNames } from '../styles/class-names';

/**
 * Pure helpers for the featured "latest published article" section on /blog.
 *
 * The public API orders articles by created_at descending, not by publication
 * date, so the latest published post must be selected explicitly from the
 * already-fetched list instead of taking the first array item.
 */

/**
 * Returns the published post with the newest publication timestamp.
 * Invalid dates sort as oldest; equal dates tie-break by slug for determinism.
 */
export function selectLatestPost(posts: readonly BlogPost[]): BlogPost | null {
  const published = posts.filter((post) => post.published);
  if (published.length === 0) return null;

  const timestamp = (post: BlogPost): number => {
    const parsed = Date.parse(post.publishedAt);
    return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
  };

  const sorted = [...published].sort((first, second) => {
    const firstTimestamp = timestamp(first);
    const secondTimestamp = timestamp(second);
    if (firstTimestamp !== secondTimestamp) {
      return secondTimestamp - firstTimestamp;
    }
    return first.slug.localeCompare(second.slug);
  });

  return sorted[0] ?? null;
}

/** Formats an ISO date for the featured card, e.g. "20 dic 2026". */
export function formatShortArticleDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return date
    .toLocaleDateString('es-CL', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    .replace(/\./g, '');
}

/**
 * Builds the featured article card markup. All API-derived values are escaped
 * before interpolation; the category badge is omitted when no category exists,
 * and a missing cover falls back to the default blog banner image.
 */
export function renderLatestArticle(
  post: BlogPost,
  fallbackCoverSrc: string,
): string {
  const title = escapeHtml(post.title);
  const excerpt = escapeHtml(post.excerpt);
  const slugPath = `/blog/${encodeURIComponent(post.slug)}`;
  const coverSrc = escapeHtml(post.coverImage ?? fallbackCoverSrc);
  const category = post.category ?? '';
  const badge = category
    ? `<span class="${classNames.latestArticleBadge}" data-latest-category>${escapeHtml(category)}</span>`
    : '';
  const dateLabel = formatShortArticleDate(post.publishedAt);

  return `
    <article id="latestArticleCard" class="${classNames.latestArticleCard}">
      <img
        src="${coverSrc}"
        alt="${title}"
        width="800"
        height="450"
        decoding="async"
        class="${classNames.latestArticleImage}"
      />
      <div class="${classNames.latestArticleContent}">
        <div class="${classNames.latestArticleMeta}">
          ${badge}
          <time class="${classNames.latestArticleDate}" datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(dateLabel)}</time>
        </div>
        <h2 class="${classNames.latestArticleTitle}">
          <a href="${slugPath}" class="${classNames.latestArticleTitleLink}">${title}</a>
        </h2>
        <p class="${classNames.latestArticleExcerpt}">${excerpt}</p>
        <a href="${slugPath}" class="${classNames.latestArticleCta}">
          Leer artículo
          <span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
        </a>
      </div>
    </article>
  `;
}
