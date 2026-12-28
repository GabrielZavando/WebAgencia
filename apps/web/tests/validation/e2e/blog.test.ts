import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    __softNavSentinel?: string;
  }
}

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

/** Marks the current document context to prove navigations stayed client-side. */
async function markDocumentContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__softNavSentinel = 'alive';
  });
}

/** Fails when a navigation replaced the document (full reload lost the sentinel). */
async function expectSameDocumentContext(page: Page): Promise<void> {
  expect(await page.evaluate(() => window.__softNavSentinel)).toBe('alive');
}

const SUPPORTED_THEMES = ['light', 'dark'] as const;

/**
 * Asserts a blog status block is visually readable (block layout, padding,
 * radius and WCAG AA text contrast) in both supported themes.
 */
async function expectReadableBlogState(page: Page, selector: string): Promise<void> {
  const state = page.locator(selector);
  await expect(state).toBeVisible();

  for (const theme of SUPPORTED_THEMES) {
    await page.evaluate((nextTheme) => {
      document.documentElement.setAttribute('data-theme', nextTheme);
    }, theme);

    const metrics = await state.evaluate((element) => {
      const computed = getComputedStyle(element);

      const parseColor = (value: string): [number, number, number] | null => {
        const match = value.match(/rgba?\(([^)]+)\)/);
        if (!match) return null;
        const raw = match[1];
        if (!raw) return null;
        const parts = raw.split(',').map((part) => Number.parseFloat(part.trim()));
        const [red, green, blue] = parts;
        if (red === undefined || green === undefined || blue === undefined) return null;
        return [red, green, blue];
      };

      const luminance = (rgb: [number, number, number]): number => {
        const channel = (value: number): number => {
          const normalized = value / 255;
          return normalized <= 0.03928
            ? normalized / 12.92
            : Math.pow((normalized + 0.055) / 1.055, 2.4);
        };
        return (
          0.2126 * channel(rgb[0]) +
          0.7152 * channel(rgb[1]) +
          0.0722 * channel(rgb[2])
        );
      };

      const contrastRatio = (foreground: string, background: string): number | null => {
        const fg = parseColor(foreground);
        const bg = parseColor(background);
        if (!fg || !bg) return null;
        const lighter = Math.max(luminance(fg), luminance(bg));
        const darker = Math.min(luminance(fg), luminance(bg));
        return (lighter + 0.05) / (darker + 0.05);
      };

      let background = computed.backgroundColor;
      let ancestor: HTMLElement | null = (element as HTMLElement).parentElement;
      while (
        (background === 'rgba(0, 0, 0, 0)' || background === 'transparent') &&
        ancestor
      ) {
        background = getComputedStyle(ancestor).backgroundColor;
        ancestor = ancestor.parentElement;
      }

      return {
        display: computed.display,
        paddingTop: Number.parseFloat(computed.paddingTop),
        paddingLeft: Number.parseFloat(computed.paddingLeft),
        borderRadius: Number.parseFloat(computed.borderTopLeftRadius),
        contrast: contrastRatio(computed.color, background),
      };
    });

    expect(metrics.display).not.toBe('inline');
    expect(metrics.paddingTop).toBeGreaterThan(0);
    expect(metrics.paddingLeft).toBeGreaterThan(0);
    expect(metrics.borderRadius).toBeGreaterThan(0);
    expect(metrics.contrast).not.toBeNull();
    expect(metrics.contrast ?? 0).toBeGreaterThanOrEqual(4.5);
  }
}

