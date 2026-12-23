// @vitest-environment node
// Container API render tests need Astro's SSR pipeline: under jsdom, Vitest
// compiles .astro imports as browser stubs ("Astro components cannot be used
// in the browser"). The node environment compiles the real server component.
// These are characterization tests: they freeze the CURRENT markup of the
// shared components touched by the cleanup-web-hygiene-and-dedupe change and
// must stay green through the refactor (design.md, decision D3).
import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer } from 'astro/container';
import ThemeSwitcher from '../../src/components/shared/ThemeSwitcher.astro';
import ModalMessage from '../../src/components/shared/ModalMessage.astro';
import Header from '../../src/components/shared/Header.astro';
import Schema from '../../src/components/shared/Schema.astro';
import { getSystemConfig } from '../../src/utils/config';
import menuData from '../../src/data/menu.json';

const TARGET_MENU = [
  { text: 'Inicio', href: '/' },
  { text: 'Método', href: '/#metodo' },
  { text: 'Planes', href: '/#planes' },
  { text: 'FAQ', href: '/#faq' },
  { text: 'Blog', href: '/blog' },
  { text: 'Contacto', href: '/contacto' },
];

describe('shared components characterization (Container API)', () => {
  it('ThemeSwitcher renders the theme toggle button', async () => {
    const container = await experimental_AstroContainer.create();
    const html = await container.renderToString(ThemeSwitcher);

    expect(html).toContain('id="theme-toggle"');
    expect(html).toContain('class="theme-switcher"');
    expect(html).toContain('aria-label="Cambiar tema"');
    expect(html).toContain('light_mode');
    expect(html).toContain('dark_mode');
  });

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
    expect(html).toContain('class="nav__list"');
    for (const item of TARGET_MENU) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.text);
    }
    expect(html).not.toContain('href="/servicios"');
    expect(html).not.toContain('href="/metodologia"');
    expect(html).not.toContain('href="/diagnostico"');
    // The theme toggle is embedded in the nav list.
    expect(html).toContain('class="nav__theme-toggle"');
  });

  it('Schema renders navigation JSON-LD with live destinations only', async () => {
    const container = await experimental_AstroContainer.create();
    const config = await getSystemConfig();
    const html = await container.renderToString(Schema, {
      props: { config },
    });

    expect(html).toContain(`${config.websiteUrl}/blog`);
    expect(html).toContain(`${config.websiteUrl}/contacto`);
    expect(html).not.toContain(`${config.websiteUrl}/servicios`);
    expect(html).not.toContain(`${config.websiteUrl}/metodologia`);
    expect(html).not.toContain(`${config.websiteUrl}/diagnostico`);
  });
});
