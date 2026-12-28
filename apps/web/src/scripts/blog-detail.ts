import { fetchBlogPostBySlug, fetchBlogPosts, type BlogPost } from './blog-fetch';
import { renderRelatedPost, selectRelatedPosts } from './blog-related';
import { sanitizeBlogHtml } from '../lib/blog-sanitize';
import { escapeHtml } from '../lib/escape-html';
import { classNames } from '../styles/class-names';

/**
 * Runtime logic for the blog post detail page (/blog/<slug>).
 *
 * Loaded as a bundled module by src/pages/blog/[...slug].astro; the default
 * cover fallback and author avatar are passed via data attributes instead of
 * `define:vars` (which forces `is:inline` and breaks module imports).
 */

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('es-CL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function renderHeader(
  header: HTMLElement,
  post: BlogPost,
  opts: { avatarSrc: string; formattedDate: string },
): void {
  const title = escapeHtml(post.title);
  const category = post.category
    ? `<a href="/blog?category=${encodeURIComponent(post.category)}" class="${classNames.articleCategory}">${escapeHtml(post.category)}</a>`
    : '';
  const readingTime =
    post.readingTimeMinutes !== null
      ? `<span id="postReadingTime" class="${classNames.articleReadingTime}">· ${post.readingTimeMinutes} min de lectura</span>`
      : '';

  header.innerHTML = `
    <header class="${classNames.articleHeader}">
      <div class="${classNames.articleTopRow}">
        <a href="/blog" class="${classNames.articleBackLink}">
          <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
          Volver al Blog
        </a>
        <div class="${classNames.articleMeta}">
          ${category}
          <time datetime="${escapeHtml(post.publishedAt)}" class="${classNames.articleDate}">${opts.formattedDate}</time>
          ${readingTime}
        </div>
      </div>
      <h1 id="postTitle" class="${classNames.articleTitle}">${title}</h1>
      <p id="postSummary" class="${classNames.articleSummary}">${escapeHtml(post.excerpt)}</p>
      <div class="${classNames.articleAuthorRow}">
        <div class="${classNames.articleAuthor}">
          <img
            src="${escapeHtml(opts.avatarSrc)}"
            alt="Gabriel Zavando"
            width="48"
            height="48"
            class="${classNames.articleAvatar}"
          />
          <div class="${classNames.articleAuthorText}">
            <span class="${classNames.articleAuthorName}">Gabriel Zavando</span>
            <span class="${classNames.articleAuthorRole}">Desde Valparaíso · Recepcionista IA 24/7</span>
          </div>
        </div>
        <button type="button" id="copyLinkBtn" class="${classNames.articleCopyButton}">
          <span class="material-symbols-outlined text-base" aria-hidden="true">link</span>
          <span id="copyLinkLabel">Copiar enlace</span>
        </button>
        <span id="copyStatus" class="sr-only" role="status" aria-live="polite"></span>
      </div>
    </header>
  `;
}

function renderCover(cover: HTMLElement, coverSrc: string, title: string): void {
  cover.innerHTML = `
    <img
      src="${coverSrc}"
      alt="${escapeHtml(title)}"
      width="1200"
      height="675"
      decoding="async"
      class="${classNames.articleCoverImage}"
    />
  `;
  cover.hidden = false;
}

function attachCopyLinkHandler(header: HTMLElement): void {
  const button = header.querySelector<HTMLButtonElement>('#copyLinkBtn');
  const label = header.querySelector<HTMLElement>('#copyLinkLabel');
  const status = header.querySelector<HTMLElement>('#copyStatus');
  if (!button) return;

  button.addEventListener('click', () => {
    void (async () => {
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          throw new Error('Clipboard API unavailable');
        }
        await navigator.clipboard.writeText(window.location.href);
        if (!status?.isConnected) return;
        status.textContent = 'Enlace copiado';
        if (label) label.textContent = 'Enlace copiado';
      } catch {
        if (!status?.isConnected) return;
        status.textContent = 'No se pudo copiar el enlace';
        if (label) label.textContent = 'No se pudo copiar';
      }
    })();
  });
}

const MIN_LOAD_DELAY_MS = 800;
const MIN_ERROR_DELAY_MS = 1200;

let detailGeneration = 0;

