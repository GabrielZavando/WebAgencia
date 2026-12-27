# Proposal

## Why

The Blog index currently shows only a uniform card grid, so the most recent article has no visual priority and the index does not match the approved design in `reference/blog-section.png`. Featuring the latest published article directly below the banner gives readers an immediate entry point and keeps the existing search/category grid focused on the rest of the archive.

## What Changes

- Add a featured "latest published article" section directly below `BlogBanner` on `/blog`, matching `reference/blog-section.png`: split image/content card on desktop, stacked card on mobile, category badge, short publication date, title, excerpt, and a pill `Leer artículo` CTA.
- Select the latest article by sorting published posts by `published_at` descending (with the existing `created_at`/`updated_at` fallback already mapped to `BlogPost.publishedAt`), in a pure helper shared by the component and tests.
- Remove the selected latest article from the main `.posts-grid` so it is not duplicated, and hide the featured section while `q` or `category` filters are active so the filtered grid and no-results state stay coherent.
- Keep the loading skeleton, empty, error/retry, cache, and client-side navigation behavior coordinated with the existing blog listing; use `banner-blog.jpg` when the selected article has no cover.
- Reuse existing design tokens and Tailwind utility-first classes (no new `global.css` BEM rules, no raw hex literals), preserve the single page `<h1>`, and meet WCAG AA.
- Update coupled E2E tests (`blog.test.ts`, `blog-banner.test.ts`, contract fixture) and add focused unit/E2E coverage, design component documentation, and a `blog-content` spec delta.
- No API contract, data model, or backend changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `blog-content`: adds the latest-article featured section behavior for `/blog` (selection by `published_at`, grid exclusion, filter interaction, states, responsive/a11y) while preserving the existing listing, cache, search/category filtering, article-detail routes, and sitemap requirements.

## Impact

- Affected code: new `apps/web/src/components/blog/LatestArticle.astro`, new `apps/web/src/scripts/blog-latest.ts`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/components/shared/Search.astro` (filter-state event dispatch only), `apps/web/src/styles/class-names.ts`, `docs/design/design-components.md`, and web tests/fixtures (`apps/web/tests/validation/e2e/blog.test.ts`, `blog-banner.test.ts`, new `blog-latest.test.ts`, `fixtures/contract-api-server.mjs`, new unit tests for the helper).
- Preserved: `BlogBanner`, `Search` filtering semantics, blog fetch/cache contract (`/api/v1/articles?limit=100`, `blog_posts_cache`), article-detail banner/content, sitemap, Header/Footer, and design tokens.
- No backend, `docs/api-spec.yml`, or `docs/data-model.md` changes; no new dependencies.
