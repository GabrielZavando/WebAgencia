import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    __softNavSentinel?: string;
    __priceMutationState?: {
      count: number;
      observer: MutationObserver;
    };
    __modalEventCounts?: {
      open: number;
      close: number;
    };
  }
}

type PricingPeriod = 6 | 12;

/**
 * Client-side navigation E2E validation.
 *
 * The fixture server is started by playwright-validation.config.ts. Sentinel
 * assertions prove the navigation stayed client-side; pricing assertions verify
 * initialization after soft navigation without a full document reload.
 */

/** Marks the current document context to prove navigations stayed client-side. */
async function markDocumentContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__softNavSentinel = 'alive';
  });
}

/** Fails when a navigation replaced the document (full reload lost the sentinel). */
async function expectSameDocumentContext(page: Page): Promise<void> {
  expect(await page.evaluate(() => window.__softNavSentinel)).toBe('alive');
}

/** Asserts the pricing switch and every card show the selected period. */
async function expectPricingState(page: Page, period: PricingPeriod): Promise<void> {
  const switchInput = page.locator('#period-switch');
  if (period === 12) {
    await expect(switchInput).toBeChecked();
  } else {
    await expect(switchInput).not.toBeChecked();
  }

  const label6 = page.locator('.switch__label--6');
  const label12 = page.locator('.switch__label--12');
  if (period === 12) {
    await expect(label6).not.toHaveClass(/\bactive\b/);
    await expect(label12).toHaveClass(/\bactive\b/);
  } else {
    await expect(label6).toHaveClass(/\bactive\b/);
    await expect(label12).not.toHaveClass(/\bactive\b/);
  }

  const cards = await page.evaluate((selectedPeriod) => {
    const priceKey = selectedPeriod === 6 ? 'data-price-6' : 'data-price-12';
    const totalKey = selectedPeriod === 6 ? 'data-total-6' : 'data-total-12';

    return Array.from(document.querySelectorAll('.plan-card')).map((card) => {
      const amount = card.querySelector<HTMLElement>('.price__amount');
      const periodLabel = card.querySelector<HTMLElement>('.price__period');
      const total = card.querySelector<HTMLElement>('.price__total');
      const savings = card.querySelector<HTMLElement>('.price__savings');

      return {
        amountText: amount?.textContent?.trim(),
        expectedAmount: amount?.getAttribute(priceKey),
        periodText: periodLabel?.textContent?.trim(),
        expectedPeriod: selectedPeriod === 6 ? '/6 meses' : '/12 meses',
        totalText: total?.textContent?.trim(),
        expectedTotal: `Total periodo: $${total?.getAttribute(totalKey)}`,
        savingsVisible: savings ? getComputedStyle(savings).display !== 'none' : false,
      };
    });
  }, period);

  expect(cards.length).toBeGreaterThan(0);
  for (const card of cards) {
    expect(card.amountText).toBe(card.expectedAmount);
    expect(card.periodText).toBe(card.expectedPeriod);
    expect(card.totalText).toBe(card.expectedTotal);
    expect(card.savingsVisible).toBe(period === 12);
  }
}

/** Changes the period through the switch's native change event. */
async function selectPricingPeriod(page: Page, period: PricingPeriod): Promise<void> {
  await page.locator('#period-switch').evaluate((element, checked) => {
    const input = element as HTMLInputElement;
    input.checked = checked;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, period === 12);
}

/** Counts text mutations on one price amount to detect duplicated handlers. */
async function observePriceAmountMutations(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__priceMutationState?.observer.disconnect();

    const target = document.querySelector('.plan-card .price__amount');
    if (!target) {
      throw new Error('Missing price amount element');
    }

    const state = { count: 0, observer: new MutationObserver(() => {}) };
    state.observer = new MutationObserver((records) => {
      state.count += records.length;
    });
    state.observer.observe(target, { childList: true, characterData: true, subtree: true });
    window.__priceMutationState = state;
  });
}

