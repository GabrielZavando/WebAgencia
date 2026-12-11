import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, relative, resolve, dirname } from 'path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '../../../..');

/**
 * Newsletter was descoped (change: resolve-newsletter-path). These guards keep
 * the descope honest: no ghost endpoint references, no orphan newsletter
 * pages, no mocked E2E suite for a route that never existed, and no API docs
 * declaring unimplemented contracts.
 *
 * NOTE: we scan only apps/web/src for the endpoint patterns and assert file
 * absence elsewhere (this test file holds the patterns by design, so scanning
 * tests/ directories would produce false positives against itself).
 */
const GHOST_ENDPOINT_PATTERNS = ['/leads/subscribe', '/forms/unsubscribe'];

const WEB_SRC_DIR = join(ROOT, 'apps/web/src');

const REMOVED_FILES = [
  'apps/web/src/pages/suscripcion-confirmada.astro',
  'apps/web/src/pages/unsubscribe.astro',
  'apps/web/src/components/shared/Unsubscribe.astro',
];

const REMOVED_E2E_FILE = 'apps/web/tests/validation/e2e/newsletter.test.ts';

const REMOVED_FOOTER_MARKERS = [
  'subscribeForm',
  'subscribeSuccessModal',
  'subscribeErrorModal',
  'subscribeInfoModal',
  '__SUBSCRIBE_CONFIG',
];

const DOCS_WITHOUT_GHOST_ENDPOINT = ['docs/api-spec.yml', 'apps/api/README.md'];

const listFilesRecursive = (dir: string): string[] => {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const entryPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(entryPath));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }
  return files;
};

const findGhostEndpointReferences = (): string[] => {
  const offenders: string[] = [];
  for (const file of listFilesRecursive(WEB_SRC_DIR)) {
    const content = readFileSync(file, 'utf-8');
    for (const pattern of GHOST_ENDPOINT_PATTERNS) {
      if (content.includes(pattern)) {
        offenders.push(`${relative(ROOT, file)} contains "${pattern}"`);
      }
    }
  }
  return offenders;
};

const footerPath = join(ROOT, 'apps/web/src/components/shared/Footer.astro');
const footerContent = readFileSync(footerPath, 'utf-8');

describe('Newsletter descope: no ghost endpoints or orphan UI', () => {
  it('apps/web/src contains no references to ghost newsletter endpoints', () => {
    expect(findGhostEndpointReferences()).toEqual([]);
  });

  it('newsletter pages and component are removed', () => {
    for (const relPath of REMOVED_FILES) {
      expect(
        existsSync(join(ROOT, relPath)),
        `${relPath} must not exist`,
      ).toBe(false);
    }
  });

  it('mocked newsletter E2E suite is removed', () => {
    expect(
      existsSync(join(ROOT, REMOVED_E2E_FILE)),
      `${REMOVED_E2E_FILE} must not exist`,
    ).toBe(false);
  });

  it('footer no longer renders a subscription form', () => {
    for (const marker of REMOVED_FOOTER_MARKERS) {
      expect(
        footerContent.includes(marker),
        `Footer.astro must not contain "${marker}"`,
      ).toBe(false);
    }
  });

  it('API docs no longer declare the ghost subscribe endpoint', () => {
    for (const relPath of DOCS_WITHOUT_GHOST_ENDPOINT) {
      const content = readFileSync(join(ROOT, relPath), 'utf-8');
      expect(
        content.includes('/leads/subscribe'),
        `${relPath} must not document /leads/subscribe`,
      ).toBe(false);
    }
  });
});