test.describe('Blog - Validación del contract real (/api/v1/articles)', () => {
  test('5.1 Listado renderiza posts desde el Tiptap JSON del contract', async ({ page }) => {
    const contractRequests = trackContractRequests(page);

    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    // El artículo más reciente se muestra en la sección destacada y se
    // excluye del grid; el grid conserva el resto de publicados.
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
    // Categoría resuelta por nombre desde /api/v1/categories
    await expect(cards.first()).toContainText('Tecnología');
    // Byline constante del sitio y fecha corta de publicación
    await expect(cards.first().locator('.post-card__meta')).toContainText('Gabriel Zavando');
    await expect(cards.first().locator('.post-card__meta')).toContainText('1 dic 2026');
    // CTA del card rediseñado
    await expect(cards.first().locator('.post-card__cta')).toContainText('Leer artículo');

    await expect(cards.first().locator('.post-card__image')).toHaveCount(0);
    const latest = page.locator('#latestArticleCard');
    await expect(latest).toBeVisible();
    await expect(latest.locator('h2')).toContainText('Cómo optimizar tu sitio web para SEO');
    await expect(latest.locator('img')).toHaveAttribute('src', SEO_COVER_URL);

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
    await expect(page.locator('.post-avatar')).toHaveAttribute('alt', 'Gabriel Zavando');
    await expect(page.locator('#postSummary')).toContainText('Optimiza tu SEO');
    await expect(page.locator('#copyLinkBtn')).toBeVisible();
    await expect(page.locator('#postReadingTime')).toContainText('min de lectura');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.global-search-form')).toHaveCount(0);

    // Portada y fecha desde el read model enriquecido (cover_url +
    // published_at); la fecha se formatea en el navegador con es-CL.
    await expect(page.locator('#postCover img')).toHaveAttribute('src', SEO_COVER_URL);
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

    // El único artículo Marketing es el destacado, que se oculta al haber
    // filtro activo y no pertenece al grid: el grid queda sin coincidencias.
    await expect(page.locator('#noResultsMsg')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.post-card:visible')).toHaveCount(0);
    await expect(page.locator('#latest-article')).toBeHidden();

    await page.goto('/blog?category=Tecnolog%C3%ADa');
    await expect(page.locator('.post-card:visible')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('.post-card:visible')).toContainText('Tendencias de desarrollo web');
    await expect(page.locator('#latest-article')).toBeHidden();
  });

  test('5.7 Post cards insertadas dinámicamente alcanzan opacidad computada 1', async ({ page }) => {
    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    // Los cards se insertan tras el snapshot inicial del reveal: no deben
    // quedarse en la opacidad base de .fade-in (0), invisible para usuarios.
    // Con la sección destacada el grid queda más abajo, fuera del viewport
    // inicial; al entrar en viewport debe revelarse.
    await cards.first().scrollIntoViewIfNeeded();
    await expect(cards.first()).toHaveCSS('opacity', '1');
    await expect(page.locator('#latestArticleCard')).toBeVisible();
  });

  test('5.8 Reduced motion: el contenido fade-in es legible sin depender de la animación', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    await expect(cards.first()).toHaveCSS('opacity', '1');
    await expect(page.locator('.blog-page-title')).toHaveCSS('opacity', '1');
  });
});

