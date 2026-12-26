// @vitest-environment node
// Container API render tests need Astro's SSR pipeline: under jsdom, Vitest
// compiles .astro imports as browser stubs ("Astro components cannot be used
// in the browser"). The node environment compiles the real server component.
// These are characterization tests: they freeze the CURRENT markup of the
// shared components touched by the cleanup-web-hygiene-and-dedupe change and
// must stay green through the refactor (design.md, decision D3).
import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer } from 'astro/container';
import ModalMessage from '../../src/components/shared/ModalMessage.astro';
import Header from '../../src/components/shared/Header.astro';
import Footer from '../../src/components/shared/Footer.astro';
import Schema from '../../src/components/shared/Schema.astro';
import { getSystemConfig } from '../../src/utils/config';
import menuData from '../../src/data/menu.json';

const TARGET_MENU = [
  { text: 'Inicio', href: '/' },
  { text: 'Método', href: '/#metodo' },
  { text: 'Planes', href: '/#planes' },
  { text: 'Blog', href: '/blog' },
  { text: 'Contacto', href: '/contacto' },
];

describe('shared components characterization (Container API)', () => {
  it.each(['success', 'error', 'info'] as const)(
    'ModalMessage renders the %s status dialog with its default icon',
    async (type) => {
      const container = await experimental_AstroContainer.create();
      const html = await container.renderToString(ModalMessage, {
        props: {
          type,
          id: `modal-${type}`,
          message: 'Mensaje de estado del envío',
          title: 'Título del mensaje',
        },
      });

      const defaultIcons: Record<string, string> = {
        success: 'check_circle',
        error: 'error',
        info: 'info',
      };

      expect(html).toContain(`id="modal-${type}"`);
      expect(html).toContain('class="modal-message"');
      expect(html).toContain('role="dialog"');
      expect(html).toContain('aria-modal="true"');
      expect(html).toContain(defaultIcons[type]);
      expect(html).toContain('class="modal-message__title"');
      expect(html).toContain('Título del mensaje');
      expect(html).toContain('class="modal-message__text"');
      expect(html).toContain('Mensaje de estado del envío');
      // The "Entendido" button keeps the modal-btn class: it is a behavior
      // hook for ModalMessage's inline script, not a styling class.
      expect(html).toContain('class="modal-btn btn-cta"');
      expect(html).toContain('Entendido');
    },
  );

  it('menu.json exposes the target menu in menuItems and homeMenuItems', () => {
    expect(menuData.menuItems).toEqual(TARGET_MENU);
    expect(menuData.homeMenuItems).toEqual(TARGET_MENU);
  });

  it('Header renders the site header with target nav links from menu.json', async () => {
    const container = await experimental_AstroContainer.create();
    const config = await getSystemConfig();
    const html = await container.renderToString(Header, {
      props: { config },
    });

    expect(html).toContain('<header');
    expect(html).toContain('class="header');
    expect(html).toContain('aria-label="Abrir menú"');
    expect(html).toContain('nav__list');
    for (const item of TARGET_MENU) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.text);
    }
    expect(html).not.toContain('href="/servicios"');
    expect(html).not.toContain('href="/metodologia"');
    expect(html).not.toContain('href="/diagnostico"');
    expect(html).not.toContain('href="/#faq"');
    expect(html).not.toContain('FAQ');
    expect(html).toContain('Sesión de diagnóstico');
    expect(html).toContain('href="/contacto"');
    expect(html).not.toContain('id="theme-toggle"');
    expect(html).not.toContain('theme-switcher');
    expect(html).not.toContain('nav__theme-toggle');
  });

  it('Footer renders the same five-item menu as the Header', async () => {
    const container = await experimental_AstroContainer.create();
    const config = await getSystemConfig();
    const html = await container.renderToString(Footer, {
      props: { config },
    });

    expect(html).toContain('<footer');
    for (const item of TARGET_MENU) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.text);
    }
    expect(html).not.toContain('FAQ');
    expect(html).not.toContain('href="/#faq"');
    expect(html).not.toContain('href="/servicios"');
    expect(html).not.toContain('href="/metodologia"');
    expect(html).not.toContain('href="/diagnostico"');
  });

  it('Schema renders navigation JSON-LD with live destinations only', async () => {
    const container = await experimental_AstroContainer.create();
    const config = await getSystemConfig();
    const html = await container.renderToString(Schema, {
      props: { config },
    });

    for (const item of TARGET_MENU) {
      const expectedUrl = item.href === '/'
        ? config.websiteUrl
        : `${config.websiteUrl}${item.href}`;
      expect(html).toContain(expectedUrl);
      expect(html).toContain(item.text);
    }
    expect(html).not.toContain(`${config.websiteUrl}/#faq`);
    expect(html).not.toContain('FAQ');
    expect(html).not.toContain(`${config.websiteUrl}/servicios`);
    expect(html).not.toContain(`${config.websiteUrl}/metodologia`);
    expect(html).not.toContain(`${config.websiteUrl}/diagnostico`);
  });
});