async function priceAmountMutationCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__priceMutationState?.count ?? -1);
}

test.describe('Client navigation - landing pricing switch', () => {
  test('Pricing switch initializes after soft navigation and updates every display', async ({ page }) => {
    await page.goto('/blog');
    await markDocumentContext(page);

    await page.locator('header a.btn-nav[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#period-switch')).toBeAttached();
    await expectSameDocumentContext(page);

    await expectPricingState(page, 6);

    await observePriceAmountMutations(page);
    await selectPricingPeriod(page, 12);

    await expectPricingState(page, 12);
    await expect.poll(() => priceAmountMutationCount(page)).toBe(1);

    await selectPricingPeriod(page, 6);

    await expectPricingState(page, 6);
    await expect.poll(() => priceAmountMutationCount(page)).toBe(2);
  });

  test('Pricing switch resets and updates once across repeated soft-navigation visits', async ({ page }) => {
    await page.goto('/blog');
    await markDocumentContext(page);

    await page.locator('header a.btn-nav[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);
    await expectPricingState(page, 6);

    await selectPricingPeriod(page, 12);
    await expectPricingState(page, 12);

    await page.locator('header a.btn-nav[href="/blog"]').click();
    await expect(page).toHaveURL(/\/blog$/);

    await page.locator('header a.btn-nav[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('#period-switch')).toBeAttached();
    await expectSameDocumentContext(page);

    await expectPricingState(page, 6);

    await observePriceAmountMutations(page);
    await selectPricingPeriod(page, 12);

    await expectPricingState(page, 12);
    await expect.poll(() => priceAmountMutationCount(page)).toBe(1);
  });
});

async function arriveAtContactViaSoftNavigation(page: Page): Promise<void> {
  await page.goto('/blog');
  await markDocumentContext(page);
  await page.locator('header a.btn-nav[href="/contacto"]').click();
  await expect(page).toHaveURL(/\/contacto$/);
  await expect(page.locator('#successModal')).toBeAttached();
  await expectSameDocumentContext(page);
}

async function leaveAndReturnToContact(page: Page): Promise<void> {
  await page.locator('header a.btn-nav[href="/blog"]').click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('.modal-message')).toHaveCount(0);

  await page.locator('header a.btn-nav[href="/contacto"]').click();
  await expect(page).toHaveURL(/\/contacto$/);
  await expect(page.locator('#successModal')).toBeAttached();
  await expectSameDocumentContext(page);
}