test.describe('Blog - Navegación suave y aislamiento asíncrono', () => {
  test('N.1 Llegada a /blog desde otra página por soft navigation inicializa el listado', async ({ page }) => {
    await page.goto('/');
    await markDocumentContext(page);

    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSameDocumentContext(page);

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
    await expect(page.locator('#latestArticleCard')).toBeVisible();
    await expect(page.locator('.skeleton-card')).toHaveCount(0);
  });

  test('N.2 Detalle por soft navigation renderiza contenido, title y meta description del artículo', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('#latestArticleCard')).toBeVisible({ timeout: 10000 });
    await markDocumentContext(page);

    await page.locator('#latestArticleCard h2 a').click();
    await expect(page).toHaveURL(/\/blog\/como-optimizar-tu-sitio-web-para-seo$/);
    await expectSameDocumentContext(page);

    const postContent = page.locator('#postContent');
    await expect(postContent).toBeVisible({ timeout: 10000 });
    await expect(postContent.locator('h2')).toHaveText('Optimiza tu SEO');
    await expect(postContent).toContainText('Aprende a optimizar');
    await expect(page.locator('#skeletonBanner')).toHaveCount(0);
    await expect(page.locator('#postCover img')).toHaveAttribute('src', SEO_COVER_URL);

    await expect(page).toHaveTitle('Cómo optimizar tu sitio web para SEO | Agencia Digital');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /Optimiza tu SEO/,
    );
  });

  test('N.3 Volver al listado por soft navigation lo renderiza de nuevo sin duplicados', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('#latestArticleCard')).toBeVisible({ timeout: 10000 });
    await markDocumentContext(page);

    await page.locator('.post-card__title a').first().click();
    await expect(page.locator('#postContent')).toContainText('Las tendencias que definirán la web', {
      timeout: 10000,
    });
    await expect(page).toHaveURL(/\/blog\/tendencias-de-desarrollo-web$/);
    await expectSameDocumentContext(page);

    await page.locator('.back-link').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSameDocumentContext(page);

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('#latestArticleCard')).toHaveCount(1);
    await expect(page.locator('.skeleton-card')).toHaveCount(0);
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
  });

  test('N.4 Respuesta tardía del listado tras salir no altera la página actual', async ({ page }) => {
    await page.route('**/api/v1/articles*', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });

    await page.goto('/');
    await markDocumentContext(page);
    const listRequest = page.waitForRequest(
      (request) => new URL(request.url()).pathname === '/api/v1/articles',
    );

    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await listRequest;

    // Leave while the list request is still pending.
    await page.locator('header a.btn-nav[href="/contacto"]').click();
    await expect(page).toHaveURL(/\/contacto$/);

    // Let the delayed response settle; the current page must stay untouched.
    await page.waitForTimeout(2000);
    await expectSameDocumentContext(page);
    await expect(page.locator('.post-card')).toHaveCount(0);
    await expect(page.locator('.blog-error-message')).toHaveCount(0);
  });

  test('N.5 Revisitar /blog con una carga previa pendiente ignora la respuesta obsoleta', async ({ page }) => {
    const staleArticle = {
      id: 'art-stale',
      title: 'Artículo obsoleto de prueba',
      slug: 'articulo-obsoleto',
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Respuesta obsoleta de una visita anterior.' }],
          },
        ],
      },
      cover_media_id: null,
      published_at: '2026-12-01T10:00:00.000Z',
      cover_url: null,
      category_id: 'cat-marketing',
      tags: null,
      status: 'published',
      author_id: 'user-admin',
      created_at: '2026-11-01T10:00:00.000Z',
      updated_at: '2026-11-01T10:00:00.000Z',
    };

    let listRequestCount = 0;
    let markStaleResponseSent: () => void = () => {};
    const staleResponseSent = new Promise<void>((resolve) => {
      markStaleResponseSent = resolve;
    });

    await page.route('**/api/v1/articles*', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      listRequestCount += 1;
      if (listRequestCount === 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [staleArticle],
            meta: { total: 1, page: 1, limit: 100 },
          }),
        });
        markStaleResponseSent();
        return;
      }
      await route.continue();
    });

    await page.goto('/');
    await markDocumentContext(page);

    const firstRequest = page.waitForRequest(
      (request) => new URL(request.url()).pathname === '/api/v1/articles',
    );
    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await firstRequest;

    // Leave and come back before the first visit's response settles.
    await page.locator('header a.btn-nav[href="/contacto"]').click();
    await expect(page).toHaveURL(/\/contacto$/);
    const secondRequest = page.waitForRequest(
      (request) => new URL(request.url()).pathname === '/api/v1/articles',
    );
    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await secondRequest;

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    await staleResponseSent;
    await page.waitForTimeout(250);

    await expectSameDocumentContext(page);
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
    await expect(page.locator('.post-card', { hasText: 'Artículo obsoleto de prueba' })).toHaveCount(0);
    await expect(page.locator('.blog-error-message')).toHaveCount(0);
  });

  test('N.6 Respuesta tardía del detalle tras salir no altera la página actual', async ({ page }) => {
    let releaseDetailResponse: () => void = () => {};
    const detailResponseGate = new Promise<void>((resolve) => {
      releaseDetailResponse = resolve;
    });

    await page.route('**/api/v1/articles/slug/**', async (route) => {
      await detailResponseGate;
      await route.continue();
    });

    await page.goto('/blog');
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('#latestArticleCard')).toBeVisible({ timeout: 10000 });
    await markDocumentContext(page);

    const detailRequest = page.waitForRequest(
      (request) => new URL(request.url()).pathname.startsWith('/api/v1/articles/slug/'),
      { timeout: 5000 },
    );
    await page.locator('#latestArticleCard h2 a').click();
    await expect(page).toHaveURL(/\/blog\/como-optimizar-tu-sitio-web-para-seo$/);
    await detailRequest;

    // Leave before the detail response is released.
    await page.locator('header a.btn-nav[href="/contacto"]').click();
    await expect(page).toHaveURL(/\/contacto$/);
    releaseDetailResponse();

    await page.waitForTimeout(1500);
    await expectSameDocumentContext(page);
    await expect(page.locator('#postContent')).toHaveCount(0);
    await expect(page.locator('#postCover')).toHaveCount(0);
    await expect(page.locator('.post-title')).toHaveCount(0);
  });

  test('N.7 Error en soft navigation: un clic en Reintentar dispara exactamente una petición', async ({ page }) => {
    let failListRequests = true;
    const listRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/articles') {
        listRequests.push(request.url());
      }
    });
    await page.route('**/api/v1/articles*', async (route) => {
      if (new URL(route.request().url()).pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      if (failListRequests) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 500,
            message: 'Error interno del servidor',
            error: 'Internal Server Error',
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.goto('/');
    await markDocumentContext(page);

    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSameDocumentContext(page);

    const errorState = page.locator('.blog-error-message');
    await expect(errorState).toContainText('No se pudieron cargar los artículos', {
      timeout: 10000,
    });
    expect(listRequests).toHaveLength(1);

    failListRequests = false;
    await page.locator('#retryBtn').click();
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('#latestArticleCard')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(300);
    expect(listRequests).toHaveLength(2);
    await expect(errorState).toHaveCount(0);
  });
});

