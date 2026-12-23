import { test, expect } from '@playwright/test';

test.describe('Smoke Tests @smoke', () => {
  test('debe cargar la página de inicio', async ({ page }) => {
    await page.goto('/');
    // Ajustado al título real del sitio
    await expect(page).toHaveTitle(/Desarrollador Freelance/);
  });

  test('debe cargar la página de contacto', async ({ page }) => {
    await page.goto('/contacto');
    const heading = page.locator('h2.title-section');
    await expect(heading).toBeVisible();
    await expect(heading).toContainText('Contacto');
  });
});
