# Proposal

## Why

The Blog index still renders the legacy card grid on a theme-dependent page background, so the listing sits outside the approved fixed-dark visual language already adopted by the Header, Blog banner, and LatestArticle section (`reference/blog-lista.png`). Redesigning the grid and adding the closing CTA below it gives the archive a coherent, readable, brand-consistent presentation while preserving every existing fetch, search, and navigation behavior.

## What Changes

- Wrap the listing and new CTA in a fixed dark surface (`--color-dark`, white text), theme-independent like the Header and Blog banner.
- Add a section header row inside the listing: `<h2>Artículos recientes</h2>` on the left and an aquamarine counter (`N artículos`, singular `1 artículo`) on the right, counted from grid posts excluding the featured latest article and placed outside `#postsGrid`.
- Restyle runtime post cards to match `reference/blog-lista.png`: `--color-search-bg` surface, `--color-search-border` 1px border, `--radius-md`, 16:9 cover, meta row with category badge (left) and author + publication date (right, using the existing `formatShortArticleDate` format), white bold title, `white/75` excerpt, and a full-width pill `Leer artículo →` CTA using `--color-cta`.
- Badge system reuses existing brand accents (`--color-home-aquamarine` and `--color-home-royal-violet`) with tinted backgrounds and AA-legible text, assigned deterministically from the category name (no new color tokens).
- Extract `renderPost` from `index.astro` into typed helpers in `apps/web/src/scripts/blog-listing.ts` (`renderPostCard`, `formatArticleCount`, `badgeToneForCategory`) with escaping preserved.
- Add a static `apps/web/src/components/blog/BlogCta.astro` below `.blog-section`: `--color-banner-bg` card, `--color-search-border`, `--radius-md`, circular `gabriel.jpeg` with aqua ring, eyebrow `VALPARAÍSO · CHILE`, `<h2>¿Conversamos sobre tu WhatsApp en 20 minutos?</h2>`, and a pill `Agendar Sesión de Diagnóstico` button (`--color-cta`) linking to `/contacto`.
- Update design documentation (`docs/design/design-components.md`) and coupled tests; add unit and E2E coverage for the redesign.
- Preserved untouched: BlogBanner, LatestArticle, FloatingWhatsApp, Search filtering logic and hooks, blog routes, fetch/cache scripts, `?category=` handling, article-detail page, Header, Logo, typography, Footer.
- No API contract, data model, or backend changes; no new dependencies or color tokens.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `blog-content`: the `/blog` listing gains the fixed-dark page surface, gallery header with article counter, restyled card metadata/layout/CTA, deterministic category badge styling, and the closing diagnostic CTA section, while preserving existing fetching, cache, search/category filtering, state, responsive, and accessibility behavior.

## Impact

- Affected code: `apps/web/src/pages/blog/index.astro`, new `apps/web/src/components/blog/BlogCta.astro`, new `apps/web/src/scripts/blog-listing.ts`, `apps/web/src/styles/class-names.ts`, `apps/web/src/styles/global.css` (blog legacy rules only), `docs/design/design-components.md`, and web tests (`apps/web/tests/validation/e2e/blog.test.ts`, `blog-legacy-styles.test.ts`, `header-blog-tokens.test.ts`, new `blog-listing.test.ts` files).
- Assets: reuses existing `apps/web/src/assets/img/gabriel.jpeg`; no new media.
- Unchanged: `BlogBanner`, `LatestArticle`, `Search.astro` filtering behavior, `blog-fetch.ts`, routes, article detail, Header/Footer, tokens, dependencies, API, and data model.
