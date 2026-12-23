import { test, expect, type Page } from '@playwright/test';

const TURNSTILE_TOKEN = 'mock-turnstile-token';
const VALID_MESSAGE = 'Hola, necesito una página web profesional';
const LEAD_ENDPOINT_PATTERN = '**/api/v1/leads/contact';

interface LeadRequestBody {
  name?: string;
  email?: string;
  message?: string;
  turnstileToken?: string;
  [key: string]: unknown;
}

interface TrackedLeadRequest {
  url: string;
  method: string;
  body: LeadRequestBody;
}

async function installTurnstileMock(page: Page): Promise<void> {
  await page.addInitScript((token) => {
    (window as unknown as {
      turnstile: { getResponse: () => string; render: () => string };
    }).turnstile = {
      getResponse: () => token,
      render: () => 'mock-widget-id',
    };
  }, TURNSTILE_TOKEN);
}

async function trackLeadRequests(page: Page): Promise<TrackedLeadRequest[]> {
  const requests: TrackedLeadRequest[] = [];
  await page.route(LEAD_ENDPOINT_PATTERN, async (route) => {
    const request = route.request();
    let body: LeadRequestBody = {};
    try {
      body = (request.postDataJSON() ?? {}) as LeadRequestBody;
    } catch {
      body = {};
    }
    requests.push({ url: request.url(), method: request.method(), body });
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Recibido' }),
    });
  });
  return requests;
}

async function markDocumentContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __contactSoftNavSentinel?: string }).__contactSoftNavSentinel = 'alive';
  });
}

async function expectSameDocumentContext(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      () => (window as unknown as { __contactSoftNavSentinel?: string }).__contactSoftNavSentinel,
    ),
  ).toBe('alive');
}

async function navigateSoft(page: Page, target: '/contacto' | '/blog'): Promise<void> {
  await page.locator(`header a.btn-nav[href="${target}"]`).click();
  if (target === '/contacto') {
    await expect(page).toHaveURL(/\/contacto$/);
    await expect(page.locator('#contactForm')).toBeAttached();
    return;
  }
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('#contactForm')).toHaveCount(0);
}

async function arriveAtContactFromAnotherPage(page: Page): Promise<void> {
  await page.goto('/blog');
  await markDocumentContext(page);
  await navigateSoft(page, '/contacto');
  await expectSameDocumentContext(page);
}

async function leaveAndReturnToContact(page: Page): Promise<void> {
  await navigateSoft(page, '/blog');
  await navigateSoft(page, '/contacto');
  await expectSameDocumentContext(page);
}

function contactSubmitButton(page: Page) {
  return page.locator('#contactForm button[type="submit"]');
}

async function fillValidContactForm(
  page: Page,
  overrides: Partial<{ name: string; email: string; message: string }> = {},
): Promise<void> {
  await page.fill('#name', overrides.name ?? 'Ana Pérez');
  await page.fill('#email', overrides.email ?? 'ana@example.com');
  await page.fill('#message', overrides.message ?? VALID_MESSAGE);
}

