import type { BlogPost } from './blog-fetch';
import { escapeHtml } from '../lib/escape-html';
import { formatShortArticleDate } from './blog-latest';
import { classNames } from '../styles/class-names';

/**
 * Pure helpers for the public blog grid cards on /blog.
 *
 * The listing is rendered client-side from the API view model, so card markup
 * and metadata labels are built here to keep escaping and date formatting
 * testable outside the Astro page script.
 */

export type BadgeTone = 'aquamarine' | 'royal-violet';

/** Formats the grid article counter, e.g. "1 artículo" / "3 artículos". */
export function formatArticleCount(count: number): string {
  return `${count} ${count === 1 ? 'artículo' : 'artículos'}`;
}

/**
 * Deterministically maps a category name to one of the two approved brand
 * badge palettes so every post of the same category shares its badge tone.
 */
export function badgeToneForCategory(category: string): BadgeTone {
  let parity = 0;
  for (const character of category) {
    parity = (parity + (character.codePointAt(0) ?? 0)) % 2;
  }
  return parity === 0 ? 'aquamarine' : 'royal-violet';
}

/** Builds the runtime grid card markup with all search/filter hooks intact. */
export function renderPostCard(post: BlogPost): string {
  const title = escapeHtml(post.title);
  const excerpt = escapeHtml(post.excerpt);
  const author = escapeHtml(post.author);
  const publishedAt = escapeHtml(post.publishedAt);
  const dateLabel = escapeHtml(formatShortArticleDate(post.publishedAt));
  const dataTitle = escapeHtml(post.title.toLowerCase());
  const dataCategory = escapeHtml((post.category ?? '').toLowerCase());
  const slugPath = `/blog/${encodeURIComponent(post.slug)}`;

  const categoryHtml = post.category
    ? (() => {
        const rawCategory = post.category;
        const toneClass =
          badgeToneForCategory(rawCategory) === 'aquamarine'
            ? classNames.blogPostCategoryAquamarine
            : classNames.blogPostCategoryRoyalViolet;
        const categoryHref = `/blog?category=${escapeHtml(encodeURIComponent(rawCategory))}`;
        return `<a href="${categoryHref}" class="post-card__category ${toneClass}">${escapeHtml(rawCategory)}</a>`;
      })()
    : '';

  const coverHtml = post.coverImage
    ? `
      <div class="post-card__image ${classNames.blogPostImage}">
        <img
          src="${escapeHtml(post.coverImage)}"
          alt="${title}"
          loading="lazy"
          decoding="async"
          width="800"
          height="450"
          class="${classNames.blogPostImageEl}"
        />
      </div>`
    : '';

  return `
    <article class="post-card fade-in ${classNames.blogPostCard}" data-title="${dataTitle}" data-category="${dataCategory}">
      ${coverHtml}
      <div class="post-card__content ${classNames.blogPostContent}">
        <div class="post-card__meta ${classNames.blogPostMeta}">
          ${categoryHtml}
          <div class="${classNames.blogPostMetaRight}">
            <span class="post-card__author ${classNames.blogPostAuthor}">${author}</span>
            <time class="post-card__date ${classNames.blogPostDate}" datetime="${publishedAt}">${dateLabel}</time>
          </div>
        </div>
        <h3 class="post-card__title ${classNames.blogPostTitle}">
          <a href="${slugPath}" class="${classNames.blogPostTitleLink}">${title}</a>
        </h3>
        <p class="post-card__excerpt ${classNames.blogPostExcerpt}">${excerpt}</p>
        <a href="${slugPath}" class="post-card__cta ${classNames.blogPostCta}">
          Leer artículo
          <span class="material-symbols-outlined ${classNames.blogPostCtaIcon}" aria-hidden="true">arrow_forward</span>
        </a>
      </div>
    </article>
  `;
}
