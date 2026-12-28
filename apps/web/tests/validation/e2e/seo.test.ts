import { test, expect, type Page } from '@playwright/test';

const DEFAULT_OG_IMAGE_URL = 'https://gabrielzavando.cl/og-default.jpg';

async function expectSocialMetadata(page: Page): Promise<void> {
  const ogTitle = page.locator('meta[property="og:title"]');
  const ogDesc = page.locator('meta[property="og:description"]');
  const ogImage = page.locator('meta[property="og:image"]');
  const ogImageWidth = page.locator('meta[property="og:image:width"]');
  const ogImageHeight = page.locator('meta[property="og:image:height"]');
  const ogImageType = page.locator('meta[property="og:image:type"]');
  const ogImageAlt = page.locator('meta[property="og:image:alt"]');
  const ogUrl = page.locator('meta[property="og:url"]');
  const canonical = page.locator('link[rel="canonical"]');
  const twitterCard = page.locator('meta[name="twitter:card"]');
  const twitterTitle = page.locator('meta[name="twitter:title"]');
  const twitterDescription = page.locator('meta[name="twitter:description"]');
  const twitterImage = page.locator('meta[name="twitter:image"]');

  await expect(ogTitle).toHaveAttribute('content', /.+/);
  await expect(ogDesc).toHaveAttribute('content', /.+/);
  await expect(ogImage).toHaveAttribute('content', DEFAULT_OG_IMAGE_URL);
  await expect(ogImageWidth).toHaveAttribute('content', '1200');
  await expect(ogImageHeight).toHaveAttribute('content', '630');
  await expect(ogImageType).toHaveAttribute('content', 'image/jpeg');
  await expect(ogImageAlt).toHaveAttribute('content', /.+/);
  await expect(ogUrl).toHaveAttribute('content', /.+/);
  await expect(canonical).toHaveAttribute('href', /.+/);

  const canonicalHref = await canonical.getAttribute('href');
  await expect(ogUrl).toHaveAttribute('content', canonicalHref ?? '');

  await expect(twitterCard).toHaveAttribute('content', 'summary_large_image');
  await expect(twitterTitle).toHaveAttribute('content', /.+/);
  await expect(twitterDescription).toHaveAttribute('content', /.+/);
  await expect(twitterImage).toHaveAttribute('content', DEFAULT_OG_IMAGE_URL);
}

test.describe('SEO Técnico - Auditoría', () => {

  test('10.2 Meta tags Open Graph y Twitter en home', async ({ page }) => {
    await page.goto('/');

    await expectSocialMetadata(page);
  });

  test('10.2 Meta tags Open Graph y Twitter en blog', async ({ page }) => {
    await page.goto('/blog');

    await expectSocialMetadata(page);
  });

  test('10.2 Default social image en páginas sin imagen explícita', async ({ page }) => {
    await page.goto('/contacto');

    await expectSocialMetadata(page);
  });

  test('10.3 Meta description en home y blog', async ({ page }) => {
    await page.goto('/');
    const metaDesc = page.locator('meta[name="description"]');
    await expect(metaDesc).toHaveAttribute('content', /.+/);

    await page.goto('/blog');
    const metaDescBlog = page.locator('meta[name="description"]');
    await expect(metaDescBlog).toHaveAttribute('content', /.+/);
  });

  test('10.4 Un solo h1 en home', async ({ page }) => {
    await page.goto('/');
    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);
  });

  test('10.4 Un solo h1 en blog', async ({ page }) => {
    await page.goto('/blog');
    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);
  });

  test('10.4 Un solo h1 en artículo del blog', async ({ page }) => {
    await page.goto('/blog/como-optimizar-tu-sitio-web-para-seo');
    await expect(page.locator('#postContent')).toContainText('Aprende a optimizar', {
      timeout: 10000,
    });

    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);
    await expect(page.locator('h1')).toHaveText('Cómo optimizar tu sitio web para SEO');
  });

  test('10.5 Imágenes con lazy loading', async ({ page }) => {
    await page.goto('/');

    const imgs = page.locator('img');
    const count = await imgs.count();

    if (count > 0) {
      for (let i = 0; i < count; i++) {
        const img = imgs.nth(i);
        const loading = await img.getAttribute('loading');
        const isAboveFold = await img.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.top < window.innerHeight;
        });

        if (!isAboveFold && loading !== null) {
          expect(loading).toBe('lazy');
        }
      }
    }
  });

  test('10.7 Etiquetas canonical y lang en HTML', async ({ page }) => {
    await page.goto('/');

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', /.+/);

    const html = page.locator('html');
    const lang = await html.getAttribute('lang');
    expect(lang).toBeTruthy();
  });
});