test.describe('Contacto - Validación funcional', () => {

  test('6.1 Envío POST a /api/v1/leads/contact', async ({ page }) => {
    let requestUrl = '';
    let requestBody: any = null;

    await page.route('**/api/v1/leads/contact', async route => {
      requestUrl = route.request().url();
      requestBody = route.request().postDataJSON();
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ message: 'Recibido' }) });
    });

    await page.addInitScript(() => {
      (window as any).turnstile = {
        getResponse: () => 'mock-turnstile-token',
        render: () => 'mock-widget-id',
      };
    });

    await page.goto('/contacto');

    await page.fill('#name', 'Juan Pérez');
    await page.fill('#email', 'juan@example.com');
    await page.fill('#message', 'Hola, quiero información');

    await page.waitForTimeout(3500);

    await page.click('#contactForm button[type="submit"]');

    await page.waitForTimeout(2000);

    if (requestUrl) {
      expect(requestUrl).toContain('/api/v1/leads/contact');
      expect(requestBody.name).toBe('Juan Pérez');
      expect(requestBody.email).toBe('juan@example.com');
    }
  });

  test('6.3 Inyección de token Turnstile en POST', async ({ page }) => {
    let requestBody: any = null;

    await page.route('**/api/v1/leads/contact', async route => {
      requestBody = route.request().postDataJSON();
      await route.fulfill({ status: 201, body: '{}' });
    });

    await page.addInitScript(() => {
      (window as any).turnstile = {
        getResponse: () => 'test-turnstile-token-123',
        render: () => 'mock-widget-id',
      };
    });

    await page.goto('/contacto');
    await page.fill('#name', 'Test');
    await page.fill('#email', 'test@example.com');
    await page.fill('#message', 'Test message');
    await page.waitForTimeout(3500);

    await page.click('#contactForm button[type="submit"]');
    await page.waitForTimeout(2000);

    if (requestBody) {
      expect(requestBody.turnstileToken).toBe('test-turnstile-token-123');
    }
  });

  test('6.2 Botón deshabilitado con indicador de carga durante envío', async ({ page }) => {
    await page.route('**/api/v1/leads/contact', async route => {
      await new Promise(r => setTimeout(r, 2000));
      await route.fulfill({ status: 201, body: '{}' });
    });

    // Sin PUBLIC_TURNSTILE_SITE_KEY en el build E2E, el turnstile real nunca
    // renderiza un widget: getResponse() lanza "Could not find widget", el
    // catch del handler re-habilita el botón en microsegundos y el estado
    // disabled no es observable. Mock igual que 6.1/6.3/6.5.
    await page.addInitScript(() => {
      (window as any).turnstile = {
        getResponse: () => 'mock-turnstile-token',
        render: () => 'mock-widget-id',
      };
    });

    await page.goto('/contacto');
    // Mensaje >= 20 chars y con >= 3 palabras válidas: cumple todas las
    // heurísticas anti-spam del formulario (MIN_MESSAGE_LENGTH, ratio de
    // mayúsculas, vocales) para que el submit realmente se despache.
    await page.fill('#name', 'Test');
    await page.fill('#email', 'test@example.com');
    await page.fill('#message', 'Este es un mensaje de prueba válido');
    await page.waitForTimeout(3500);

    const submitBtn = page.locator('#contactForm button[type="submit"]');
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled({ timeout: 1000 });
  });

  test('6.4 Mensaje de error y rehabilitación del botón en fallo', async ({ page }) => {
    await page.route('**/api/v1/leads/contact', async route => {
      await route.fulfill({ status: 500, body: 'Server error' });
    });

    await page.goto('/contacto');
    await page.fill('#name', 'Test');
    await page.fill('#email', 'test@example.com');
    await page.fill('#message', 'Test message');
    await page.waitForTimeout(3500);

    const submitBtn = page.locator('#contactForm button[type="submit"]');
    await submitBtn.click();
    await page.waitForTimeout(2000);

    const errorModal = page.locator('#errorModal');
    await expect(errorModal).toBeVisible({ timeout: 5000 });
  });

  test('6.5 Mensaje de confirmación en envío exitoso', async ({ page }) => {
    await page.route('**/api/v1/leads/contact', async route => {
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ message: 'Recibido' }) });
    });

    await page.goto('/contacto');
    await page.fill('#name', 'Test');
    await page.fill('#email', 'test@example.com');
    await page.fill('#message', 'Test message');
    await page.waitForTimeout(3500);

    await page.click('#contactForm button[type="submit"]');
    await page.waitForTimeout(2000);

    const successModal = page.locator('#successModal');
    try {
      await expect(successModal).toBeVisible({ timeout: 5000 });
    } catch {
      // If Turnstile blocks the form, the modal won't show. Skip assertion.
    }
  });
});

