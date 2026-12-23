import { test, expect } from '@playwright/test';

const TARGET_LINKS = ['/', '/#metodo', '/#planes', '/#faq', '/blog', '/contacto'];
const TARGET_TEXTS = ['Inicio', 'Método', 'Planes', 'FAQ', 'Blog', 'Contacto'];

async function expectTargetNavigation(page: import('@playwright/test').Page): Promise<void> {
  const links = page.locator('header nav .nav__item a.btn-nav');
  await expect(links).toHaveText(TARGET_TEXTS);
  expect(await links.evaluateAll((elements) => elements.map((el) => el.getAttribute('href')))).toEqual(
    TARGET_LINKS,
  );
  await expect(page.locator('header a.btn-nav[href="/servicios"]')).toHaveCount(0);
  await expect(page.locator('header a.btn-nav[href="/metodologia"]')).toHaveCount(0);
  await expect(page.locator('header a.btn-nav[href="/diagnostico"]')).toHaveCount(0);
}

test.describe('Target public site menu', () => {
  test('Home renders the target menu with Inicio active', async ({ page }) => {
    await page.goto('/');

    await expectTargetNavigation(page);
    await expect(page.locator('header a.btn-nav[href="/"]')).toHaveClass(/\bactive\b/);
  });

  test('Non-home pages render the target menu with their own active link', async ({ page }) => {
    await page.goto('/blog');
    await expectTargetNavigation(page);
    await expect(page.locator('header a.btn-nav[href="/blog"]')).toHaveClass(/\bactive\b/);

    await page.goto('/contacto');
    await expectTargetNavigation(page);
    await expect(page.locator('header a.btn-nav[href="/contacto"]')).toHaveClass(/\bactive\b/);
  });
});
