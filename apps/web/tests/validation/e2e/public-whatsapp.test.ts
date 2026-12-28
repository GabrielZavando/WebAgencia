import { expect, test, type Page } from '@playwright/test';
import { companyConfig } from '../../../src/config/company.config';

const WHATSAPP_NAME = 'Escribir por WhatsApp a la Recepcionista IA';
const WHATSAPP_HREF = `https://wa.me/${companyConfig.phone.replace(/\D/g, '')}`;

const PUBLIC_ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/blog', label: 'Blog listing' },
  { path: '/blog/como-optimizar-tu-sitio-web-para-seo', label: 'Blog article' },
  { path: '/contacto', label: 'Contacto' },
  { path: '/politica-de-privacidad', label: 'Privacy policy' },
];

function floatingWhatsApp(page: Page) {
  return page.getByRole('link', { name: WHATSAPP_NAME });
}

for (const route of PUBLIC_ROUTES) {
  test(`renders exactly one floating WhatsApp action on ${route.label}`, async ({ page }) => {
    await page.goto(route.path);

    const action = floatingWhatsApp(page);
    await expect(action).toHaveCount(1);
    await expect(action).toBeVisible();
    await expect(action).toHaveAttribute('href', WHATSAPP_HREF);
  });
}

test('floating WhatsApp remains visible, focusable, and within narrow viewports', async ({
  page,
}) => {
  for (const width of [320, 375]) {
    for (const route of PUBLIC_ROUTES) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(route.path);

      const action = floatingWhatsApp(page);
      await expect(action).toHaveCount(1);
      await expect(action).toBeVisible();

      const bounds = await action.boundingBox();
      if (!bounds) throw new Error(`No visible WhatsApp bounds on ${route.path}`);
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(812);

      await action.focus();
      await expect(action).toBeFocused();
      const focusIndicator = await action.evaluate((element) => {
        const style = getComputedStyle(element);
        return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
      });
      expect(focusIndicator.outlineStyle).not.toBe('none');
      expect(parseFloat(focusIndicator.outlineWidth)).toBeGreaterThan(0);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  }
});
