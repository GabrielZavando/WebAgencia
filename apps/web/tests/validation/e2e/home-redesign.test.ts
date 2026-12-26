import { expect, test, type Locator, type Page } from '@playwright/test';
import { companyConfig } from '../../../src/config/company.config';

const whatsappHref = `https://wa.me/${companyConfig.phone.replace(/\D/g, '')}`;

async function visibleChatMessageIds(page: Page): Promise<string[]> {
  return page.locator('[data-chat-message]').evaluateAll((elements) =>
    elements
      .filter((element) => !element.hasAttribute('hidden'))
      .map((element) => element.getAttribute('data-chat-message') ?? ''),
  );
}

async function computedBorderRadii(locator: Locator): Promise<string[][]> {
  return locator.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      return [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ];
    }),
  );
}

function equalCorners(value: string): string[] {
  return [value, value, value, value];
}

declare global {
  interface Window {
    __homeHeaderSentinel?: string;
  }
}

test.describe('Home hero and problem/report sections', () => {
  test('renders the WhatsApp AI receptionist hero and morning report', async ({ page }) => {
    await page.goto('/');

    const hero = page.locator('#inicio');
    const report = page.locator('#reporte');

    await expect(hero.getByRole('heading', { level: 1 })).toHaveText(
      'Tu negocio nunca cierra.',
    );
    await expect(page.locator('#chat-demo')).toBeVisible();
    await expect(report.getByRole('heading', { level: 2 })).toHaveText(
      'Mientras descansas, tus clientes igual escriben.',
    );
    await expect(report).toContainText('El Reporte de la Mañana');
  });

  test('keeps the hero and report readable without horizontal overflow at 320px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');

    await expect(page.locator('#inicio')).toBeVisible();
    await expect(page.locator('#reporte')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      )
      .toBe(true);
  });
});

test.describe('Home method, sovereignty, guarantees, and FAQ', () => {
  test('places method, plans, sovereignty, and FAQ in the reference order', async ({ page }) => {
    await page.goto('/');

    const sectionIds = await page
      .locator('#inicio, #reporte, #metodo, #planes, #soberania, #faq')
      .evaluateAll((sections) => sections.map((section) => section.id));

    expect(sectionIds).toEqual([
      'inicio',
      'reporte',
      'metodo',
      'planes',
      'soberania',
      'faq',
    ]);
  });

  test('renders four method steps and the sovereignty comparison with three guarantees', async ({
    page,
  }) => {
    await page.goto('/');

    const method = page.locator('#metodo');
    const sovereignty = page.locator('#soberania');

    await expect(method.getByRole('heading', { level: 2 })).toHaveText(
      'De tu forma real de atender a una recepcionista propia en marcha.',
    );
    await expect(method.getByRole('heading', { level: 3 })).toHaveText([
      'Diagnóstico',
      'Arquitectura',
      'Implementación',
      'Transferencia',
    ]);
    await expect(sovereignty.getByRole('heading', { level: 2 })).toHaveText(
      'Tu recepcionista es tuya, no un arriendo eterno.',
    );
    await expect(sovereignty.getByRole('heading', { level: 3 })).toContainText([
      'Tuyo desde el día 1',
      'Arriendo tradicional',
      'Garantía 1 · Firmada',
      'Garantía 2 · 50 pruebas',
      'Garantía 3 · Marcha blanca',
    ]);
  });

  test('provides a native FAQ disclosure that opens and closes with the keyboard', async ({
    page,
  }) => {
    await page.goto('/');

    const faq = page.locator('#faq');
    const items = faq.locator('details');
    const firstItem = items.first();
    const firstSummary = firstItem.locator('summary');

    await expect(faq.getByRole('heading', { level: 2 })).toHaveText(
      'Dudas comunes antes de partir',
    );
    await expect(items).toHaveCount(3);

    await firstSummary.focus();
    await expect(firstSummary).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(firstItem).not.toHaveAttribute('open');
    await page.keyboard.press('Enter');
    await expect(firstItem).toHaveAttribute('open', '');
  });
});

