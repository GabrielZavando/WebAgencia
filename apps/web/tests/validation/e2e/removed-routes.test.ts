import { test, expect } from '@playwright/test';

const REMOVED_ROUTES = ['/servicios', '/metodologia', '/diagnostico'];

for (const route of REMOVED_ROUTES) {
  test(`${route} returns 404 without redirect`, async ({ request }) => {
    const response = await request.get(route, { maxRedirects: 0 });

    expect(response.status()).toBe(404);
    expect(response.headers()['location']).toBeUndefined();
  });
}