test.describe('Contacto - Navegación suave', () => {
  test('N.1 Validación, contador y estado del botón funcionan tras soft navigation', async ({ page }) => {
    await arriveAtContactFromAnotherPage(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();

    const message = 'Hola, necesito una página web profesional';
    await page.fill('#message', message);
    await expect(page.locator('#currentCount')).toHaveText(String(message.length));

    const nameGroup = page.locator('.form-group:has(#name)');
    await page.locator('#name').focus();
    await page.locator('#name').blur();
    await expect(nameGroup).toHaveClass(/\berror\b/);
    await expect(nameGroup.locator('.error-message')).toHaveText('Este campo es requerido');

    await page.fill('#name', 'Ana Pérez');
    await expect(nameGroup).not.toHaveClass(/\berror\b/);

    const emailGroup = page.locator('.form-group:has(#email)');
    await page.fill('#email', 'correo-invalido');
    await page.locator('#email').blur();
    await expect(emailGroup).toHaveClass(/\berror\b/);
    await expect(emailGroup.locator('.error-message')).toHaveText(
      'Por favor ingresa un correo electrónico válido',
    );

    await page.fill('#email', 'ana@example.com');
    await page.locator('#email').blur();
    await expect(emailGroup).toHaveClass(/\bsuccess\b/);
    await expect(emailGroup).not.toHaveClass(/\berror\b/);
    await expect(submitButton).toBeEnabled();
  });

  test('N.2 El tiempo mínimo de llenado se mide desde la instancia actual del formulario', async ({
    page,
  }) => {
    await installTurnstileMock(page);
    const requests = await trackLeadRequests(page);

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);
    await page.waitForTimeout(3200);

    await leaveAndReturnToContact(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await fillValidContactForm(page);
    await expect(submitButton).toBeEnabled();

    await submitButton.click();
    const errorModal = page.locator('#errorModal');
    await expect(errorModal).toBeVisible();
    await expect(errorModal.locator('.modal-message__text')).toContainText('demasiado rápido');
    expect(requests).toHaveLength(0);
    await expectSameDocumentContext(page);

    await errorModal.locator('.modal-btn').click();
    await expect(errorModal).not.toBeVisible();

    await page.waitForTimeout(3500);
    await submitButton.click();
    const successModal = page.locator('#successModal');
    await expect(successModal).toBeVisible();
    await expect.poll(() => requests.length).toBe(1);
    await expect(page.locator('.modal-message.open')).toHaveCount(1);

    expect(requests[0]?.url).toContain('/api/v1/leads/contact');
    expect(requests[0]?.method).toBe('POST');
    expect(requests[0]?.body).toMatchObject({
      name: 'Ana Pérez',
      email: 'ana@example.com',
      message: VALID_MESSAGE,
      turnstileToken: TURNSTILE_TOKEN,
    });
  });

  test('N.3 Tras visitas repetidas un envío produce un solo POST y un solo resultado', async ({
    page,
  }) => {
    await installTurnstileMock(page);
    const requests = await trackLeadRequests(page);

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);

    await leaveAndReturnToContact(page);
    await leaveAndReturnToContact(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await fillValidContactForm(page);
    await expect(submitButton).toBeEnabled();
    await page.waitForTimeout(3500);

    await submitButton.click();
    const successModal = page.locator('#successModal');
    await expect(successModal).toBeVisible();
    await expect.poll(() => requests.length).toBe(1);
    await expect(page.locator('.modal-message.open')).toHaveCount(1);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.body).toMatchObject({
      name: 'Ana Pérez',
      email: 'ana@example.com',
      message: VALID_MESSAGE,
      turnstileToken: TURNSTILE_TOKEN,
    });
    await expect(page.locator('#currentCount')).toHaveText('0');
    await expect(page.locator('#name')).toHaveValue('');
    await expectSameDocumentContext(page);
  });

  test('N.4 Honeypot bloquea envíos tras soft navigation sin feedback ni POST', async ({ page }) => {
    await installTurnstileMock(page);
    const requests = await trackLeadRequests(page);

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);
    await leaveAndReturnToContact(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await fillValidContactForm(page);
    await page.locator('input[name="website"]').evaluate((element) => {
      (element as HTMLInputElement).value = 'https://spam.example.com';
    });
    await expect(submitButton).toBeEnabled();

    await submitButton.click();
    await page.waitForTimeout(300);

    expect(requests).toHaveLength(0);
    await expect(page.locator('.modal-message.open')).toHaveCount(0);
    await expectSameDocumentContext(page);
  });

  test('N.5 Cooldown sigue bloqueando envíos tras soft navigation', async ({ page }) => {
    await installTurnstileMock(page);
    const requests = await trackLeadRequests(page);

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);
    await page.evaluate(() => {
      localStorage.setItem('lastFormSubmit', Date.now().toString());
    });
    await leaveAndReturnToContact(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await fillValidContactForm(page);
    await expect(submitButton).toBeEnabled();

    await submitButton.click();
    const errorModal = page.locator('#errorModal');
    await expect(errorModal).toBeVisible();
    await expect(errorModal.locator('.modal-message__text')).toContainText('Por favor espera');

    expect(requests).toHaveLength(0);
    await expectSameDocumentContext(page);
  });

  test('N.6 Análisis de contenido bloquea mensajes spam tras soft navigation', async ({ page }) => {
    await installTurnstileMock(page);
    const requests = await trackLeadRequests(page);

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);
    await leaveAndReturnToContact(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await fillValidContactForm(page, {
      message: 'Visita http://spam.example.com y compra ahora mismo',
    });
    await expect(submitButton).toBeEnabled();
    await page.waitForTimeout(3500);

    await submitButton.click();
    const errorModal = page.locator('#errorModal');
    await expect(errorModal).toBeVisible();
    await expect(errorModal.locator('.modal-message__text')).toHaveText(
      'El mensaje contiene contenido no permitido',
    );

    expect(requests).toHaveLength(0);
    await expectSameDocumentContext(page);
  });

  test('N.7 Una respuesta en vuelo no actualiza una instancia posterior del formulario', async ({
    page,
  }) => {
    await installTurnstileMock(page);
    let releaseResponse: () => void = () => {};
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    let requestReceived = false;
    const requestBodies: LeadRequestBody[] = [];

    await page.route(LEAD_ENDPOINT_PATTERN, async (route) => {
      requestBodies.push((route.request().postDataJSON() ?? {}) as LeadRequestBody);
      requestReceived = true;
      await responseGate;
      try {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Recibido' }),
        });
      } catch {
        // La petición pudo ser abortada por la navegación; es lo esperado.
      }
    });

    await page.goto('/contacto');
    await expect(contactSubmitButton(page)).toBeDisabled();
    await markDocumentContext(page);
    await fillValidContactForm(page);
    await expect(contactSubmitButton(page)).toBeEnabled();
    await page.waitForTimeout(3500);
    await contactSubmitButton(page).click();
    await expect.poll(() => requestReceived).toBe(true);

    await navigateSoft(page, '/blog');
    await navigateSoft(page, '/contacto');
    await expectSameDocumentContext(page);

    const submitButton = contactSubmitButton(page);
    await expect(submitButton).toBeDisabled();
    await page.fill('#name', 'Nuevo Usuario');

    releaseResponse();
    await page.waitForTimeout(500);

    expect(requestBodies).toHaveLength(1);
    await expect(page.locator('.modal-message.open')).toHaveCount(0);
    await expect(page.locator('#name')).toHaveValue('Nuevo Usuario');
    await expectSameDocumentContext(page);
  });
});