test.describe('Home plans presentation and pricing', () => {
  test('uses the new heading and preserves real plans and period prices', async ({ page }) => {
    await page.goto('/');

    const plans = page.locator('#planes');

    await expect(plans.getByRole('heading', { level: 2 })).toHaveText(
      'Elige el nivel de acompañamiento para tu negocio.',
    );
    await expect(plans.locator('.plan-card__title')).toHaveText([
      'PACK ESENCIAL',
      'PACK BLOG PROFESIONAL',
      'PACK WEB CORPORATIVA',
    ]);
    await expect(page.locator('#period-switch')).not.toBeChecked();
    await expect(plans.locator('.price__amount')).toHaveText([
      '30.000',
      '45.000',
      '120.000',
    ]);
    await expect(plans.locator('.price__period')).toHaveText([
      '/6 meses',
      '/6 meses',
      '/6 meses',
    ]);
    await expect(plans.locator('.price__total')).toHaveText([
      'Total periodo: $180.000',
      'Total periodo: $270.000',
      'Total periodo: $720.000',
    ]);

    await page.locator('label[for="period-switch"]').click();

    await expect(page.locator('#period-switch')).toBeChecked();
    await expect(plans.locator('.price__amount')).toHaveText([
      '20.000',
      '30.000',
      '80.000',
    ]);
    await expect(plans.locator('.price__period')).toHaveText([
      '/12 meses',
      '/12 meses',
      '/12 meses',
    ]);
    await expect(plans.locator('.price__total')).toHaveText([
      'Total periodo: $240.000',
      'Total periodo: $360.000',
      'Total periodo: $960.000',
    ]);
    const savings = plans.locator('.price__savings');
    await expect(savings).toHaveCount(3);
    for (const saving of await savings.all()) {
      await expect(saving).toBeVisible();
    }
  });
});

test.describe('Home closing contact and WhatsApp actions', () => {
  test('links the closing CTA to the standalone contact page and uses the configured WhatsApp phone', async ({
    page,
  }) => {
    await page.goto('/');

    const closing = page.locator('#cierre');
    await expect(closing.getByRole('heading', { level: 2 })).toHaveText(
      'Conversa directo conmigo y veamos cómo duerme tranquilo tu negocio.',
    );
    const contactLink = closing.getByRole('link', { name: 'Agendar Sesión de Diagnóstico' });
    await expect(contactLink).toHaveAttribute('href', '/contacto');

    await expect(
      page.getByRole('link', { name: 'Escribir por WhatsApp a la Recepcionista IA' }),
    ).toHaveAttribute('href', whatsappHref);
    await expect(page.locator('#contactForm')).toHaveCount(0);
    await expect(page.locator('#contacto')).toHaveCount(0);

    await contactLink.click();
    await expect(page).toHaveURL(/\/contacto$/);
    await expect(page.locator('#contactForm')).toBeAttached();
    await expect(page.locator('#name')).toBeAttached();
    await expect(page.locator('#email')).toBeAttached();
    await expect(page.locator('#message')).toBeAttached();
  });
});

