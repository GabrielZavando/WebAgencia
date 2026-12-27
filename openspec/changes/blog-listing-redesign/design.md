# Design

## Context

See `proposal.md` — Why and the `blog-content` delta spec in this change.

- `/blog` (`apps/web/src/pages/blog/index.astro`) is SSG and renders posts client-side. `BlogBanner.astro` (`h1` + pill search), `LatestArticle.astro` (featured latest, excluded from the grid), and `FloatingWhatsApp.astro` are already redesigned/out of scope.
- The listing markup lives in `index.astro:12–50` (`.blog-section` → `#blogStatus`, `#noResultsMsg`, `#postsGrid` + 3 `.skeleton-card`), and cards are rendered by `renderPost()` (`index.astro:58–85`). Legacy styles live in `global.css:1157–1384`; tokens are in `global.css:8–37` (`--color-dark #1D0033`, `--color-search-bg #2D0A4A`, `--color-search-border #351451`, `--color-banner-bg #24053D`, `--color-cta #C40062`, `--color-home-aquamarine #01FFE1`, `--color-home-royal-violet #7C09D8`, `--radius-md 16px`).
- `Search.astro:129–257` filters `.post-card` nodes by `data-title` / `data-category`, sets inline `display: flex` / `none`, syncs `?q=`, applies `?category=`, and toggles `#noResultsMsg`. `index.astro:142–151` also applies `?category=` after render. These must remain untouched; `.post-card` must stay a flex column so inline `display: flex` works.
- `formatShortArticleDate()` already exists in `scripts/blog-latest.ts:43–57` (`20 dic 2026`).
- `class-names.ts:150–174` holds literal Tailwind constants for the blog/header redesign; `header-blog-tokens.test.ts` scans every `src/components/blog/*.astro` for raw hex; `blog-legacy-styles.test.ts` bounds legacy blog CSS (required selectors, allowlist, token-only colors, reduced motion); `hygiene.test.ts` rejects dead CSS and unused imports.
- `global.css` has unlayered element rules (`section` padding/text-align ~533–557, `h2`/`p` typography 343–397) that override Tailwind's layered utilities; existing fix pattern is important utilities (e.g. BlogBanner `!text-2xl !font-bold !text-white`) or wrapping content in non-`section` elements.
- Contract fixture has one grid post (`art-web`); desktop/tablet column counts must be asserted from computed grid tracks. `blog.test.ts:148` asserts `.post-card__meta` contains `Gabriel Zavando`; the mock's date is `20 dic 2026`; reference `/contacto` links match `Header.astro:63` and `ClosingCTA.astro:35`.
- Decision inputs: reuse `gabriel.jpeg` (circular, aqua ring); keep author + add date; no new color tokens (aquamarine/royal-violet badge palettes, `text-white/75` muted text); fixed dark surface.

## Goals / Non-Goals

**Goals:**
- Fixed-dark listing page surface matching `reference/blog-lista.png` within the established fixed-dark Header/Blog banner pattern, without modifying `MainLayout`, Header, Footer, typography, or `data-theme` propagation.
- Gallery header with `<h2>Artículos recientes</h2>` + grid-post counter, restyled runtime cards, and static `BlogCta.astro` below the grid.
- Pure, typed helpers in `scripts/blog-listing.ts` extracted from `index.astro`, with existing escaping and date formatting reused.
- Preserve every search/category hook and the full Playwright/Vitest validation suite green, including strict style guards.

**Non-Goals:**
- No changes to `BlogBanner`, `LatestArticle`, `FloatingWhatsApp` (not mounted on `/blog`), Search filtering logic, routes, `blog-fetch.ts`, article-detail page, Header, Footer, Logo, fonts, or `data-theme` mechanism.
- No new color/design tokens, no API/data-model/backend changes, no new dependencies, no new media assets, no React islands.
- No live counter updates during client-side search/category filtering (Search stays untouched).

## Decisions

### D1: Fixed-dark surface via page wrapper in `index.astro`
Wrap the `/blog` slot content in a non-`section` wrapper carrying `flex-1 bg-dark text-white` (Tailwind tokens), and give the inner section container `text-left`/explicit widths. Do not touch `body` backgrounds (theme-aware for other pages) or force `data-theme="dark"` via `MainLayout` `forcedTheme` (that changes body color/header surfaces and affects other pages). Because `section` element rules are unlayered, keep structural layout on inner `<div>`s and use `!` important utilities (existing BlogBanner pattern) on headings/titles where global `h2`/`p` rules would win. Alternative rejected: scoping via `forcedTheme="dark"` (background would be `#111827`, not `#1D0033`, and theme behavior would diverge from fixed-dark Header).