test.describe('Client navigation - modal messages', () => {
  test('M.1 Abre y actualiza el modal tras soft navigation con semántica de diálogo', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    const updatedMessage = 'Mensaje actualizado tras soft navigation';
    await page.evaluate((message) => {
      window.modalHelpers?.updateModalMessage('successModal', message);
      window.modalHelpers?.openModal('successModal');
    }, updatedMessage);

    const modal = page.locator('#successModal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('role', 'dialog');
    await expect(modal).toHaveAttribute('aria-modal', 'true');
    await expect(modal).toHaveAttribute('aria-hidden', 'false');
    await expect(modal).toHaveClass(/\bopen\b/);
    await expect(modal.locator('.modal-message__text')).toHaveText(updatedMessage);
    await expect(modal.locator('.modal-message__content')).toBeFocused();
  });

  test('M.2 El botón de cierre cierra el modal y restaura el foco previo', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    const trigger = page.locator('header a.btn-nav[href="/blog"]');
    await trigger.focus();
    await expect(trigger).toBeFocused();

    await page.evaluate(() => window.modalHelpers?.openModal('errorModal'));
    const modal = page.locator('#errorModal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-message__content')).toBeFocused();

    await modal.locator('.modal-message__close').click();
    await expect(modal).not.toBeVisible();
    await expect(modal).toHaveAttribute('aria-hidden', 'true');
    await expect(trigger).toBeFocused();
  });

  test('M.3 El botón de reconocimiento cierra el modal', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    await page.evaluate(() => window.modalHelpers?.openModal('errorModal'));
    const modal = page.locator('#errorModal');
    await expect(modal).toBeVisible();

    await modal.locator('.modal-btn').click();
    await expect(modal).not.toBeVisible();
    await expect(modal).toHaveAttribute('aria-hidden', 'true');
  });

  test('M.4 El clic en el backdrop cierra el modal', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const modal = page.locator('#successModal');
    await expect(modal).toBeVisible();

    await modal.click({ position: { x: 5, y: 5 } });
    await expect(modal).not.toBeVisible();
    await expect(modal).toHaveAttribute('aria-hidden', 'true');
  });

  test('M.5 Escape cierra el modal abierto', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const modal = page.locator('#successModal');
    await expect(modal).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
    await expect(modal).toHaveAttribute('aria-hidden', 'true');
  });

  test('M.6 Visitas repetidas no duplican handlers globales del modal', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);
    await leaveAndReturnToContact(page);
    await leaveAndReturnToContact(page);

    await page.evaluate(() => {
      const counts = { open: 0, close: 0 };
      window.__modalEventCounts = counts;
      document.addEventListener('modal:open', () => {
        counts.open += 1;
      });
      document.addEventListener('modal:close', () => {
        counts.close += 1;
      });
    });

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const successModal = page.locator('#successModal');
    await expect(successModal).toBeVisible();
    await successModal.locator('.modal-message__close').click();
    await expect(successModal).not.toBeVisible();

    await page.evaluate(() => window.modalHelpers?.openModal('errorModal'));
    const errorModal = page.locator('#errorModal');
    await expect(errorModal).toBeVisible();
    await errorModal.locator('.modal-btn').click();
    await expect(errorModal).not.toBeVisible();

    expect(await page.evaluate(() => window.__modalEventCounts)).toEqual({
      open: 2,
      close: 2,
    });
    await expectSameDocumentContext(page);
  });

  test('M.7 Un timeout obsoleto no cierra un modal reabierto tras navegar', async ({ page }) => {
    await arriveAtContactViaSoftNavigation(page);

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const modal = page.locator('#successModal');
    await expect(modal).toBeVisible();
    const openedAt = Date.now();

    // The open overlay blocks pointer navigation; trigger the router link
    // programmatically so the timeout is still pending when leaving.
    await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>('header a.btn-nav[href="/blog"]');
      link?.click();
    });
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.locator('.modal-message')).toHaveCount(0);

    await page.locator('header a.btn-nav[href="/contacto"]').click();
    await expect(page).toHaveURL(/\/contacto$/);
    await expect(page.locator('#successModal')).toBeAttached();
    await expectSameDocumentContext(page);

    // Ensure the reopened modal's own timeout is later than the stale one.
    await page.waitForTimeout(Math.max(0, openedAt + 1000 - Date.now()));

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const reopened = page.locator('#successModal');
    await expect(reopened).toBeVisible();

    await page.waitForTimeout(Math.max(0, 10600 - (Date.now() - openedAt)));
    await expect(reopened).toBeVisible();
    await expect(reopened).toHaveAttribute('aria-hidden', 'false');
  });

  test('M.8 Una carga directa no duplica handlers globales del modal', async ({ page }) => {
    await page.goto('/contacto');
    await expect(page.locator('#successModal')).toBeAttached();

    await page.evaluate(() => {
      const counts = { open: 0, close: 0 };
      window.__modalEventCounts = counts;
      document.addEventListener('modal:open', () => {
        counts.open += 1;
      });
      document.addEventListener('modal:close', () => {
        counts.close += 1;
      });
    });

    await page.evaluate(() => window.modalHelpers?.openModal('successModal'));
    const successModal = page.locator('#successModal');
    await expect(successModal).toBeVisible();
    await successModal.locator('.modal-message__close').click();
    await expect(successModal).not.toBeVisible();

    expect(await page.evaluate(() => window.__modalEventCounts)).toEqual({
      open: 1,
      close: 1,
    });
  });
});