test.describe('Home navigation and protected header elements', () => {
  test('uses Home anchors, keeps Blog and logo, and restores shared navigation after soft navigation', async ({
    page,
  }) => {
    await page.goto('/blog');
    await page.evaluate(() => {
      window.__homeHeaderSentinel = 'alive';
    });

    await page.locator('header .header__logo a').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('header .header__logo img.logo')).toHaveAttribute(
      'src',
      companyConfig.logoUrl,
    );
    await expect(page.locator('header .nav__item a[href="/"]')).toHaveText('Inicio');
    await expect(page.locator('header .nav__item a[href="/#metodo"]')).toHaveText('Método');
    await expect(page.locator('header .nav__item a[href="/#planes"]')).toHaveText('Planes');
    await expect(page.locator('header .nav__item a[href="/#faq"]')).toHaveCount(0);
    await expect(page.locator('header .nav__item a[href="/blog"]')).toHaveText('Blog');
    await expect(page.locator('header .nav__item a[href="/contacto"]')).toHaveText('Contacto');
    await expect(page.locator('header .nav__item a[href="/servicios"]')).toHaveCount(0);
    await expect(page.locator('header .nav__item a[href="/metodologia"]')).toHaveCount(0);
    await expect(page.locator('header').getByRole('link', { name: 'Sesión de diagnóstico', exact: true }))
      .toHaveAttribute('href', '/contacto');
    expect(await page.evaluate(() => window.__homeHeaderSentinel)).toBe('alive');

    await page.locator('header .nav__item a[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog\/?$/);
    await expect(page.locator('header .nav__item a[href="/contacto"]')).toHaveText('Contacto');
    await expect(page.locator('header .nav__item a[href="/#metodo"]')).toHaveText('Método');
    await expect(page.locator('header .nav__item a[href="/servicios"]')).toHaveCount(0);
    expect(await page.evaluate(() => window.__homeHeaderSentinel)).toBe('alive');

    await page.locator('header .header__logo a').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('header .nav__item a[href="/"]')).toHaveText('Inicio');
    await expect(page.locator('header .nav__item a[href="/contacto"]')).toHaveText('Contacto');
    expect(await page.evaluate(() => window.__homeHeaderSentinel)).toBe('alive');
  });
});

test.describe('Home metadata and compact mobile WhatsApp action', () => {
  test('uses local profile Open Graph metadata and one content H1', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /\/_astro\/gabriel\.[^/]+\.webp$/,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://gabrielzavando.cl/',
    );
    await expect(page.locator('h1:not(.header__logo)')).toHaveCount(1);
  });

  test('keeps the fixed WhatsApp control compact and accessible at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    const whatsappAction = page.getByRole('link', {
      name: 'Escribir por WhatsApp a la Recepcionista IA',
    });
    await expect(whatsappAction).toBeVisible();
    const bounds = await whatsappAction.boundingBox();
    if (!bounds) throw new Error('The floating WhatsApp action has no visible bounding box');
    expect(bounds.width).toBeLessThanOrEqual(56);
  });
});

