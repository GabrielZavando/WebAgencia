import { test, expect } from '@playwright/test';

const SEO_COVER_URL = 'https://storage.googleapis.com/bucket/media/media-1-portada.jpg';

function blogBanner(page: import('@playwright/test').Page) {
  return page.locator('section', { has: page.locator('h1.blog-page-title') }).first();
}

test.describe('Blog index banner redesign', () => {
  test('renders compact flat banner with heading, accent, no subtitle, and one content h1', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/blog');

    const banner = blogBanner(page);
    const title = page.locator('h1.blog-page-title');

    await expect(title).toHaveText('Bitácora para negocios que nunca cierran.');
    const accent = title.locator('span', { hasText: 'nunca cierran.' });
    await expect(accent).toHaveCount(1);
    await expect(accent).toHaveText('nunca cierran.');
    await expect(accent).toHaveCSS('color', 'rgb(255, 1, 129)');

    await expect(page.locator('.blog-page-subtitle')).toHaveCount(0);
    await expect(banner).not.toContainText('Noticias, consejos y estrategias digitales.');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(title).toHaveCSS('opacity', '1');

    await expect(banner).toHaveCSS('background-color', 'rgb(36, 5, 61)');
    await expect(banner.locator('img')).toHaveCount(0);
    await expect(page.locator('section.banner--half')).toHaveCount(0);
    const box = await banner.boundingBox();
    expect(box).not.toBeNull();
    if (!box) throw new Error('Blog banner has no bounding box');
    expect(box.height).toBeGreaterThan(100);
    expect(box.height).toBeLessThan(400);
  });

  test('renders the pill search with the magnifier inside the Buscar button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/blog');

    const banner = blogBanner(page);
    const form = banner.locator('form.global-search-form');
    await expect(form).toHaveCount(1);
    await expect(banner.getByRole('search')).toHaveCount(1);
    await expect(form).toHaveCSS('background-color', 'rgb(45, 10, 74)');
    const borderRadius = await form.evaluate((element) => getComputedStyle(element).borderRadius);
    expect(borderRadius).not.toBe('0px');

    const input = form.locator('input.global-search-input');
    await expect(input).toHaveCount(1);
    await expect(input).toHaveAttribute('placeholder', 'Busca por tema, rubro o palabra clave…');
    await expect(input).toHaveAccessibleName(/buscar/i);
    await expect(input.locator('.material-symbols-outlined')).toHaveCount(0);

    const button = form.locator('button[type="submit"]');
    await expect(button).toHaveText(/Buscar/);
    await expect(button).toHaveCSS('background-color', 'rgb(196, 0, 98)');
    await expect(button.locator('.material-symbols-outlined')).toHaveCount(1);
    await expect(button.locator('.material-symbols-outlined')).toHaveText('search');
    await expect(button.locator('.material-symbols-outlined')).toHaveAttribute('aria-hidden', 'true');
    await expect(form.locator('.material-symbols-outlined')).toHaveCount(1);
  });

  test('preserves search filtering, q URL sync, category filtering, and no-results state', async ({ page }) => {
    await page.goto('/blog');
    const cards = page.locator('.post-card');
    await expect(cards).toHaveCount(1, { timeout: 10000 });

    const input = blogBanner(page).locator('input.global-search-input');
    await input.fill('Tendencias');
    await expect(page.locator('.post-card:visible')).toHaveCount(1);
    await expect(page.locator('.post-card:visible')).toContainText('Tendencias de desarrollo web');
    await expect(page.locator('#latest-article')).toBeHidden();
    expect(new URL(page.url()).searchParams.get('q')).toBe('Tendencias');

    // Query matching only the featured article: the featured section is
    // hidden under active search filters and the grid has no matches.
    await input.fill('SEO');
    await expect(page.locator('.post-card:visible')).toHaveCount(0);
    await expect(page.locator('#noResultsMsg')).toBeVisible();
    await expect(page.locator('#latest-article')).toBeHidden();
    expect(new URL(page.url()).searchParams.get('q')).toBe('SEO');

    await input.fill('zzzz');
    await expect(page.locator('.post-card:visible')).toHaveCount(0);
    await expect(page.locator('#noResultsMsg')).toBeVisible();
    expect(new URL(page.url()).searchParams.get('q')).toBe('zzzz');

    // Category filter: the only Marketing article is the featured one, so
    // with the featured section hidden the grid shows the no-results state.
    await page.goto('/blog?category=Marketing');
    await expect(cards).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('.post-card:visible')).toHaveCount(0);
    await expect(page.locator('#latest-article')).toBeHidden();
    await expect(page.locator('#noResultsMsg')).toBeVisible();

    // Category matching the remaining grid post keeps that card visible.
    await page.goto('/blog?category=Tecnolog%C3%ADa');
    await expect(cards).toHaveCount(1, { timeout: 10000 });
    await expect(cards.first()).toBeVisible();
    await expect(cards.first()).toContainText('Tendencias de desarrollo web');
    await expect(page.locator('#latest-article')).toBeHidden();
  });

  test('preserves the article-detail cover source in the redesigned figure', async ({ page }) => {
    await page.goto('/blog/como-optimizar-tu-sitio-web-para-seo');

    await expect(page.locator('#postCover')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#postCover img')).toHaveAttribute('src', SEO_COVER_URL);
  });

  test('pill search is usable without horizontal overflow at 320px and 375px', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/blog');

      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        )
        .toBe(true);

      const form = blogBanner(page).locator('form.global-search-form');
      const input = form.locator('input.global-search-input');
      await input.focus();
      await expect(input).toBeFocused();
      const box = await form.boundingBox();
      expect(box).not.toBeNull();
      if (!box) throw new Error('Search pill has no bounding box');
      expect(box.width).toBeLessThanOrEqual(width);
    }
  });
});
