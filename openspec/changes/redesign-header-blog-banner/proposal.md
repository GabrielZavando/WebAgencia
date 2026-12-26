# Proposal

## Why

The shared Header, main menu, and Blog index banner do not yet match the approved `reference/blog.png` visual direction: the Header still uses an underline-style uppercase nav with a theme toggle and no diagnostic CTA, and the Blog index uses a tall 70vh photo overlay instead of the compact dark banner and pill search shown in the reference. Aligning these surfaces now gives the public site one consistent dark Header and a focused Blog entry point without changing blog functionality.

## What Changes

- **BREAKING** Reduce the public menu to the 5 target items in `src/data/menu.json` (`menuItems` and `homeMenuItems`): Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, Contacto `/contacto`. FAQ is removed from the Header menu and Footer menu (the `/#faq` Home anchor remains reachable directly).
- **BREAKING** Update `Footer.astro` so the Footer navigation renders the exact same 5 menu items as the Header (visible Footer structure otherwise unchanged).
- Update `Schema.astro` JSON-LD navigation to derive from the updated 5-item menu.
- Redesign `Header.astro` per `reference/blog.png`: fixed solid `#23053D` background with divider, logo unchanged, mathematically viewport-centered 5-item Menu, and a `Sesión de diagnóstico` CTA linking to `/contacto`. Remove `ThemeSwitcher` from the Header completely. Keep desktop menu breakpoint at `1200px`.
- Add a Blog-index-only banner (used only by `src/pages/blog/index.astro`): compact flat `#24053D` section, centered heading `Bitácora para negocios que nunca cierran.` with `nunca cierran.` in `#FF0181`, no subtitle, and a pill-shaped search control (`#2D0A4A` surface, `#C40062` button) with the magnifying-glass icon inside the `Buscar` button.
- Add a pill search variant to `Search.astro` for the Blog banner while preserving search filtering, `q` URL sync, no-results behavior, and the existing article-detail search.
- Declare/document the new Header and Blog banner tokens and migrate the modified Header/Search/Blog banner markup to Tailwind utility-first.
- Update coupled tests and design documentation; no changes to blog routes, listing fetch/rendering scripts, article-detail banner, `/contacto` form/API, logo asset/markup, or Montserrat/Open Sans type scale.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-public`: 5-item Header/Footer navigation and JSON-LD, FAQ removal from menus with `/#faq` anchor preserved, Header CTA/layout/theme-toggle removal, Footer menu alignment, and updated protected-surface clauses for Blog banner/Footer scope.
- `blog-content`: compact dark Blog index banner with new heading and pill search control; preserved listing, search filtering, routes, and article-detail banner.
- `_design-system`: new shared tokens for Header/Blog banner surfaces and action colors, token reuse rules for accent colors, and preserved typography/contrast/Tailwind requirements.

## Impact

- Affected: `apps/web/src/components/shared/Header.astro`, `Footer.astro`, `Schema.astro`, `Search.astro`, `ThemeSwitcher.astro` (removed from Header), `apps/web/src/pages/blog/index.astro`, `apps/web/src/data/menu.json`, `apps/web/src/styles/global.css`, `apps/web/src/styles/class-names.ts`, a new Blog banner component, design docs (`docs/design/design-tokens.md`, `docs/design/design-components.md`), and web component/validation/E2E tests.
- Preserved: logo asset/markup, Montserrat/Open Sans and type scale, blog routes/listing/fetch scripts, search filtering behavior, article-detail banner, `/contacto` form and API contracts.
- No backend, API spec, or data-model changes.