### D2: Gallery header and counter
Add a static header row at the top of the listing container, outside `#postsGrid`: `<h2>` `Artículos recientes` (left, white Montserrat bold) and a `<span id="blogCount">` (right, `font-primary text-sm font-semibold text-home-aquamarine`). `formatArticleCount(n)` returns `1 artículo` for 1 and `${n} artículos` otherwise. `initBlogList()` sets the counter after `grid.innerHTML` from `gridPosts.length` (the same list rendered into the grid, so the featured latest is excluded). The counter stays empty/hidden while loading or on error/empty and does not change when Search hides cards (Search logic untouched). Alternative rejected: counting in `Search.astro` (would modify filtering logic) or counting total posts including featured (inconsistent with the visible grid). Card titles use `<h3>` so the outline is `h1` (banner) → `h2` (section/featured/CTA) → `h3` (cards).

### D3: Extract pure card helpers to `apps/web/src/scripts/blog-listing.ts`
- `renderPostCard(post: BlogPost): string` — escaped HTML using `escapeHtml`, `formatShortArticleDate(post.publishedAt)` for the `<time datetime>` label, category link `/blog?category=…` when category exists, author byline, and CTA `Leer artículo` + `arrow_forward` icon linking to `/blog/${encodeURIComponent(post.slug)}`. Keep hooks: `.post-card.fade-in`, `data-title` (lowercased), `data-category` (lowercased), `.post-card__image`, `.post-card__content`, `.post-card__title` (`<h3><a>`), `.post-card__meta`, `.post-card__category`, `.post-card__excerpt`, plus a new `.post-card__cta` hook for tests. Image keeps `width="800" height="450" loading="lazy" decoding="async"` inside `aspect-video overflow-hidden`.
- `formatArticleCount(count: number): string` — singular/plural label.
- `badgeToneForCategory(category: string): 'aquamarine' | 'royal-violet'` — deterministic hash over category code points modulo 2; returns a palette key, mapped to literal class constants (no dynamic class concatenation).
Alternative rejected: keeping `renderPost` inline in `index.astro` (untestable with Vitest); reusing `renderLatestArticle` (different layout/copy and out of scope).

### D4: Styling via `class-names.ts` + bounded legacy cleanup
Add literal, complete Tailwind constants in `classNames` for listing section/container, header row, title, counter, `.posts-grid` (mobile-first `grid-cols-1 md:grid-cols-2 min-[1200px]:grid-cols-3`, gap ~24px), card (`flex flex-col min-w-0 overflow-hidden rounded-md border border-search-border bg-search-bg shadow-md transition-[box-shadow,border-color] hover:border-home-aquamarine focus-within:border-home-aquamarine motion-reduce:transition-none`), image, content, meta, badge palettes, date, title, excerpt, full-width CTA (`bg-cta text-white rounded-full min-h-10 w-full`), skeleton card and CTA component. Token usage: card surface `--color-search-bg`, border `--color-search-border`, radius `--radius-md`, CTA/links `--color-cta`, title/headline white, excerpt/date `text-white/75`, counter/eyebrow/focus/ring aqua. Badges reuse existing accents: aquamarine palette `bg-home-aquamarine/15 text-home-aquamarine`; royal-violet palette `bg-home-royal-violet/25 text-white` (both AA). Reduce the legacy blog block in `global.css`: remove `.posts-grid`, `.blog-section` padding rules and `.post-card*` card rules once markup carries utilities; keep shared status/empty/error/retry rules (also consumed by `blog-detail.ts:87,125`), `.btn-cta`, and update skeleton rules to fixed-dark surface tokens if retained. Keep `.fade-in` behavior (dynamic cards remain revealed). Update `blog-legacy-styles.test.ts` to match the reduced legacy surface (retain token-only checks, required remaining selectors, reduced-motion guarantee). Alternative rejected: restyling BEM in `global.css` (frontend standard says migrate legacy to Tailwind when touched, and avoids unlayered cascade fights).

