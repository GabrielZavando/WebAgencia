# Design

## Context

See `proposal.md` — Why. Current constraints that shape the approach:

- `apps/web` is an Astro static site (`output: 'static'`) built with Tailwind 4 plus legacy BEM rules in `src/styles/global.css`.
- `Header.astro` currently consumes `menu.json.menuItems`, imports `ThemeSwitcher.astro`, renders a transparent fixed bar that switches to white/slate on scroll, uses uppercase `.btn-nav` links with an aqua underline, and initializes mobile/active/scroll-spy behavior on `DOMContentLoaded` and `astro:page-load`. It persists across View Transitions via `transition:persist="header"` and logo `transition:name="site-logo"`.
- `Footer.astro` and `Schema.astro` also read `menuData.menuItems`; `menuItems` and `homeMenuItems` are currently identical 6-item arrays containing FAQ.
- `pages/blog/index.astro` renders the shared `Banner.astro` with `size="half"` (70vh) and a background photo, plus `h1.blog-page-title`, `p.blog-page-subtitle`, and `Search`.
- `Search.astro` is shared by `/blog` and `/blog/[slug]` (`outlined` variant). Its client script filters `.post-card` elements, syncs `q` in the URL, handles `?category=`, and toggles `#noResultsMsg`. The article-detail banner is tested via `#postBanner img` and must stay unchanged.
- Existing validation guards are strict: `hygiene.test.ts` rejects unused component imports and dead classes in `global.css`; `home-palette.test.ts` and `home-radius-tokens.test.ts` freeze existing tokens; `blog-legacy-styles.test.ts` bounds legacy blog selectors; `render.test.ts` contains characterization tests for `Header`, `ThemeSwitcher`, and `Schema`.

## Goals / Non-Goals

**Goals:**
- Implement the approved Header, menu, and Blog index banner design from `reference/blog.png` with exact reference colors, layout, and copy decisions.
- Keep one canonical 5-item menu used identically by Header, Footer, and Schema JSON-LD.
- Keep the Header/Blog banner as fixed-dark surfaces using documented semantic tokens, while preserving theme propagation for the rest of the site.
- Preserve existing logo markup/asset, typography stack/scale, blog routes/listing/fetch/search behavior, article-detail banner, and `/contacto` form/API.
- Keep all existing soft-navigation, active-state, scroll-spy, reveal, and accessibility behavior working.

**Non-Goals:**
- No changes to the blog article-detail page layout/banner, listing cards, blog data fetching/cache, or search filtering logic.
- No changes to `/contacto`, API contracts, backend, sitemap, or Home sections beyond the shared Header/Footer menu surfaces.
- No new external dependencies, fonts, or UI frameworks.
- No redesign of the light/dark theme system beyond removing the Header toggle and documenting fixed-dark Header/Banner tokens.

## Decisions

1. **Add shared semantic tokens; reuse Home accent tokens**
   - Declare in `global.css` `@theme` and document in `docs/design/design-tokens.md`:
     - `--color-header-bg: #23053D`
     - `--color-header-divider: #34194C`
     - `--color-banner-bg: #24053D`
     - `--color-search-bg: #2D0A4A`
     - `--color-search-border: #351451`
     - `--color-cta: #C40062`
     - `--shadow-search-glow` for the search pill’s soft outer glow
   - Reuse existing `--color-home-neon-pink` (`#FF0181`) for the heading accent and active nav highlight where applicable, and `--color-home-aquamarine` (`#01FFE1`) for the search icon / focus accents. This is explicitly allowed by the modified `_design-system` token-scope requirement.
   - Alternative considered: hardcoding hex/Tailwind arbitrary values in components. Rejected by design-system and validation rules.
   - Fixed-dark Header/Blog surfaces use these tokens regardless of `data-theme`; listing/cards remain theme-aware.

