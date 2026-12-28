import type { BlogPost } from './blog-fetch';
import { formatShortArticleDate } from './blog-latest';
import { escapeHtml } from '../lib/escape-html';
import { classNames } from '../styles/class-names';

export const MAX_RELATED_POSTS = 3;

function timestampOf(post: BlogPost): number {
  const parsed = Date.parse(post.publishedAt);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

/**
 * Selects up to `limit` published posts excluding the current slug, ordered
 * by publication date descending (invalid dates last, slug tie-break).
 */
export function selectRelatedPosts(
  posts: readonly BlogPost[],
  currentSlug: string,
  limit: number = MAX_RELATED_POSTS,
): BlogPost[] {
  return posts
    .filter((post) => post.published && post.slug !== currentSlug)
    .sort((first, second) => {
      const firstTimestamp = timestampOf(first);
      const secondTimestamp = timestampOf(second);
      if (firstTimestamp !== secondTimestamp) {
        return secondTimestamp - firstTimestamp;
      }
      return first.slug.localeCompare(second.slug);
    })
    .slice(0, Math.max(0, limit));
}

/** Renders one related article card with escaped API values. */
export function renderRelatedPost(post: BlogPost, fallbackCoverSrc: string): string {
  const href = `/blog/${encodeURIComponent(post.slug)}`;
  const title = escapeHtml(post.title);
  const coverSrc = escapeHtml(post.coverImage ?? fallbackCoverSrc);
  const category = post.category
    ? `<span class="${classNames.articleRelatedCategory}">${escapeHtml(post.category)}</span>`
    : '';
  const dateLabel = formatShortArticleDate(post.publishedAt);

  return `
    <article class="${classNames.articleRelatedCard}">
      <div class="${classNames.articleRelatedImage}">
        <img
          src="${coverSrc}"
          alt="${title}"
          width="800"
          height="450"
          loading="lazy"
          decoding="async"
          class="${classNames.articleRelatedImageEl}"
        />
      </div>
      <div class="${classNames.articleRelatedContent}">
        <div class="${classNames.articleRelatedMeta}">
          ${category}
          <time datetime="${escapeHtml(post.publishedAt)}" class="${classNames.articleRelatedDate}">${escapeHtml(dateLabel)}</time>
        </div>
        <h3 class="${classNames.articleRelatedCardTitle}">
          <a href="${href}" class="${classNames.articleRelatedCardLink}">${title}</a>
        </h3>
        <p class="${classNames.articleRelatedExcerpt}">${escapeHtml(post.excerpt)}</p>
        <a href="${href}" class="${classNames.blogPostCta}">
          Leer artículo
          <span class="${classNames.blogPostCtaIcon}" aria-hidden="true">arrow_forward</span>
        </a>
      </div>
    </article>
  `;
}
