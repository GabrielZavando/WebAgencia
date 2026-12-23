import { test, expect } from '@playwright/test';

test.describe('Public contact page', () => {
  test('serves the contact form on /contacto', async ({ page }) => {
    const response = await page.goto('/contacto');

    expect(response?.status()).toBe(200);
    await expect(page.locator('#contactForm')).toBeVisible();
    await expect(page.locator('#name')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#message')).toBeVisible();
    await expect(page.locator('#contactForm button[type="submit"]')).toBeVisible();
  });

  test('Home no longer embeds the contact form or the #contacto section', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#contactForm')).toHaveCount(0);
    await expect(page.locator('#contacto')).toHaveCount(0);
    await expect(page.locator('section.contact')).toHaveCount(0);
  });
});