2. **Single 5-item menu source for Header, Footer, and Schema**
   - Update both `menuItems` and `homeMenuItems` in `menu.json` to the exact order: Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, Contacto `/contacto`.
   - `Header.astro`, `Footer.astro`, and `Schema.astro` keep consuming `menuItems`; all three automatically share the same 5 items.
   - FAQ is removed from Header and Footer menus. The Home FAQ section (`Faq.astro` `id="faq"`) and the `/#faq` anchor remain reachable via `MainLayout.astro` anchor handling; Header scroll-spy simply stops monitoring `#faq` because it derives targets from menu hrefs.
   - Alternative considered: a separate `footerMenuItems`. Rejected by explicit decision that Footer menu must match Header exactly.

3. **Migrate Header and Search/Blog banner to Tailwind utility-first with typed constants**
   - New/modified UI uses Tailwind utilities via `src/styles/class-names.ts` (`as const satisfies Record<string, string>`), avoiding dynamic class concatenation.
   - Retain non-styling behavior/test hooks required by scripts and tests: `.header`, `.nav-toggle`, `.hamburger`, `.nav`, `.nav__list`, `.nav__item`, `.btn-nav`, `.active`, `.scrolled` (if still used), `.global-search-form`, `.global-search-input`, `.search-btn`, `.search-container`, `.blog-page-title`, `#theme-toggle` removed.
   - Remove obsolete Header/nav/theme-toggle BEM rules from `global.css` once no consumer exists so `hygiene.test.ts` dead-CSS guard stays green. Keep `Banner.astro` and Blog listing legacy CSS unchanged for article-detail/listing tests.

4. **Header layout and behavior**
   - Fixed Header with solid `bg-header-bg`, 1px bottom divider `border-header-divider`, and compact height (~78px desktop, content-driven with unchanged logo size). Remove the transparent-to-white/dark `.scrolled` visual switch; Header stays dark in both themes.
   - Use a 3-column CSS grid (`1fr auto 1fr`) in the container so nav is mathematically centered in the viewport regardless of logo/CTA width. Logo remains left and identical markup/asset; right column holds the CTA with `justify-self-end`.
   - CTA text `Sesión de diagnóstico` linking to `/contacto`, pill shape with `--color-cta` background and white text; no icon.
   - Remove `ThemeSwitcher` import/render and delete `ThemeSwitcher.astro` plus its `render.test.ts` coverage; `utils/theme.ts` has no other consumers and may be removed (theme bootstrap stays in `Head.astro` inline script).
   - Desktop breakpoint stays `1200px`. Below it, mobile drawer keeps the 5 links and includes the diagnostic CTA; the top bar shows logo + hamburger only to avoid overflow at 320/375px.
   - Preserve `transition:persist="header"`, `transition:name="site-logo"`, entrance animation, `.active` class for tests, active-path matching, home scroll-spy for `/`, `#metodo`, `#planes`, and cleanup on `astro:before-preparation`.
   - Keep nav item typography title-case, Montserrat, existing `--text-sm`/`--text-base` scale, active color accent; remove uppercase underline legacy styling.

5. **Blog-index-only compact banner component**
   - Add `src/components/blog/BlogBanner.astro` used only by `pages/blog/index.astro`; leave `Banner.astro` and `pages/blog/[slug].astro` untouched.
   - Structure: section with flat `bg-banner-bg`, compact top padding clearing the fixed header (standard Tailwind spacing utilities, e.g. `pt-28 pb-10 md:pt-32 md:pb-12`), `h1#blog-banner-title.blog-page-title.fade-in` containing `Bitácora para negocios que nunca cierran.` with the `nunca cierran.` span in `text-home-neon-pink`, no subtitle, and `Search` with `variant="pill"` and placeholder `Busca por tema, rubro o palabra clave…`.
   - No background image, no 70vh height, no default Banner CTA. Keep one content `<h1>` and fade-in reveal so existing `.blog-page-title` opacity and SEO h1 tests stay valid.
   - Alternative considered: adding a variant to shared `Banner.astro`. Rejected because the shared banner serves article detail with image/cover behavior; a dedicated component isolates risk.

