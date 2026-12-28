import { test, expect } from '@playwright/test';

const SEO_COVER_URL = 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg';
const SEO_PUBLISHED_AT = '2026-12-10T10:00:00.000Z';
const SEO_SLUG = 'como-optimizar-tu-sitio-web-para-seo';

async function openSeoArticle(page: import('@playwright/test').Page): Promise<void> {
  await page.goto(`/blog/${SEO_SLUG}`);
  await expect(page.locator('#postContent')).toContainText('Aprende a optimizar', {
    timeout: 10000,
  });
}

test.describe('Blog article detail - editorial layout', () => {
  test('renders one h1, editorial metadata, summary and author row', async ({ page }) => {
    await openSeoArticle(page);

    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Cómo optimizar tu sitio web para SEO');
    await expect(page.locator('.post-category')).toHaveText('Marketing');
    await expect(page.locator('.post-date')).toHaveText(
      new Date(SEO_PUBLISHED_AT).toLocaleDateString('es-CL', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    );
    await expect(page.locator('#postReadingTime')).toContainText('min de lectura');
    await expect(page.locator('#postSummary')).toHaveText(
      /Optimiza tu SEO\s+Aprende a optimizar/,
    );
    await expect(page.locator('.post-author')).toContainText('Gabriel Zavando');
    await expect(page.locator('.post-avatar')).toHaveAttribute('alt', 'Gabriel Zavando');
    await expect(page.locator('#copyLinkBtn')).toBeVisible();
  });

  test('renders the cover as an independent 16:9 figure with object-fit cover', async ({
    page,
  }) => {
    await openSeoArticle(page);

    const figure = page.locator('#postCover');
    await expect(figure).toBeVisible();
    await expect(page.locator('#postHeader #postCover')).toHaveCount(0);
    await expect(figure.getByRole('img')).toHaveAttribute('src', SEO_COVER_URL);
    const styles = await figure.getByRole('img').evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        aspectRatio: computed.aspectRatio.replace(/\s+/g, ''),
        objectFit: computed.objectFit,
      };
    });
    expect(styles.aspectRatio).toBe('16/9');
    expect(styles.objectFit).toBe('cover');
  });

  test('does not render the listing search form on the article page', async ({ page }) => {
    await openSeoArticle(page);

    await expect(page.locator('.global-search-form')).toHaveCount(0);
    await expect(page.getByRole('search')).toHaveCount(0);
  });
});

test.describe('Blog article detail - editorial typography and responsiveness', () => {
  test('uses a 32px title on mobile and 56px from the md breakpoint', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openSeoArticle(page);
    const title = page.locator('#postTitle');

    await expect(title).toHaveCSS('font-size', '32px');
    await expect(title).toHaveCSS('font-family', /Montserrat/);

    await page.setViewportSize({ width: 768, height: 900 });
    await expect(title).toHaveCSS('font-size', '56px');
  });

  test('applies the editorial body typography inside a max-w-3xl column', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSeoArticle(page);
    const body = page.locator('#postContent');

    await expect(body).toHaveCSS('font-family', /Open Sans/);
    expect(await body.evaluate((el) => getComputedStyle(el).maxWidth)).toBe('768px');

    const heading = body.locator('h2').first();
    await expect(heading).toHaveCSS('font-family', /Montserrat/);
    await expect(heading).toHaveCSS('font-size', '22px');
    await expect(heading).toHaveCSS('line-height', '28px');

    const lead = body.locator('p').first();
    await expect(lead).toHaveCSS('font-size', '18px');
    await expect(lead).toHaveCSS('line-height', '28px');

    const regular = body.locator('p').nth(1);
    await expect(regular).toHaveCSS('font-size', '15px');
    await expect(regular).toHaveCSS('line-height', '24px');
  });

  test('has no horizontal overflow at 320px and 375px', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      await openSeoArticle(page);

      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        )
        .toBe(true);
    }
  });
});

test.describe('Blog article detail - closing CTA, copy link and related articles', () => {
  test('renders the static editorial CTA with a 4:3 image and two actions', async ({ page }) => {
    await openSeoArticle(page);

    const cta = page.locator('#postCta');
    await expect(cta).toBeVisible();
    const image = cta.getByRole('img');
    await expect(image).toHaveAttribute('alt', /Gabriel Zavando/);
    const imageStyles = await image.evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        aspectRatio: computed.aspectRatio.replace(/\s+/g, ''),
        objectFit: computed.objectFit,
      };
    });
    expect(imageStyles.aspectRatio).toBe('4/3');
    expect(imageStyles.objectFit).toBe('cover');

    const schedule = cta.getByRole('link', { name: /Agendar/i });
    await expect(schedule).toHaveAttribute('href', '/contacto');
    const back = cta.getByRole('link', { name: /Volver al blog/i });
    await expect(back).toHaveAttribute('href', '/blog');
  });

  test('copies the current URL and announces success through a status message', async ({ page }) => {
    await openSeoArticle(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { __copiedText?: string }).__copiedText = text;
          },
        },
      });
    });

    await page.locator('#copyLinkBtn').click();

    await expect(page.locator('#copyStatus')).toContainText(/Enlace copiado/i);
    const copied = await page.evaluate(
      () => (window as unknown as { __copiedText?: string }).__copiedText,
    );
    expect(copied).toBe(page.url());
  });

  test('announces clipboard failure accessibly', async ({ page }) => {
    await openSeoArticle(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('permission denied');
          },
        },
      });
    });

    await page.locator('#copyLinkBtn').click();

    await expect(page.locator('#copyStatus')).toContainText(/No se pudo copiar/i);
  });

  test('renders up to three related articles excluding the current slug', async ({ page }) => {
    await openSeoArticle(page);

    const related = page.locator('#relatedArticles');
    await expect(related).toBeVisible();
    await expect(related.getByRole('heading', { level: 2 })).toHaveText('Sigue leyendo');
    const cards = related.locator('article');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
    await expect(cards.first().locator('h3 a')).toHaveAttribute(
      'href',
      '/blog/tendencias-de-desarrollo-web',
    );
    await expect(related).not.toContainText('Cómo optimizar tu sitio web para SEO');
  });

  test('omits related articles when the list request fails without blocking the article', async ({
    page,
  }) => {
    await page.route('**/api/v1/articles*', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ statusCode: 500, message: 'Error', error: 'Internal Server Error' }),
      });
    });

    await openSeoArticle(page);

    await expect(page.locator('#postCta')).toBeVisible();
    await expect(page.locator('#relatedArticles')).toBeHidden();
    await expect(page.locator('#postContent')).toContainText('Aprende a optimizar');
  });

  test('omits related articles when no other published article exists', async ({ page }) => {
    await page.route('**/api/v1/articles*', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname !== '/api/v1/articles') {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = (await response.json()) as { data: Array<{ slug: string }>; meta: unknown };
      body.data = body.data.filter((article) => article.slug === SEO_SLUG);
      await route.fulfill({ response, json: body });
    });

    await openSeoArticle(page);

    await expect(page.locator('#postCta')).toBeVisible();
    await expect(page.locator('#relatedArticles')).toBeHidden();
  });

  test('stacks CTA actions on narrow viewports without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    await openSeoArticle(page);

    const actions = page.locator('#postCtaActions');
    await expect(actions).toBeVisible();
    await expect(actions).toHaveCSS('flex-direction', 'column');
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      )
      .toBe(true);
  });
});
