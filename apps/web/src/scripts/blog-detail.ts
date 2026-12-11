import { fetchBlogPostBySlug } from './blog-fetch';
import { sanitizeBlogHtml } from '../lib/blog-sanitize';
import { escapeHtml } from '../lib/escape-html';

/**
 * Runtime logic for the blog post detail page (/blog/<slug>).
 *
 * Loaded as a bundled module by src/pages/blog/[...slug].astro; the default
 * cover fallback image is passed via the `data-banner-src` attribute instead
 * of `define:vars` (which forces `is:inline` and breaks module imports).
 */

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('es-CL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function renderBanner(
  bannerContainer: HTMLElement,
  opts: {
    coverSrc: string;
    title: string;
    author: string;
    category: string;
    publishedAt: string;
    formattedDate: string;
  },
): void {
  bannerContainer.innerHTML = `
    <div class="relative w-full h-full aspect-[2/1] overflow-hidden">
      <img src="${opts.coverSrc}" alt="${opts.title}" class="absolute inset-0 w-full h-full object-cover" />
      <div class="absolute inset-0 bg-black/40"></div>
      <div class="relative z-10 flex flex-col items-center justify-center h-full p-8">
        <a href="/blog" class="back-link">
          <span class="material-symbols-outlined">arrow_back</span> Volver al blog
        </a>
        <header class="post-header-content text-center">
          <time datetime="${escapeHtml(opts.publishedAt)}" class="post-date">${opts.formattedDate}</time>
          <h1 class="post-title">${opts.title}</h1>
          <div class="post-meta">
            <span class="post-author">Por ${opts.author}</span>
            ${opts.category ? `<a href="/blog?category=${encodeURIComponent(opts.category)}" class="post-category"><span class="material-symbols-outlined align-middle text-[1.1rem] mr-1">label</span> ${opts.category}</a>` : ''}
          </div>
        </header>
      </div>
    </div>
  `;
}

export function initBlogDetail(): void {
  document.addEventListener('DOMContentLoaded', async () => {
    const slug = window.location.pathname.replace('/blog/', '');
    const skeletonBanner = document.getElementById('skeletonBanner');
    const postContent = document.getElementById('postContent');
    const bannerContainer = document.getElementById('postBanner');

    if (!slug || !postContent || !bannerContainer) return;

    const defaultCoverSrc =
      (bannerContainer as HTMLElement).dataset.bannerSrc || '';
    const startTime = Date.now();

    try {
      const post = await fetchBlogPostBySlug(slug);

      const elapsed = Date.now() - startTime;
      if (elapsed < 800) {
        await new Promise((resolve) => setTimeout(resolve, 800 - elapsed));
      }

      if (!post) {
        if (skeletonBanner) skeletonBanner.remove();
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

      if (skeletonBanner) skeletonBanner.remove();

      const coverSrc = post.coverImage
        ? escapeHtml(post.coverImage)
        : defaultCoverSrc;

      renderBanner(bannerContainer, {
        coverSrc,
        title: escapeHtml(post.title),
        author: escapeHtml(post.author),
        category: post.category ? escapeHtml(post.category) : '',
        publishedAt: post.publishedAt,
        formattedDate,
      });

      postContent.innerHTML = htmlContent;
    } catch {
      const elapsed = Date.now() - startTime;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }

      if (skeletonBanner) skeletonBanner.remove();
      postContent.innerHTML = `
        <div class="blog-error-message">
          <span class="material-symbols-outlined text-5xl text-primary mb-2">cloud_off</span>
          <p>No se pudo cargar el artículo. Verifica tu conexión o intenta más tarde.</p>
          <a href="/blog" class="btn-cta inline-block mt-2">Volver al blog</a>
        </div>
      `;
    }
  });
}

initBlogDetail();