6. **Pill variant in `Search.astro`**
   - Extend props with `variant?: 'default' | 'pill'` (default `'default'`) and keep `placeholder`, `actionUrl`, `outlined` compatible.
   - Pill variant markup keeps `.global-search-form` / `.global-search-input` / `type="submit"` / `name="q"` / action `/blog`, adds `role="search"` and accessible labels, renders one pill container with `bg-search-bg`, border token, full radius, soft glow, transparent input, and an embedded pill `Buscar` button (`bg-cta`) with a Material Symbols magnifier inside the button (decorative `aria-hidden="true"`). Input has no icon.
   - Default/outlined variant behavior for article-detail search remains unchanged.
   - Existing Search script is preserved: same selectors, `q`/`category` URL handling, card filtering, no-results toggling, and initialization on `page-load`/`DOMContentLoaded`. No behavior changes to filtering.

7. **TDD and test migration**
   - Write/update failing tests first: `render.test.ts` (5-item menu in `menuItems`/`homeMenuItems`, Header CTA/no theme toggle, Footer/Schema 5 items), `site-menu.test.ts` (5 links/texts, no FAQ, CTA, FAQ anchor reachability, active states), `home-redesign.test.ts` (remove FAQ menu assertion, keep FAQ section/keyboard), new/updated E2E coverage for Header colors/centering/CTA and Blog banner/search pill/icon placement, preserving existing blog/SEO tests.
   - Remove `ThemeSwitcher` render test and verify safe deletion of unused imports; update `docs/design/design-components.md` (Header/Footer/Search/Banner/ThemeSwitcher sections) and `docs/design/design-tokens.md`.
   - Run `pnpm -F @webastro/web test`, static validation suite, Playwright validation suite, and `astro build` before archiving.

## Risks / Trade-offs

- **Fixed Header overlaps banner/Home content** → Keep banner/content top padding greater than Header height and verify at 320/375/1200px; HomeHero already uses `pt-20`; verify no heading is hidden behind the fixed bar.
- **Removing ThemeSwitcher removes the only theme UI** → Explicit user decision; theme bootstrap via `Head.astro` + `data-theme` remains, and spec now avoids requiring a toggle. No theme toggle is reintroduced elsewhere.
- **Footer menu changes** → Footer loses FAQ link by explicit decision; Footer layout/styles remain unchanged and shared `menuItems` keeps Header/Footer/Schema consistent.
- **Header/Search migration to Tailwind could orphan legacy CSS or break JS hooks** → Preserve selector hooks, remove orphan rules, and rely on `hygiene.test.ts`, `blog-legacy-styles.test.ts`, and E2E link selectors.
- **Search filtering regression** → Keep `.global-search-form`, `.global-search-input`, `.post-card`, `#noResultsMsg`, `q`/`category` handling untouched; add/modify tests before styling changes.
- **Blog-banner scope leak to article detail** → Dedicated `BlogBanner.astro`; verify `#postBanner img` detail tests remain green.
- **Strict validation** → Run `npx openspec validate --all --strict` after artifact creation and again before archive.
- **`home-palette.test.ts` / `home-radius-tokens.test.ts` drift** → Add new tokens without renaming/removing existing tokens; document new tokens and avoid forbidden radius token names.

## Migration Plan

1. Update OpenSpec artifacts (this change) and docs design contracts.
2. Add/update failing tests for menu, Header, Footer, Schema, Blog banner, Search pill, and regressions.
3. Add tokens + class constants; update menu data; migrate Header (and remove ThemeSwitcher); update Footer/Schema; add BlogBanner and Search pill variant; wire `/blog` index.
4. Remove obsolete Header/nav/theme CSS and dead files; update docs.
5. Run web unit tests, static validation, Playwright validation, and static build; then validate/verify and archive via OpenSpec CLI.
6. Rollback: revert the change commit(s); no data migration or API changes involved.
