# Tasks

## 1. Red tests — menu, Header, Footer, Schema, Blog banner/search

- [x] 1.1 Update `apps/web/tests/components/render.test.ts` to expect the 5-item menu (`Inicio`, `Método`, `Planes`, `Blog`, `Contacto`) in `menuItems` and `homeMenuItems`, Header rendering the 5 links plus `Sesión de diagnóstico` CTA → `/contacto` and no FAQ/theme toggle, Footer rendering the same 5 items, and Schema JSON-LD listing those 5 destinations without FAQ; remove the `ThemeSwitcher` characterization test; run `pnpm -F @webastro/web test tests/components/render.test.ts` and verify it fails before implementation.
- [x] 1.2 Update `apps/web/tests/validation/e2e/site-menu.test.ts` and `apps/web/tests/validation/e2e/home-redesign.test.ts` to assert the 5-item Header/Footer menus, no FAQ menu item, `/#faq` still reachable, `Sesión de diagnóstico` CTA to `/contacto`, Header fixed `#23053D` background with bottom divider, viewport-centered nav, no theme toggle, and mobile usability at 320/375px; run the targeted Playwright validation tests and verify red against current behavior.
- [x] 1.3 Add/update Blog banner tests (e.g. `apps/web/tests/validation/e2e/blog-banner.test.ts` plus existing `blog.test.ts`/`seo.test.ts`) asserting heading `Bitácora para negocios que nunca cierran.`, `nunca cierran.` in `#FF0181`, no subtitle, flat `#24053D` background without photo/70vh height, pill search placeholder `Busca por tema, rubro o palabra clave…`, `#2D0A4A` pill and `#C40062` `Buscar` button, magnifier icon inside the button and not inside the input, preserved filtering/category/no-results behavior, one content h1, and unchanged article-detail banner; verify tests fail before implementation.

## 2. Design tokens and token docs

- [x] 2.1 Add a failing static validation test (e.g. `apps/web/tests/validation/header-blog-tokens.test.ts`) asserting the new Header/Blog banner tokens are declared in `src/styles/global.css`, documented in `docs/design/design-tokens.md`, and that the redesigned components contain no raw hex color literals; run `pnpm -F @webastro/web test tests/validation/header-blog-tokens.test.ts` and verify red.
- [x] 2.2 Add the semantic tokens to `global.css` `@theme` (`--color-header-bg: #23053D`, `--color-header-divider: #34194C`, `--color-banner-bg: #24053D`, `--color-search-bg: #2D0A4A`, `--color-search-border: #351451`, `--color-cta: #C40062`, and documented search glow shadow) and document them in `docs/design/design-tokens.md` including the allowed reuse of Neon Pink/Aquamarine accents; verify the token test and `home-palette.test.ts`/`home-radius-tokens.test.ts` pass.

## 3. Canonical 5-item menu for Header, Footer, and Schema

- [x] 3.1 Update `apps/web/src/data/menu.json` so both `menuItems` and `homeMenuItems` contain exactly Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, Contacto `/contacto`; keep FAQ removed while `Faq.astro` `id="faq"` and `/#faq` navigation remain intact; verify menu/render tests pass for menu data and that Footer/Schema consume the same 5-item source.

## 4. Header redesign

- [x] 4.1 Implement the Header redesign in `Header.astro` and `class-names.ts`: fixed solid `bg-header-bg` with divider, 3-column grid with viewport-centered 5-item nav, title-case Montserrat nav styling with active/focus states, `Sesión de diagnóstico` pill CTA → `/contacto`, mobile drawer with the same links + CTA, remove ThemeSwitcher import/render, delete `ThemeSwitcher.astro` and unused theme util if no consumers remain, preserve logo markup/asset, transition hooks, soft-navigation active state, and home scroll-spy for `/`, `#metodo`, `#planes`; remove obsolete Header/nav/theme-toggle BEM rules from `global.css`; verify `render.test.ts`, `hygiene.test.ts`, and targeted Header/E2E navigation tests pass.
- [x] 4.2 Update `docs/design/design-components.md` for the Header, Footer, and removed ThemeSwitcher contracts; verify the documentation matches the implemented behavior and no stale theme-toggle or FAQ menu references remain in Header/Footer docs.

## 5. Blog index banner and pill search

- [x] 5.1 Create `apps/web/src/components/blog/BlogBanner.astro` using typed Tailwind constants and wire it into `apps/web/src/pages/blog/index.astro`: compact flat `bg-banner-bg`, centered h1 `Bitácora para negocios que nunca cierran.` with `nunca cierran.` accent, no subtitle, no image/70vh, single content h1 and preserved `.blog-page-title` fade-in; keep `Banner.astro` and `blog/[slug].astro` untouched; verify Blog banner tests and existing `blog.test.ts`/`seo.test.ts` article-banner assertions pass.
- [x] 5.2 Add the pill variant to `Search.astro` (`variant?: 'default' | 'pill'`) used by the Blog banner: `#2D0A4A` pill surface with documented border/glow, transparent input, embedded `#C40062` `Buscar` button with the Material Symbols magnifier inside the button (not input), placeholder `Busca por tema, rubro o palabra clave…`, accessible search landmark/labels/focus, and active state icon accents; preserve `.global-search-form`/`.global-search-input` selectors, form action `/blog`, input name `q`, URL `q`/category handling, card filtering, no-results behavior, and the article-detail default/outlined search HTML; verify search/banner E2E tests and existing blog behavior tests pass.
- [x] 5.3 Update `docs/design/design-components.md` for `BlogBanner.astro`, the Search pill variant, and the preserved default `Search`/`Banner` behavior; verify the docs cover props/states/accessibility and no stale `h1`/subtitle descriptions remain.

## 6. Integration verification

- [x] 6.1 Run the full web unit and static validation suites (`pnpm -F @webastro/web test` and `pnpm -F @webastro/web test:validation:static`) and verify all tests pass, including hygiene/dead-CSS guards and token tests.
- [x] 6.2 Run the Playwright validation suite and static build (`pnpm -F @webastro/web test:validation:e2e` and `pnpm -F @webastro/web build`) and verify all Header, menu, Blog banner, search, soft-navigation, and article-detail tests pass.
- [x] 6.3 Run `npx openspec validate --all --strict` and verify the change and all specs validate with no warnings or errors.

## Workflow follow-up

- Run `/verify redesign-header-blog-banner` against the updated scenarios; when satisfied, archive with the native CLI: `pnpm exec openspec archive redesign-header-blog-banner --yes`. Do not hand-edit main specs.
