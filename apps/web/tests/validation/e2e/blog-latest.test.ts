import { test, expect, type Locator, type Page } from '@playwright/test';

declare global {
  interface Window {
    __latestSoftNavSentinel?: string;
  }
}

const SEO_TITLE = 'Cómo optimizar tu sitio web para SEO';
const SEO_SLUG = 'como-optimizar-tu-sitio-web-para-seo';
const SEO_COVER_URL = 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg';
const WEB_TITLE = 'Tendencias de desarrollo web';

function latestSection(page: Page): Locator {
  return page.locator('#latest-article');
}

function latestCard(page: Page): Locator {
  return page.locator('#latestArticleCard');
}

function listRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/articles?limit=100')) {
      urls.push(request.url());
    }
  });
  return urls;
}

/** Marks the current document to prove a navigation stayed client-side. */
async function markDocumentContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__latestSoftNavSentinel = 'alive';
  });
}

async function expectSameDocumentContext(page: Page): Promise<void> {
  expect(await page.evaluate(() => window.__latestSoftNavSentinel)).toBe('alive');
}

/**
 * Computes effective contrast between an element's text color (compositing
 * alpha) and its effective background (walking ancestors and compositing).
 */
async function contrastRatio(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    interface Rgba {
      r: number;
      g: number;
      b: number;
      a: number;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    const parse = (value: string): Rgba | null => {
      if (!value || value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (match) {
        const parts = match[1].split(',').map((part) => Number.parseFloat(part.trim()));
        const [r, g, b, a = 1] = parts;
        if (r === undefined || g === undefined || b === undefined) return null;
        return { r, g, b, a };
      }
      // Computed colors may use oklch/color-mix; canvas resolves any CSS color
      // to sRGB values the test can compare.
      if (!context) return null;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000000';
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
      if (r === undefined || g === undefined || b === undefined || alpha === undefined) return null;
      return { r, g, b, a: alpha / 255 };
    };

    const composite = (foreground: Rgba, background: Rgba): Rgba => ({
      r: foreground.r * foreground.a + background.r * (1 - foreground.a),
      g: foreground.g * foreground.a + background.g * (1 - foreground.a),
      b: foreground.b * foreground.a + background.b * (1 - foreground.a),
      a: 1,
    });

    const luminance = (color: Rgba): number => {
      const channel = (value: number): number => {
        const normalized = value / 255;
        return normalized <= 0.03928
          ? normalized / 12.92
          : Math.pow((normalized + 0.055) / 1.055, 2.4);
      };
      return (
        0.2126 * channel(color.r) +
        0.7152 * channel(color.g) +
        0.0722 * channel(color.b)
      );
    };

    const computed = getComputedStyle(element);
    const foreground = parse(computed.color);
    if (!foreground) throw new Error('Unparseable foreground color');

    const layers: Rgba[] = [];
    let current: HTMLElement | null = element as HTMLElement;
    while (current) {
      const background = parse(getComputedStyle(current).backgroundColor);
      if (background && background.a > 0) layers.push(background);
      current = current.parentElement;
    }

    let background: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    for (const layer of layers.reverse()) {
      background = composite(layer, background);
    }

    const effectiveForeground = composite(foreground, background);
    const lighter = Math.max(luminance(effectiveForeground), luminance(background));
    const darker = Math.min(luminance(effectiveForeground), luminance(background));
    return (lighter + 0.05) / (darker + 0.05);
  });
}