async function loadRelatedArticles(
  slug: string,
  isCurrent: () => boolean,
  relatedSection: HTMLElement,
  relatedList: HTMLElement,
  fallbackCoverSrc: string,
): Promise<void> {
  try {
    const posts = await fetchBlogPosts();
    if (!isCurrent()) return;
    const related = selectRelatedPosts(posts, slug);
    if (related.length === 0) {
      relatedList.innerHTML = '';
      relatedSection.hidden = true;
      return;
    }
    relatedList.innerHTML = related
      .map((post) => renderRelatedPost(post, fallbackCoverSrc))
      .join('');
    relatedSection.hidden = false;
  } catch {
    if (!isCurrent()) return;
    relatedList.innerHTML = '';
    relatedSection.hidden = true;
  }
}

async function loadBlogDetail(generation: number): Promise<void> {
  const slug = window.location.pathname.replace('/blog/', '');
  const articlePage = document.getElementById('articlePage');
  const header = document.getElementById('postHeader');
  const cover = document.getElementById('postCover');
  const postContent = document.getElementById('postContent');
  const cta = document.getElementById('postCta');
  const relatedSection = document.getElementById('relatedArticles');
  const relatedList = document.getElementById('relatedList');

  if (
    !slug ||
    !articlePage ||
    !header ||
    !cover ||
    !postContent ||
    !cta ||
    !relatedSection ||
    !relatedList
  ) {
    return;
  }

  const defaultCoverSrc = articlePage.dataset.bannerSrc || '';
  const avatarSrc = articlePage.dataset.authorAvatarSrc || '';
  const startTime = Date.now();
  const isCurrent = (): boolean =>
    generation === detailGeneration &&
    articlePage.isConnected &&
    header.isConnected &&
    cover.isConnected &&
    postContent.isConnected &&
    cta.isConnected &&
    relatedSection.isConnected &&
    relatedList.isConnected;

  const resetContentState = (): void => {
    header.innerHTML = '';
    cover.hidden = true;
    cover.innerHTML = '';
    cta.hidden = true;
    relatedSection.hidden = true;
    relatedList.innerHTML = '';
  };

  resetContentState();

  try {
    const post = await fetchBlogPostBySlug(slug);
    if (!isCurrent()) return;

    const elapsedAfterFetch = Date.now() - startTime;
    if (elapsedAfterFetch < MIN_LOAD_DELAY_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_LOAD_DELAY_MS - elapsedAfterFetch));
    }
    if (!isCurrent()) return;

    if (!post) {
      resetContentState();
      postContent.innerHTML =
        '<p class="blog-empty-message">Artículo no encontrado</p>';
      return;
    }

    document.title = `${post.title} | Agencia Digital`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', post.excerpt || post.title);

    // BlogPost.content is already rendered from Tiptap JSON by the
    // whitelist-based renderer; sanitizeBlogHtml is defense in depth.
    const htmlContent = sanitizeBlogHtml(post.content);
    const formattedDate = formatDate(post.publishedAt);
    const coverSrc = post.coverImage
      ? escapeHtml(post.coverImage)
      : defaultCoverSrc;

    renderHeader(header, post, { avatarSrc, formattedDate });
    attachCopyLinkHandler(header);
    renderCover(cover, coverSrc, post.title);
    postContent.innerHTML = htmlContent;
    cta.hidden = false;
    void loadRelatedArticles(slug, isCurrent, relatedSection, relatedList, defaultCoverSrc);
  } catch {
    const elapsed = Date.now() - startTime;
    if (elapsed < MIN_ERROR_DELAY_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_ERROR_DELAY_MS - elapsed));
    }
    if (!isCurrent()) return;

    resetContentState();
    postContent.innerHTML = `
      <div class="blog-error-message">
        <span class="material-symbols-outlined text-5xl text-primary mb-2">cloud_off</span>
        <p>No se pudo cargar el artículo. Verifica tu conexión o intenta más tarde.</p>
        <a href="/blog" class="btn-cta inline-block mt-2">Volver al blog</a>
      </div>
    `;
  }
}

function handleBlogDetailPageLoad(): void {
  detailGeneration += 1;
  void loadBlogDetail(detailGeneration);
}

export function initBlogDetail(): void {
  document.addEventListener('astro:before-preparation', () => {
    detailGeneration += 1;
  });
  document.addEventListener('astro:page-load', handleBlogDetailPageLoad);
}

initBlogDetail();
