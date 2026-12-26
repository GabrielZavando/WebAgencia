import { test, expect } from '@playwright/test';

const TARGET_LINKS = ['/', '/#metodo', '/#planes', '/blog', '/contacto'];
const TARGET_TEXTS = ['Inicio', 'Método', 'Planes', 'Blog', 'Contacto'];

async function expectTargetNavigation(page: import('@playwright/test').Page): Promise<void> {
  const links = page.locator('header nav .nav__item a.btn-nav');
  await expect(links).toHaveText(TARGET_TEXTS);
  expect(await links.evaluateAll((elements) => elements.map((el) => el.getAttribute('href')))).toEqual(
    TARGET_LINKS,
  );
  await expect(page.locator('header a[href="/#faq"]')).toHaveCount(0);
  await expect(page.locator('header a.btn-nav[href="/servicios"]')).toHaveCount(0);
  await expect(page.locator('header a.btn-nav[href="/metodologia"]')).toHaveCount(0);
  await expect(page.locator('header a.btn-nav[href="/diagnostico"]')).toHaveCount(0);
  const cta = page.locator('header').getByRole('link', { name: 'Sesión de diagnóstico', exact: true });
  await expect(cta).toHaveCount(1);
  await expect(cta).toHaveAttribute('href', '/contacto');
}

async function expectTargetFooter(page: import('@playwright/test').Page): Promise<void> {
  const links = page.locator('footer .footer__section--nav .footer__list a');
  await expect(links).toHaveText(TARGET_TEXTS);
  expect(await links.evaluateAll((elements) => elements.map((el) => el.getAttribute('href')))).toEqual(
    TARGET_LINKS,
  );
  await expect(page.locator('footer a[href="/#faq"]')).toHaveCount(0);
  await expect(page.locator('footer .footer__section--nav')).not.toContainText('FAQ');
}

test.describe('Target public site menu', () => {
  test('Home renders the target menu with Inicio active', async ({ page }) => {
    await page.goto('/');

    await expectTargetNavigation(page);
    await expectTargetFooter(page);
    await expect(page.locator('header a.btn-nav[href="/"]')).toHaveClass(/\bactive\b/);
  });

  test('Non-home pages render the target menu with their own active link', async ({ page }) => {
    await page.goto('/blog');
    await expectTargetNavigation(page);
    await expectTargetFooter(page);
    await expect(page.locator('header a.btn-nav[href="/blog"]')).toHaveClass(/\bactive\b/);

    await page.goto('/contacto');
    await expectTargetNavigation(page);
    await expectTargetFooter(page);
    await expect(page.locator('header a.btn-nav[href="/contacto"]')).toHaveClass(/\bactive\b/);
  });

  test('FAQ is absent from menus while /#faq remains reachable', async ({ page }) => {
    await page.goto('/');
    await expectTargetNavigation(page);
    await expectTargetFooter(page);

    await page.goto('/#faq');
    await expect(page.locator('#faq')).toBeAttached();
    await expect(page.locator('#faq')).toBeVisible();
    await expect(page.locator('header a[href="/#faq"]')).toHaveCount(0);
    await expect(page.locator('footer a[href="/#faq"]')).toHaveCount(0);
  });

  test('Header uses fixed dark surface with centered navigation and diagnostic CTA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const header = page.locator('header.header');
    await expect(header).toHaveCSS('position', 'fixed');
    await expect(header).toHaveCSS('background-color', 'rgb(35, 5, 61)');
    await expect(header).toHaveCSS('border-bottom-color', 'rgb(52, 25, 76)');
    await expect(header).toHaveCSS('border-bottom-width', '1px');

    const navCenter = await page.locator('header nav .nav__list').evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
    const viewportCenter = (page.viewportSize()?.width ?? 0) / 2;
    expect(Math.abs(navCenter - viewportCenter)).toBeLessThanOrEqual(2);

    const cta = header.getByRole('link', { name: 'Sesión de diagnóstico', exact: true });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveCSS('background-color', 'rgb(196, 0, 98)');

    await expect(page.locator('header #theme-toggle')).toHaveCount(0);
    await expect(page.locator('header .theme-switcher')).toHaveCount(0);
    await expect(page.locator('header [aria-label="Cambiar tema"]')).toHaveCount(0);
  });

  test('Mobile header exposes the five links and CTA without horizontal overflow', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        )
        .toBe(true);

      await page.locator('.nav-toggle').click();
      await expect(page.locator('header nav')).toHaveClass(/\bactive\b/);
      await expect(page.locator('header nav .nav__item a.btn-nav')).toHaveText(TARGET_TEXTS);
      await expect(
        page.locator('header').getByRole('link', { name: 'Sesión de diagnóstico', exact: true }),
      ).toHaveAttribute('href', '/contacto');
      await expect(page.locator('header #theme-toggle')).toHaveCount(0);
    }
  });
});