test.describe('Blog - Presentación, grid responsive y estados legibles', () => {
  test('P.1 Mobile 375px: una columna sin overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    const grid = page.locator('.posts-grid');
    await expect(grid).toHaveCSS('display', 'grid');
    const columns = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    expect(columns.trim().split(/\s+/)).toHaveLength(1);

    const firstBox = await cards.nth(0).boundingBox();
    expect(firstBox).not.toBeNull();
    if (!firstBox) throw new Error('Cards sin layout');
    expect(firstBox.width).toBeLessThanOrEqual(375);

    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(horizontalOverflow).toBe(false);
  });

  test('P.2 Desktop: grid distribuye las cards en múltiples columnas', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    const grid = page.locator('.posts-grid');
    await expect(grid).toHaveCSS('display', 'grid');

    // Con el artículo destacado fuera del grid solo queda una card; el
    // layout multicolumna se verifica por las pistas computadas del grid.
    const columns = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    expect(columns.trim().split(/\s+/).length).toBeGreaterThan(1);
  });

  test('P.3 Card expone affordance en hover y focus sin desplazar el layout', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    const card = page.locator('.post-card').first();
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await card.scrollIntoViewIfNeeded();

    const getAffordanceStyle = (target: typeof card): Promise<string> =>
      target.evaluate((el) => {
        const computed = getComputedStyle(el);
        return `${computed.boxShadow}|${computed.borderColor}`;
      });

    const baseSnapshot = await getAffordanceStyle(card);
    const baseBox = await card.boundingBox();
    expect(baseBox).not.toBeNull();
    if (!baseBox) throw new Error('Card sin layout');

    await card.hover();
    await expect
      .poll(() => getAffordanceStyle(card), { timeout: 2000 })
      .not.toBe(baseSnapshot);

    const hoverBox = await card.boundingBox();
    expect(hoverBox).not.toBeNull();
    if (!hoverBox) throw new Error('Card sin layout');
    expect(hoverBox.x).toBe(baseBox.x);
    expect(hoverBox.y).toBe(baseBox.y);
    expect(hoverBox.width).toBe(baseBox.width);
    expect(hoverBox.height).toBe(baseBox.height);

    await page.mouse.move(0, 0);
    await card.locator('.post-card__title a').focus();
    await expect
      .poll(() => getAffordanceStyle(card), { timeout: 2000 })
      .not.toBe(baseSnapshot);
  });

  test('P.4 Estado vacío legible en ambos temas', async ({ page }) => {
    await page.route('**/api/v1/articles*', async (route) => {
      if (new URL(route.request().url()).pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 100 } }),
      });
    });

    await page.goto('/blog');

    const emptyState = page.locator('.blog-empty-message');
    await expect(emptyState).toBeVisible({ timeout: 10000 });
    await expect(emptyState).toContainText('No hay artículos publicados aún');
    await expectReadableBlogState(page, '.blog-empty-message');
  });

  test('P.5 Estado de error legible en ambos temas con botón de reintento', async ({ page }) => {
    await page.route('**/api/v1/articles*', async (route) => {
      if (new URL(route.request().url()).pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 500,
          message: 'Error interno del servidor',
          error: 'Internal Server Error',
        }),
      });
    });

    await page.goto('/blog');

    const errorState = page.locator('.blog-error-message');
    await expect(errorState).toBeVisible({ timeout: 10000 });
    await expect(errorState).toContainText('No se pudieron cargar los artículos');
    await expectReadableBlogState(page, '.blog-error-message');
    await expect(page.locator('#retryBtn')).toBeVisible();
  });

  test('P.6 Estado sin resultados legible en ambos temas sin superponerse al listado', async ({ page }) => {
    await page.goto('/blog');
    await expect(page.locator('.post-card')).toHaveCount(1, { timeout: 10000 });

    const noResults = page.locator('#noResultsMsg');
    // El filtrado de Search está fuera de este fix; se activa el estado
    // documentado (display flex) para validar su presentación.
    await noResults.evaluate((el) => {
      el.classList.remove('hidden');
      (el as HTMLElement).style.display = 'flex';
    });

    await expect(noResults).toBeVisible();
    await expect(noResults).toContainText('No hay coincidencias con la búsqueda.');
    await expectReadableBlogState(page, '.no-results-message');

    const noResultsBox = await noResults.boundingBox();
    const gridBox = await page.locator('.posts-grid').boundingBox();
    expect(noResultsBox).not.toBeNull();
    expect(gridBox).not.toBeNull();
    if (!noResultsBox || !gridBox) throw new Error('Estados sin layout');
    expect(noResultsBox.y + noResultsBox.height).toBeLessThanOrEqual(gridBox.y + 1);
  });
});