test.describe('Home border radii', () => {
  test('matches the modelo.html radii for the seven requested elements', async ({ page }) => {
    await page.goto('/');

    expect(await computedBorderRadii(page.locator('#chat-demo'))).toEqual([
      equalCorners('28px'),
    ]);

    for (const sideCardText of ['22:14 hrs', '23:40 hrs', 'Entrenada a mano', 'Tuya desde el día 1']) {
      const sideCard = page.locator('#inicio article').filter({ hasText: sideCardText });
      await expect(sideCard).toHaveCount(1);
      expect(await computedBorderRadii(sideCard)).toEqual([equalCorners('20px')]);
    }

    const incomingBubbles = page.locator('#chat-demo .self-start');
    const outgoingBubbles = page.locator('#chat-demo .self-end');
    await expect(incomingBubbles).toHaveCount(2);
    await expect(outgoingBubbles).toHaveCount(4);
    expect(await computedBorderRadii(incomingBubbles)).toEqual([
      ['6px', '20px', '20px', '20px'],
      ['6px', '20px', '20px', '20px'],
    ]);
    expect(await computedBorderRadii(outgoingBubbles)).toEqual([
      ['20px', '6px', '20px', '20px'],
      ['20px', '6px', '20px', '20px'],
      ['20px', '6px', '20px', '20px'],
      ['20px', '6px', '20px', '20px'],
    ]);

    const faqItems = page.locator('#faq details');
    await expect(faqItems).toHaveCount(3);
    expect(await computedBorderRadii(faqItems)).toEqual([
      equalCorners('16px'),
      equalCorners('16px'),
      equalCorners('16px'),
    ]);

    const planCards = page.locator('#planes .plan-card');
    await expect(planCards).toHaveCount(3);
    expect(await computedBorderRadii(planCards)).toEqual([
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
    ]);

    expect(await computedBorderRadii(page.locator('#cierre > div'))).toEqual([
      equalCorners('28px'),
    ]);

    const floatingWhatsApp = page.getByRole('link', {
      name: 'Escribir por WhatsApp a la Recepcionista IA',
    });
    expect(await computedBorderRadii(floatingWhatsApp)).toEqual([
      equalCorners('9999px'),
    ]);
  });

  test('uses the reference scale across Home and shared component surfaces', async ({ page }) => {
    await page.goto('/');

    expect(await computedBorderRadii(page.locator('#reporte article'))).toEqual([
      equalCorners('28px'),
    ]);
    expect(await computedBorderRadii(page.locator('#reporte article > div'))).toEqual([
      ['6px', '20px', '20px', '20px'],
    ]);

    const reportMetrics = page.locator('#reporte dl > div');
    await expect(reportMetrics).toHaveCount(3);
    expect(await computedBorderRadii(reportMetrics)).toEqual([
      equalCorners('12px'),
      equalCorners('12px'),
      equalCorners('12px'),
    ]);

    const methodCards = page.locator('#metodo article');
    await expect(methodCards).toHaveCount(4);
    expect(await computedBorderRadii(methodCards)).toEqual([
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
    ]);

    const sovereigntyCards = page.locator('#soberania article');
    await expect(sovereigntyCards).toHaveCount(5);
    expect(await computedBorderRadii(sovereigntyCards)).toEqual([
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
      equalCorners('20px'),
    ]);

    const priceBlocks = page.locator('#planes .plan-card__price-section');
    await expect(priceBlocks).toHaveCount(3);
    expect(await computedBorderRadii(priceBlocks)).toEqual([
      equalCorners('12px'),
      equalCorners('12px'),
      equalCorners('12px'),
    ]);

    expect(await computedBorderRadii(page.locator('#cierre img'))).toEqual([
      equalCorners('20px'),
    ]);

    await page.goto('/contacto');
    await expect(page.locator('#contactForm')).toBeAttached();

    expect(await computedBorderRadii(page.locator('#contacto #name'))).toEqual([
      equalCorners('12px'),
    ]);
    expect(await computedBorderRadii(page.locator('#contactForm button[type="submit"]'))).toEqual([
      equalCorners('9999px'),
    ]);
    expect(
      await computedBorderRadii(page.locator('#successModal .modal-message__content')),
    ).toEqual([equalCorners('28px')]);
  });
});