### D5: `BlogCta.astro` static component
Create `apps/web/src/components/blog/BlogCta.astro` (no props), mounted after `</section>` of `.blog-section` inside the dark wrapper. Structure: `<section aria-labelledby="blog-cta-title">` with card container `bg-banner-bg border border-search-border rounded-md`, flex column on mobile / row on md+, `text-left`. Portrait uses `astro:assets` `<Image>` on `../../assets/img/gabriel.jpeg`, `alt="Gabriel Zavando en Valparaíso"`, explicit `width`/`height` (square raster target, `aspect-square object-cover rounded-full`), aqua ring (`ring-2 ring-home-aquamarine`), decorative `loading="lazy"`. Copy: eyebrow `VALPARAÍSO · CHILE` (\(U+00B7\) middle dot) in uppercase aquamarine `font-primary text-xs font-semibold tracking-wider`; `<h2 id="blog-cta-title">¿Conversamos sobre tu WhatsApp en 20 minutos?</h2>`; `<a href="/contacto">Agendar Sesión de Diagnóstico</a>` as a pill `bg-cta text-white` with hover brightness and visible aqua focus outline. No raw hex; the component is auto-covered by `header-blog-tokens.test.ts`'s no-hex scan. Alternative rejected: adding props/variants (single static use case, matches `LatestArticle`/`ClosingCTA` static style).

### D6: TDD and test migration
- Unit `apps/web/src/scripts/blog-listing.test.ts`: escaping, `<time datetime>` + `20 dic 2026`, badge omitted when `category` is null, author/date/category meta order, CTA text/href, badge palette determinism for repeated categories, counter singular/plural, heading tags (`h3` title, CTA phrases).
- E2E `apps/web/tests/validation/e2e/blog-listing.test.ts`: header + counter (count excludes featured), dark surface computed color `rgb(29,0,51)` in light/dark theme, card computed surface/border/radius/CTA colors, 1/2/3 column tracks at 375/768/1280, no horizontal overflow at 320/375, AA contrast for card/CTA text, single content `h1`, CTA copy/link/portrait dimensions.
- Update `apps/web/tests/validation/e2e/blog.test.ts`: keep `Gabriel Zavando` assertion and add date assertion for the grid card; P.3 hover/focus still changes border/shadow without geometry change.
- Update `apps/web/tests/validation/blog-legacy-styles.test.ts` for removed/migrated selectors; update `header-blog-tokens.test.ts` only if its required list needs the new component (no new color tokens expected; no-hex scan is automatic); verify `hygiene.test.ts` (dead CSS, unused imports) and keep `blog-latest.test.ts`, `blog-banner.test.ts`, `seo.test.ts`, `home-palette.test.ts` green.
- Document listing and `BlogCta.astro` in `docs/design/design-components.md`.

## Risks / Trade-offs

- [Unlayered global `section`/`h2`/`p` rules override Tailwind utilities] → Keep section layout on inner `div`s, use `!` utilities where element rules conflict (existing BlogBanner pattern), and verify computed colors/font sizes in E2E.
- [Removing legacy card rules breaks `blog-legacy-styles.test.ts` or leaves dead CSS flagged by `hygiene.test.ts`] → Update the legacy test to the reduced scope and remove every orphaned selector in the same task; keep shared status/state rules.
- [Search sets inline `display:flex` on `.post-card`] → Keep `.post-card` as `flex flex-col` with all data/hook attributes; re-run search/category E2E tests unchanged.
- [Fixed-dark listing shows theme-aware status boxes in light theme] → Shared status/state rules are untouched to protect the article-detail page; they remain readable per existing contrast tests.
- [Only one grid post in the contract fixture] → Assert 3-column behavior via computed grid tracks and use unit tests for card content variants; avoid changing fixture counts (would cascade to many E2E assertions).
- [New `BlogCta.astro` is auto-scanned for raw hex] → Use only tokens/utilities in the component.
- [Counter semantics under filtering] → Counter reflects rendered grid posts and does not change while Search hides cards; recorded in spec/design (Search is out of scope).
- [Portrait aspect/crop differs from reference mock] → Explicit approved decision: reuse `gabriel.jpeg` with square object-cover and aqua ring; no new asset.

## Migration Plan

1. Create OpenSpec change artifacts and design docs updates.
2. Write failing unit/E2E tests and update coupled tests first.
3. Add literal constants + `blog-listing.ts`; restructure `index.astro` (wrapper, header/counter, card rendering, skeleton); remove/trim legacy card CSS; update `blog-legacy-styles.test.ts`.
4. Add `BlogCta.astro`, mount it after `.blog-section`, update component docs.
5. Run web unit tests, static validation suite, Playwright validation suite, and `astro build`; verify constraints untouched via `git status`.
6. Rollback: revert the change commit; no data migration or API changes involved.
