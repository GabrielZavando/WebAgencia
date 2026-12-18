import { test, expect, type Page } from '@playwright/test';

/**
 * Blog E2E validation against the REAL API contract.
 *
 * The validation webServer (playwright-validation.config.ts) starts the
 * zero-dep contract fixture server (tests/validation/e2e/fixtures/
 * contract-api-server.mjs) and builds the SSG site with
 * PUBLIC_API_URL=http://localhost:4318. Happy paths therefore perform REAL
 * HTTP requests (no route interception); page.route is only used to force
 * error scenarios on the real paths. Ghost endpoints are 404-enforced by the
 * fixture server, so any contract regression fails these tests.
 */

const ARTICLES_URL_PATTERN = '/api/v1/articles?limit=100';

// Change fix-public-article-read-model: enriched read model values served
// by the contract fixture (mirrors the API's derived cover_url and the
// persisted published_at of the SEO article).
const SEO_COVER_URL = 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg';
const SEO_PUBLISHED_AT = '2026-12-10T10:00:00.000Z';

/** Collects blog contract requests performed by the page. */
function trackContractRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/api/v1/articles') || url.includes('/api/v1/categories')) {
      urls.push(url);
    }
  });
  return urls;
}

test.describe('Blog - Validación del contract real (/api/v1/articles)', () => {
  test('5.1 Listado renderiza posts desde el Tiptap JSON del contract', async ({ page }) => {
    const contractRequests = trackContractRequests(page);

    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(2, { timeout: 10000 });

    await expect(cards.first()).toContainText('Cómo optimizar tu sitio web para SEO');
    // Categoría resuelta por nombre desde /api/v1/categories
    await expect(cards.first()).toContainText('Marketing');
    await expect(cards.nth(1)).toContainText('Tecnología');
    // Byline constante del sitio
    await expect(cards.first().locator('.post-card__meta')).toContainText('Gabriel Zavando');

    // Portada resuelta desde cover_url (art-seo); el artículo legacy sin
    // cover_url renderiza sin imagen (fallback al banner por defecto).
    await expect(cards.first().locator('.post-card__image img')).toHaveAttribute('src', SEO_COVER_URL);
    await expect(cards.nth(1).locator('.post-card__image')).toHaveCount(0);

    // Contract enforcement: the list hits the real endpoint, never a ghost one.
    expect(contractRequests.some((url) => url.includes(ARTICLES_URL_PATTERN))).toBe(true);
    expect(
      contractRequests.some(
        (url) => url.includes('/api/v1/blog') || url.includes('/api/v1/blog/posts'),
      ),
    ).toBe(false);
  });

  test('5.2 Caché sessionStorage: recarga dentro de 5 min no refresca la lista', async ({ page }) => {
    const contractRequests = trackContractRequests(page);

    await page.goto('/blog');
    await expect(page.locator('.post-card').first()).toBeVisible({ timeout: 10000 });

    const cached = await page.evaluate(() => sessionStorage.getItem('blog_posts_cache'));
    expect(cached).not.toBeNull();

    const listRequestsAfterFirstLoad = contractRequests.filter((url) =>
      url.includes(ARTICLES_URL_PATTERN),
    );
    expect(listRequestsAfterFirstLoad).toHaveLength(1);

    await page.reload();
    await expect(page.locator('.post-card').first()).toBeVisible({ timeout: 10000 });

    const listRequestsAfterReload = contractRequests.filter((url) =>
      url.includes(ARTICLES_URL_PATTERN),
    );
    expect(listRequestsAfterReload).toHaveLength(1);
  });

  test('5.3 Error 500 en listado: mensaje cloud_off + botón Reintentar que recupera', async ({ page }) => {
    await page.route('**/api/v1/articles*', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 500,
          message: 'Error interno del servidor',
          error: 'Internal Server Error',
        }),
      }),
    );

    await page.goto('/blog');

    const errorMsg = page.locator('.blog-error-message');
    await expect(errorMsg).toBeVisible({ timeout: 10000 });
    await expect(errorMsg).toContainText('No se pudieron cargar los artículos');

    const retryBtn = page.locator('#retryBtn');
    await expect(retryBtn).toBeVisible();

    // Recovery: with the real endpoint available again, retry renders posts.
    await page.unroute('**/api/v1/articles*');
    await retryBtn.click();
    await expect(page.locator('.post-card').first()).toBeVisible({ timeout: 10000 });
  });

  test('5.4 Detalle renderiza contenido Tiptap, categoría y byline', async ({ page }) => {
    await page.goto('/blog/como-optimizar-tu-sitio-web-para-seo');

    const postContent = page.locator('#postContent');
    await expect(postContent).toBeVisible({ timeout: 10000 });

    // Contenido renderizado desde el doc Tiptap del contract
    await expect(postContent.locator('h2')).toHaveText('Optimiza tu SEO');
    await expect(postContent).toContainText('Aprende a optimizar');
    await expect(postContent.locator('strong')).toHaveText('tu sitio web');
    await expect(postContent.locator('li')).toHaveCount(2);
    await expect(postContent.locator('a[href="https://example.com/guia"]')).toBeVisible();

    // Metadata del detalle
    await expect(page.locator('.post-author')).toContainText('Gabriel Zavando');
    await expect(page.locator('.post-category')).toContainText('Marketing');

    // Portada y fecha desde el read model enriquecido (cover_url +
    // published_at); la fecha se formatea en el navegador con es-CL.
    await expect(page.locator('#postBanner img')).toHaveAttribute('src', SEO_COVER_URL);
    const expectedDate = new Date(SEO_PUBLISHED_AT).toLocaleDateString('es-CL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    await expect(page.locator('.post-date')).toHaveText(expectedDate);

    await expect(page).toHaveTitle(/Cómo optimizar tu sitio web para SEO/);
  });

  test('5.5 Detalle con slug 404: mensaje "Artículo no encontrado"', async ({ page }) => {
    await page.route('**/api/v1/articles/slug/**', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 404,
          message: 'Artículo no encontrado',
          error: 'Not Found',
        }),
      }),
    );

    await page.goto('/blog/tendencias-de-desarrollo-web');

    await expect(page.locator('#postContent')).toContainText('Artículo no encontrado', {
      timeout: 10000,
    });
  });

  test('5.6 Filtro ?category= por nombre (case-insensitive) oculta cards ajenas', async ({ page }) => {
    await page.goto('/blog?category=Marketing');

    const cards = page.locator('.post-card');
    await expect(cards.first()).toBeVisible({ timeout: 10000 });

    await expect(cards.filter({ hasText: 'Cómo optimizar tu sitio web para SEO' })).toBeVisible();
    await expect(cards.filter({ hasText: 'Tendencias de desarrollo web' })).toBeHidden();
  });
});