test.describe('Hero chat demo animation', () => {
  test('cycles the receptionist conversation with 1.5 second steps and loops', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
    await page.goto('/');

    const demo = page.locator('#chat-demo');
    await expect(demo).toHaveAttribute('data-chat-ready', 'true');

    const message = (id: string) => demo.locator(`[data-chat-message="${id}"]`);
    const expectVisible = async (ids: string[]) => {
      expect(await visibleChatMessageIds(page)).toEqual(ids);
    };

    await expectVisible(['client-1']);
    await expect(message('client-1')).toContainText('Hola, ¿atienden hoy?');

    await page.clock.fastForward(1499);
    await expectVisible(['client-1']);
    await page.clock.fastForward(1);
    await expectVisible(['client-1', 'typing-1']);
    const typingDots = message('typing-1').locator('[data-typing-dot]');
    await expect(typingDots).toHaveCount(3);
    const dotStyles = await typingDots.evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        return {
          animationName: style.animationName,
          animationDelay: style.animationDelay,
        };
      }),
    );
    expect(dotStyles.map((style) => style.animationName)).toEqual([
      'home-typing-wave',
      'home-typing-wave',
      'home-typing-wave',
    ]);
    expect(dotStyles.map((style) => style.animationDelay)).toEqual([
      '0s',
      '0.2s',
      '0.4s',
    ]);

    await page.clock.fastForward(1500);
    await expectVisible(['client-1', 'bot-1']);
    await expect(message('bot-1')).toContainText(
      '¡Hola! Soy la recepcionista IA de Gabriel 🤖 Atiendo 24/7. ¿Buscas precios o agendar una demo?',
    );

    await page.clock.fastForward(1500);
    await expectVisible(['client-1', 'bot-1', 'client-2']);
    await expect(message('client-2')).toContainText('Precios del plan Comercial');

    await page.clock.fastForward(1500);
    await expectVisible(['client-1', 'bot-1', 'client-2', 'typing-2']);

    await page.clock.fastForward(1500);
    await expectVisible(['client-1', 'bot-1', 'client-2', 'bot-2']);
    await expect(message('bot-2')).toContainText(
      'Comercial ⭐: $390.000 en 3 cuotas + $39.000/mes. Responde y cotiza por ti 24/7. ¿Te agendo 30 min gratis? 🗓️',
    );

    await page.clock.fastForward(1500);
    await expectVisible([]);

    await page.clock.fastForward(1500);
    await expectVisible(['client-1']);
  });

  test('adds a subtle neon Royal Violet glow to the chat container', async ({ page }) => {
    await page.goto('/');

    const demo = page.locator('#chat-demo');
    const boxShadow = await demo.evaluate((element) => getComputedStyle(element).boxShadow);
    expect(boxShadow).toContain('rgba(124, 9, 216, 0.3)');
    expect(boxShadow).toContain('rgba(124, 9, 216, 0.1)');
  });

  for (const viewportWidth of [320, 375, 1280]) {
    test(`fits the full conversation without internal scroll and stacks messages upward at ${viewportWidth}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewportWidth, height: 900 });
      await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
      await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
      await page.goto('/');

      const demo = page.locator('#chat-demo');
      await expect(demo).toHaveAttribute('data-chat-ready', 'true');

      const messages = demo.locator('[data-chat-messages]');
      const clientFirst = demo.locator('[data-chat-message="client-1"]');
      const botLast = demo.locator('[data-chat-message="bot-2"]');

      const initialCardBox = await demo.boundingBox();
      const initialMessagesBox = await messages.boundingBox();
      const initialFirstBox = await clientFirst.boundingBox();
      if (!initialCardBox || !initialMessagesBox || !initialFirstBox) {
        throw new Error('Chat demo geometry is unavailable');
      }
      expect(initialCardBox.height).toBeGreaterThan(0);
      expect(
        Math.abs(
          initialMessagesBox.y +
            initialMessagesBox.height -
            (initialFirstBox.y + initialFirstBox.height),
        ),
      ).toBeLessThanOrEqual(2);

      for (let step = 0; step < 5; step++) {
        await page.clock.fastForward(1500);
      }

      const finalCardBox = await demo.boundingBox();
      const finalMessagesBox = await messages.boundingBox();
      const finalFirstBox = await clientFirst.boundingBox();
      const finalLastBox = await botLast.boundingBox();
      if (!finalCardBox || !finalMessagesBox || !finalFirstBox || !finalLastBox) {
        throw new Error('Final chat demo geometry is unavailable');
      }

      expect(finalCardBox.height).toBe(initialCardBox.height);
      expect(finalFirstBox.y).toBeLessThan(initialFirstBox.y);
      expect(
        Math.abs(
          finalMessagesBox.y +
            finalMessagesBox.height -
            (finalLastBox.y + finalLastBox.height),
        ),
      ).toBeLessThanOrEqual(2);

      const scrollMetrics = await messages.evaluate((element) => ({
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      }));
      expect(scrollMetrics.scrollHeight).toBeLessThanOrEqual(scrollMetrics.clientHeight);
    });
  }

  test('renders the complete conversation without cycling when reduced motion is preferred', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const demo = page.locator('#chat-demo');
    await expect(demo).toHaveAttribute('data-chat-ready', 'true');
    expect(await visibleChatMessageIds(page)).toEqual([
      'client-1',
      'bot-1',
      'client-2',
      'bot-2',
    ]);
    const reducedMotionAnimations = await page
      .locator('[data-typing-dot]')
      .evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).animationName),
      );
    expect(reducedMotionAnimations.every((name) => name === 'none')).toBe(true);

    await page.clock.fastForward(6000);
    expect(await visibleChatMessageIds(page)).toEqual([
      'client-1',
      'bot-1',
      'client-2',
      'bot-2',
    ]);
  });
});