test.describe('Blog - Featured latest published article', () => {
  test('renders the latest published article below the banner and excludes it from the grid', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    const card = latestCard(page);
    await expect(card).toBeVisible({ timeout: 10000 });

    // Card metadata, cover, date, excerpt, and CTA.
    await expect(card.locator('h2')).toHaveText(SEO_TITLE);
    await expect(card).toContainText('Marketing');
    await expect(card.locator('time')).toHaveText('10 dic 2026');
    await expect(card.locator('time')).toHaveAttribute('datetime', '2026-12-10T10:00:00.000Z');
    await expect(card.locator('p')).toContainText('Aprende a optimizar');
    await expect(card.locator('img')).toHaveAttribute('src', SEO_COVER_URL);
    await expect(card.locator('h2 a')).toHaveAttribute('href', `/blog/${SEO_SLUG}`);
    await expect(card.getByRole('link', { name: /Leer artículo/ })).toHaveAttribute(
      'href',
      `/blog/${SEO_SLUG}`,
    );

    // Featured section sits after the banner.
    const bannerBox = await page.locator('#blog-banner').boundingBox();
    const sectionBox = await latestSection(page).boundingBox();
    expect(bannerBox).not.toBeNull();
    expect(sectionBox).not.toBeNull();
    if (!bannerBox || !sectionBox) throw new Error('Missing banner or featured section box');
    expect(sectionBox.y).toBeGreaterThanOrEqual(bannerBox.y + bannerBox.height - 1);

    // Latest article is excluded from the main grid.
    const grid = page.locator('#postsGrid');
    await expect(grid.locator('.post-card')).toHaveCount(1, { timeout: 10000 });
    await expect(grid).toContainText(WEB_TITLE);
    await expect(grid).not.toContainText(SEO_TITLE);

    // Heading structure: single content h1 and featured title is h2.
    await expect(page.locator('h1:not(.header__logo)')).toHaveCount(1);
    await expect(latestSection(page).locator('h2')).toHaveCount(1);
  });

  test('selects the newest publication date even when the API order differs', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/articles',
      async (route) => {
        const response = await route.fetch();
        const payload = (await response.json()) as { data: unknown[] };
        payload.data.reverse();
        await route.fulfill({ response, json: payload });
      },
    );

    await page.goto('/blog');

    await expect(latestCard(page).locator('h2')).toHaveText(SEO_TITLE, {
      timeout: 10000,
    });
    await expect(page.locator('#postsGrid')).toContainText(WEB_TITLE);
    await expect(page.locator('#postsGrid')).not.toContainText(SEO_TITLE);
  });

  test('omits the badge and uses the default banner cover when metadata is missing', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/articles',
      async (route) => {
        const response = await route.fetch();
        const payload = (await response.json()) as {
          data: Array<Record<string, unknown>>;
        };
        const seo = payload.data.find((article) => article.slug === SEO_SLUG);
        if (seo) {
          seo.category_id = 'unknown-category';
          seo.cover_url = null;
        }
        await route.fulfill({ response, json: payload });
      },
    );

    await page.goto('/blog');

    const card = latestCard(page);
    await expect(card).toBeVisible({ timeout: 10000 });
    await expect(card.locator('[data-latest-category]')).toHaveCount(0);
    await expect(card).not.toContainText('Marketing');
    await expect(card.locator('img')).toHaveAttribute('src', /banner-blog\.[^/]+\.jpg$/);
  });

  test('hides the featured section while search or category filters are active and restores it when cleared', async ({ page }) => {
    await page.goto('/blog');
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });

    const searchInput = page.locator('#blog-banner input.global-search-input');
    await searchInput.fill('Tecnologías');
    await expect(latestSection(page)).toBeHidden();

    await searchInput.fill('');
    await expect(latestSection(page)).toBeVisible();
    await expect(latestCard(page)).toBeVisible();

    // Category filter hides the section; the latest-only Marketing category
    // therefore leaves no visible grid card and shows the no-results state.
    await page.goto('/blog?category=Marketing');
    await expect(latestSection(page)).toBeHidden({ timeout: 10000 });
    await expect(page.locator('#noResultsMsg')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.post-card:visible')).toHaveCount(0);

    // A category matching the remaining grid post keeps the grid filtered
    // while the featured section stays hidden.
    await page.goto('/blog?category=Tecnolog%C3%ADa');
    await expect(latestSection(page)).toBeHidden({ timeout: 10000 });
    await expect(page.locator('.post-card:visible')).toHaveCount(1);
    await expect(page.locator('.post-card:visible')).toContainText(WEB_TITLE);
  });

  test('shows a skeleton while loading and replaces it with the featured article', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/articles',
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const response = await route.fetch();
        await route.fulfill({ response });
      },
    );

    await page.goto('/blog', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#latestArticleSkeleton')).toBeVisible();
    await expect(latestSection(page)).toBeVisible();
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#latestArticleSkeleton')).toBeHidden();
  });

  test('empty article list hides the featured section and shows the existing empty state', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/articles',
      (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 100 } }),
        }),
    );

    await page.goto('/blog');

    await expect(page.locator('.blog-empty-message')).toContainText(
      'No hay artículos publicados aún',
      { timeout: 10000 },
    );
    await expect(latestSection(page)).toBeHidden();
    await expect(page.locator('.post-card')).toHaveCount(0);
  });

  test('request error hides the featured section and a successful retry restores it', async ({ page }) => {
    const isArticlesList = (url: URL): boolean => url.pathname === '/api/v1/articles';
    await page.route(isArticlesList, (route) =>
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

    await expect(page.locator('.blog-error-message')).toBeVisible({ timeout: 10000 });
    await expect(latestSection(page)).toBeHidden();

    await page.unroute(isArticlesList);
    await page.locator('#retryBtn').click();

    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    await expect(latestSection(page)).toBeVisible();
    await expect(page.locator('#postsGrid .post-card')).toHaveCount(1);
  });

  test('session cache renders the featured section without an extra articles request', async ({ page }) => {
    const requests = listRequests(page);

    await page.goto('/blog');
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    expect(requests).toHaveLength(1);

    await page.reload();
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    await expect(latestSection(page)).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  test('soft navigation renders exactly one featured section without duplicates', async ({ page }) => {
    await page.goto('/');
    await markDocumentContext(page);

    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSameDocumentContext(page);

    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    await expect(latestCard(page)).toHaveCount(1);
    await expect(page.locator('#postsGrid .post-card')).toHaveCount(1);

    await page.locator('#postsGrid .post-card__title a').first().click();
    await expect(page.locator('#postContent')).toContainText(/tendencias/i, {
      timeout: 10000,
    });
    await expectSameDocumentContext(page);

    await page.locator('.back-link').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expectSameDocumentContext(page);

    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });
    await expect(latestCard(page)).toHaveCount(1);
    await expect(latestSection(page)).toHaveCount(1);
    await expect(page.locator('#postsGrid .post-card')).toHaveCount(1);
  });

  test('desktop uses a side-by-side card and 320px/375px stack without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });

    const desktopBoxes = await latestCard(page).evaluate((card) => {
      const image = card.querySelector('img');
      const content = card.querySelector('h2')?.parentElement;
      if (!image || !content) throw new Error('Missing featured image or content');
      const imageBox = image.getBoundingClientRect();
      const contentBox = content.getBoundingClientRect();
      return {
        image: { x: imageBox.x, y: imageBox.y, width: imageBox.width, height: imageBox.height },
        content: { x: contentBox.x, y: contentBox.y, width: contentBox.width, height: contentBox.height },
      };
    });
    expect(desktopBoxes.content.x).toBeGreaterThan(desktopBoxes.image.x);
    expect(Math.abs(desktopBoxes.content.y - desktopBoxes.image.y)).toBeLessThan(12);

    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/blog');
      await expect(latestCard(page)).toBeVisible({ timeout: 10000 });

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(noOverflow).toBe(true);

      const stacked = await latestCard(page).evaluate((card) => {
        const image = card.querySelector('img');
        const content = card.querySelector('h2')?.parentElement;
        if (!image || !content) throw new Error('Missing featured image or content');
        const imageBox = image.getBoundingClientRect();
        const contentBox = content.getBoundingClientRect();
        return {
          imageBottom: imageBox.bottom,
          contentTop: contentBox.top,
          contentWidth: contentBox.width,
          cardRight: card.getBoundingClientRect().right,
        };
      });
      expect(stacked.contentTop).toBeGreaterThanOrEqual(stacked.imageBottom - 1);
      expect(stacked.contentWidth).toBeLessThanOrEqual(width);
      expect(stacked.cardRight).toBeLessThanOrEqual(width);
    }
  });

  test('featured links are keyboard focusable with visible focus and WCAG AA contrast', async ({ page }) => {
    await page.goto('/blog');
    await expect(latestCard(page)).toBeVisible({ timeout: 10000 });

    const titleLink = latestCard(page).locator('h2 a');
    const cta = latestCard(page).getByRole('link', { name: /Leer artículo/ });

    await titleLink.focus();
    await expect(titleLink).toBeFocused();
    const titleOutline = await titleLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: style.outlineWidth };
    });
    expect(titleOutline.style).not.toBe('none');
    expect(Number.parseFloat(titleOutline.width)).toBeGreaterThan(0);

    await cta.focus();
    await expect(cta).toBeFocused();
    const ctaOutline = await cta.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: style.outlineWidth };
    });
    expect(ctaOutline.style).not.toBe('none');
    expect(Number.parseFloat(ctaOutline.width)).toBeGreaterThan(0);

    expect(await contrastRatio(latestCard(page).locator('h2 a'))).toBeGreaterThanOrEqual(4.5);
    expect(await contrastRatio(latestCard(page).locator('p'))).toBeGreaterThanOrEqual(4.5);
    expect(await contrastRatio(latestCard(page).locator('time'))).toBeGreaterThanOrEqual(4.5);
    expect(await contrastRatio(latestCard(page).locator('[data-latest-category]'))).toBeGreaterThanOrEqual(4.5);
    expect(await contrastRatio(cta)).toBeGreaterThanOrEqual(4.5);
  });
});
