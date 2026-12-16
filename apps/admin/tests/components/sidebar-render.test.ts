// @vitest-environment node
// Astro Container API renders .astro components through the server pipeline
// enabled by getViteConfig in vitest.config.ts.
import { experimental_AstroContainer } from 'astro/container';
import reactRenderer from '@astrojs/react/server.js';
import { describe, expect, it } from 'vitest';
import Sidebar from '../../src/components/admin/Sidebar.astro';

const BASE_URL = 'http://localhost';

const SIDEBAR_LINKS = [
  { href: '/admin', label: 'Panel' },
  { href: '/admin/articles', label: 'Artículos' },
  { href: '/admin/categories', label: 'Categorías' },
  { href: '/admin/profile', label: 'Perfil' },
] as const;

const SIDEBAR_CLASSES = [
  'fixed',
  'inset-y-0',
  'left-0',
  'z-40',
  'flex',
  'w-64',
  '-translate-x-full',
  'flex-col',
  'border-r',
  'border-border',
  'bg-surface',
  'transition-transform',
  'duration-200',
  'lg:translate-x-0',
];

const NAV_CLASSES = ['flex-1', 'space-y-1', 'overflow-y-auto', 'p-3'];

const LINK_BASE_CLASSES = [
  'flex',
  'items-center',
  'gap-3',
  'rounded-md',
  'px-3',
  'py-2',
  'text-sm',
  'transition-colors',
];

const ACTIVE_LINK_CLASSES = [
  ...LINK_BASE_CLASSES,
  'bg-primary/10',
  'font-medium',
  'text-primary',
];

const INACTIVE_LINK_CLASSES = [
  ...LINK_BASE_CLASSES,
  'text-text-secondary',
  'hover:bg-surface-secondary',
  'hover:text-text',
];

const LOGOUT_BUTTON_CLASSES = [
  'flex',
  'items-center',
  'gap-3',
  'w-full',
  'px-3',
  'py-2',
  'text-sm',
  'rounded-md',
  'text-text-secondary',
  'transition-colors',
  'hover:bg-surface-secondary',
  'hover:text-text',
];

async function renderSidebar(pathname: string): Promise<string> {
  const container = await experimental_AstroContainer.create();
  container.addServerRenderer({
    name: '@astrojs/react',
    renderer: reactRenderer,
  });

  return container.renderToString(Sidebar, {
    request: new Request(`${BASE_URL}${pathname}`),
  });
}

function findOpeningTag(
  html: string,
  tagName: 'aside' | 'nav' | 'a' | 'button',
  attribute: string,
  value: string,
): string {
  const openingTags = html.match(new RegExp(`<${tagName}\\b[^>]*>`, 'g')) ?? [];
  const openingTag = openingTags.find((candidate) =>
    candidate.includes(`${attribute}="${value}"`),
  );

  if (!openingTag) {
    throw new Error(`No se encontró <${tagName}> con ${attribute}="${value}"`);
  }

  return openingTag;
}

function classTokens(openingTag: string): string[] {
  const classAttribute = openingTag.match(/\sclass="([^"]*)"/);

  return [...new Set((classAttribute?.[1] ?? '').split(/\s+/).filter(Boolean))].sort();
}

function expectClasses(openingTag: string, expected: readonly string[]): void {
  expect(classTokens(openingTag)).toEqual([...new Set(expected)].sort());
}

describe('Sidebar characterization (Astro Container API)', () => {
  it('renders the sidebar landmarks, identity and navigation links', async () => {
    const html = await renderSidebar('/admin/articles');
    const sidebar = findOpeningTag(html, 'aside', 'id', 'admin-sidebar');
    const navigation = findOpeningTag(
      html,
      'nav',
      'aria-label',
      'Secciones del CMS',
    );

    expect(sidebar).toContain('aria-label="Navegación del panel de administración"');
    expectClasses(sidebar, SIDEBAR_CLASSES);
    expectClasses(navigation, NAV_CLASSES);

    for (const link of SIDEBAR_LINKS) {
      const anchor = findOpeningTag(html, 'a', 'href', link.href);
      expect(anchor).toContain(`href="${link.href}"`);
      expect(html).toContain(link.label);
    }
  });

  it('does not render the removed editor test page entry', async () => {
    const html = await renderSidebar('/admin');

    expect(html).not.toContain('Editor (prueba)');
    expect(html).not.toContain('/admin/blog/editor-test');
  });

  it('marks the current articles route as active and sibling routes as inactive', async () => {
    const html = await renderSidebar('/admin/articles');
    const activeLink = findOpeningTag(html, 'a', 'href', '/admin/articles');
    const inactiveLink = findOpeningTag(html, 'a', 'href', '/admin/categories');

    expect(activeLink).toContain('aria-current="page"');
    expect(inactiveLink).not.toContain('aria-current');
    expectClasses(activeLink, ACTIVE_LINK_CLASSES);
    expectClasses(inactiveLink, INACTIVE_LINK_CLASSES);
  });

  it('marks the panel root as active without activating child routes', async () => {
    const html = await renderSidebar('/admin');
    const activeLink = findOpeningTag(html, 'a', 'href', '/admin');
    const inactiveLink = findOpeningTag(html, 'a', 'href', '/admin/articles');

    expect(activeLink).toContain('aria-current="page"');
    expect(inactiveLink).not.toContain('aria-current');
    expectClasses(activeLink, ACTIVE_LINK_CLASSES);
    expectClasses(inactiveLink, INACTIVE_LINK_CLASSES);
  });

  it('renders an enabled "Medios" link pointing to /admin/media', async () => {
    const html = await renderSidebar('/admin');

    const mediaLink = findOpeningTag(html, 'a', 'href', '/admin/media');
    expect(mediaLink).toContain('href="/admin/media"');
    expect(html).toContain('Medios');
  });

  it('marks /admin/media as active for the media route', async () => {
    const html = await renderSidebar('/admin/media');
    const activeLink = findOpeningTag(html, 'a', 'href', '/admin/media');

    expect(activeLink).toContain('aria-current="page"');
    expectClasses(activeLink, ACTIVE_LINK_CLASSES);
  });

  it('renders an enabled "Perfil" link pointing to /admin/profile', async () => {
    const html = await renderSidebar('/admin');

    const profileLink = findOpeningTag(html, 'a', 'href', '/admin/profile');
    expect(profileLink).toContain('href="/admin/profile"');
    expect(html).toContain('Perfil');
  });

  it('marks /admin/profile as active for the profile route', async () => {
    const html = await renderSidebar('/admin/profile');
    const activeLink = findOpeningTag(html, 'a', 'href', '/admin/profile');
    const inactiveLink = findOpeningTag(html, 'a', 'href', '/admin/media');

    expect(activeLink).toContain('aria-current="page"');
    expect(inactiveLink).not.toContain('aria-current');
    expectClasses(activeLink, ACTIVE_LINK_CLASSES);
    expectClasses(inactiveLink, INACTIVE_LINK_CLASSES);
  });

  it('renders the "Cerrar sesión" control inside the navigation', async () => {
    const html = await renderSidebar('/admin');
    const navigation = findOpeningTag(
      html,
      'nav',
      'aria-label',
      'Secciones del CMS',
    );
    const logoutButton = findOpeningTag(html, 'button', 'type', 'button');

    expect(navigation).toBeDefined();
    expect(logoutButton).toContain('type="button"');
    expect(html).toContain('Cerrar sesión');
    expectClasses(logoutButton, LOGOUT_BUTTON_CLASSES);
  });
});
