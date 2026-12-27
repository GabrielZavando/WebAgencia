import { test, expect, type Locator, type Page } from '@playwright/test';

const DARK_BG = 'rgb(29, 0, 51)';
const CARD_BG = 'rgb(45, 10, 74)';
const CARD_BORDER = 'rgb(53, 20, 81)';
const CTA_BG = 'rgb(196, 0, 98)';
const BANNER_BG = 'rgb(36, 5, 61)';
const AQUA = 'rgb(1, 255, 225)';

function grid(page: Page): Locator {
  return page.locator('#postsGrid');
}

function cards(page: Page): Locator {
  return page.locator('#postsGrid .post-card');
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
}

/** Effective contrast ratio of an element's text against its composited background. */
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
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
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

async function expectAA(locator: Locator): Promise<void> {
  await expect(locator).toBeVisible();
  expect(await contrastRatio(locator)).toBeGreaterThanOrEqual(4.5);
}

test.describe('Blog listing redesign', () => {
  test('shows the gallery header and a counter that excludes the featured latest article', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    await expect(cards(page)).toHaveCount(1, { timeout: 10000 });

    const heading = page.getByRole('heading', { name: 'Artículos recientes', level: 2 });
    await expect(heading).toBeVisible();
    await expect(page.locator('#blogCount')).toHaveText('1 artículo');
    await expect(page.locator('#postsGrid')).not.toContainText('Artículos recientes');
    await expect(page.locator('#postsGrid .post-card')).not.toContainText('Cómo optimizar tu sitio web para SEO');
  });

  test('counts plural grid posts after excluding the featured article', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/v1/articles',
      async (route) => {
        const response = await route.fetch();
        const payload = (await response.json()) as { data: Array<Record<string, unknown>> };
        const seed = payload.data.find((article) => article.slug === 'tendencias-de-desarrollo-web');
        if (!seed) throw new Error('Missing fixture grid article');
        payload.data.push({
          ...seed,
          id: 'art-extra',
          slug: 'segundo-articulo-de-prueba',
          title: 'Segundo artículo de prueba',
        });
        await route.fulfill({ response, json: payload });
      },
    );

    await page.goto('/blog');
    await expect(cards(page)).toHaveCount(2, { timeout: 10000 });
    await expect(page.locator('#blogCount')).toHaveText('2 artículos');
  });

  test('renders a fixed-dark listing surface in both themes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');
    await expect(cards(page)).toHaveCount(1, { timeout: 10000 });

    for (const theme of ['light', 'dark'] as const) {
      await page.evaluate((nextTheme) => {
        document.documentElement.setAttribute('data-theme', nextTheme);
      }, theme);

      const surface = page.locator('#blog-listing');
      await expect(surface).toHaveCSS('background-color', DARK_BG);
      await expect(surface).toHaveCSS('color', 'rgb(254, 255, 254)');
      await expect(page.locator('#blogCtaCard')).toHaveCSS('background-color', BANNER_BG);
    }
  });

  test('styles the card surface, border, radius, and full-width pill CTA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    const card = cards(page).first();
    await expect(card).toBeVisible({ timeout: 10000 });
    await expect(card).toHaveCSS('background-color', CARD_BG);
    await expect(card).toHaveCSS('border-top-color', CARD_BORDER);
    await expect(card).toHaveCSS('border-top-left-radius', '16px');

    const cta = card.locator('.post-card__cta');
    await expect(cta).toContainText('Leer artículo');
    await expect(cta).toHaveCSS('background-color', CTA_BG);
    await expect(cta).toHaveCSS('border-top-left-radius', '9999px');
    const ctaBox = await cta.boundingBox();
    expect(ctaBox).not.toBeNull();
    if (!ctaBox) throw new Error('CTA has no bounding box');

    const innerWidth = await card.locator('.post-card__content').evaluate((content) => {
      const style = getComputedStyle(content);
      const rect = content.getBoundingClientRect();
      return (
        rect.width -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight) -
        Number.parseFloat(style.borderLeftWidth) -
        Number.parseFloat(style.borderRightWidth)
      );
    });
    expect(Math.abs(ctaBox.width - innerWidth)).toBeLessThanOrEqual(1.5);

    await expect(card.locator('.post-card__title')).toHaveJSProperty('tagName', 'H3');
    await expect(card.locator('.post-card__meta')).toContainText('Gabriel Zavando');
    await expect(card.locator('.post-card__meta')).toContainText('1 dic 2026');
    await expect(card.locator('time')).toHaveAttribute('datetime', '2026-12-01T10:00:00.000Z');
  });

  test('uses 1/2/3 grid columns at 375/768/1280 and never overflows at 320/375', async ({ page }) => {
    for (const { width, columns } of [
      { width: 375, columns: 1 },
      { width: 768, columns: 2 },
      { width: 1280, columns: 3 },
    ]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/blog');
      await expect(cards(page)).toHaveCount(1, { timeout: 10000 });
      await expect(grid(page)).toHaveCSS('display', 'grid');
      const trackCount = await grid(page).evaluate(
        (element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
      );
      expect(trackCount).toBe(columns);
    }

    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/blog');
      await expect(cards(page)).toHaveCount(1, { timeout: 10000 });
      await expectNoHorizontalOverflow(page);
      const cardBox = await cards(page).first().boundingBox();
      expect(cardBox).not.toBeNull();
      if (!cardBox) throw new Error('Card has no layout');
      expect(cardBox.width).toBeLessThanOrEqual(width);
    }
  });

  test('meets WCAG AA contrast across card and CTA text', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');

    const card = cards(page).first();
    await expect(card).toBeVisible({ timeout: 10000 });
    await expectAA(card.locator('.post-card__title a'));
    await expectAA(card.locator('.post-card__excerpt'));
    await expectAA(card.locator('.post-card__meta'));
    await expectAA(card.locator('.post-card__category'));
    await expectAA(card.locator('.post-card__cta'));

    const ctaSection = page.locator('#blog-cta');
    await expectAA(ctaSection.locator('[data-blog-cta-eyebrow]'));
    await expectAA(ctaSection.locator('h2'));
    await expectAA(ctaSection.getByRole('link', { name: 'Agendar Sesión de Diagnóstico' }));
  });

  test('renders the closing CTA below the grid with portrait, copy, and /contacto link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/blog');
    await expect(cards(page)).toHaveCount(1, { timeout: 10000 });

    const ctaSection = page.locator('#blog-cta');
    await expect(ctaSection).toBeVisible();

    const gridBox = await grid(page).boundingBox();
    const ctaBox = await ctaSection.boundingBox();
    expect(gridBox).not.toBeNull();
    expect(ctaBox).not.toBeNull();
    if (!gridBox || !ctaBox) throw new Error('Missing grid or CTA box');
    expect(ctaBox.y).toBeGreaterThanOrEqual(gridBox.y + gridBox.height - 1);

    const ctaCard = page.locator('#blogCtaCard');
    await expect(ctaCard).toHaveCSS('background-color', BANNER_BG);
    await expect(ctaCard).toHaveCSS('border-top-color', CARD_BORDER);
    await expect(ctaCard).toHaveCSS('border-top-left-radius', '16px');

    await expect(ctaSection.locator('[data-blog-cta-eyebrow]')).toHaveText('VALPARAÍSO · CHILE');
    await expect(ctaSection.locator('[data-blog-cta-eyebrow]')).toHaveCSS('color', AQUA);
    await expect(
      ctaSection.getByRole('heading', { name: '¿Conversamos sobre tu WhatsApp en 20 minutos?', level: 2 }),
    ).toBeVisible();

    const link = ctaSection.getByRole('link', { name: 'Agendar Sesión de Diagnóstico' });
    await expect(link).toHaveAttribute('href', '/contacto');
    await expect(link).toHaveCSS('background-color', CTA_BG);
    await expect(link).toHaveCSS('border-top-left-radius', '9999px');

    const portrait = ctaSection.locator('img');
    await expect(portrait).toHaveCount(1);
    expect(Number(await portrait.getAttribute('width'))).toBeGreaterThan(0);
    expect(Number(await portrait.getAttribute('height'))).toBeGreaterThan(0);
    const portraitBox = await portrait.boundingBox();
    expect(portraitBox).not.toBeNull();
    if (!portraitBox) throw new Error('Portrait has no layout');
    expect(Math.abs(portraitBox.width - portraitBox.height)).toBeLessThanOrEqual(1);
    await expect(portrait).toHaveCSS('border-top-left-radius', '9999px');
    const shadow = await portrait.evaluate((element) => getComputedStyle(element).boxShadow);
    expect(shadow).toContain('rgb(1, 255, 225)');
  });

  test('keeps a single content h1 and stacks the CTA without overflow on mobile', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/blog');
      await expect(cards(page)).toHaveCount(1, { timeout: 10000 });

      await expect(page.locator('h1:not(.header__logo)')).toHaveCount(1);
      await expect(page.locator('h2')).toHaveCount(3);
      await expectNoHorizontalOverflow(page);

      const portraitBox = await page.locator('#blog-cta img').boundingBox();
      const titleBox = await page.locator('#blog-cta h2').boundingBox();
      expect(portraitBox).not.toBeNull();
      expect(titleBox).not.toBeNull();
      if (!portraitBox || !titleBox) throw new Error('Missing CTA layout');
      expect(titleBox.y).toBeGreaterThanOrEqual(portraitBox.y + portraitBox.height - 1);
    }
  });
});
