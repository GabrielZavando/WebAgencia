# Tasks

## 1. Pure latest-article helpers (TDD)

- [x] 1.1 Add a failing Vitest suite `apps/web/src/scripts/blog-latest.test.ts` covering `selectLatestPost` (published-only filter, `publishedAt` descending order, legacy fallback dates, deterministic tie-break, empty list), `formatShortArticleDate` (`20 dic 2026` output and invalid input), and `renderLatestArticle` (escaped title/excerpt, `<h2>` title link, category badge omitted when null, cover fallback to the default banner, CTA href `/blog/<encoded-slug>`). Verify with `pnpm --filter @webastro/web exec vitest run src/scripts/blog-latest.test.ts` that it fails for the expected missing-module reasons.
- [x] 1.2 Implement `apps/web/src/scripts/blog-latest.ts` with fully typed pure helpers (`selectLatestPost`, `formatShortArticleDate`, `renderLatestArticle`) reusing `escapeHtml`, then verify `pnpm --filter @webastro/web exec vitest run src/scripts/blog-latest.test.ts` passes.

## 2. Deterministic fixture and E2E expectations (red)

- [x] 2.1 Update `apps/web/tests/validation/e2e/fixtures/contract-api-server.mjs` to use fixed dates so `art-seo` (`published_at: 2026-12-10T10:00:00.000Z`) is deterministically latest and `art-web` keeps `published_at: null` with a fixed older `created_at` (`2026-12-01T10:00:00.000Z`) plus a distinct cover/category; verify by starting the fixture response or asserting the served `/api/v1/articles` JSON order/dates.
- [x] 2.2 Add a failing Playwright spec `apps/web/tests/validation/e2e/blog-latest.test.ts` covering: featured section renders the latest article with title `<h2>`, category badge (hidden when missing), short date, excerpt, cover/fallback, CTA href; latest slug is absent from `#postsGrid`; single page `<h1>`; `q`/`category` active hides the section and clearing filters restores it; skeleton loading then content; empty/error hide the section and retry restores it; cached reload makes no extra `/api/v1/articles?limit=100` request; soft navigation back to `/blog` renders one featured section; 320px/375px no horizontal overflow with stacked layout; keyboard-focusable links with visible focus and AA contrast. Verify with `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/blog-latest.test.ts` that it fails before implementation.
- [x] 2.3 Update coupled expectations in `apps/web/tests/validation/e2e/blog.test.ts` and `apps/web/tests/validation/e2e/blog-banner.test.ts` for grid exclusion and featured-section hiding under active filters (including no-results coherence when the filtered category only existed on the featured article), and check `client-navigation.test.ts` / `seo.test.ts` expectations; verify these specs fail only on the not-yet-implemented featured behavior before task 3.

## 3. Featured component, wiring, filtering, and docs

- [x] 3.1 Add complete literal `classNames` constants for the featured section (container, card, image, content, meta, badge, date, title, excerpt, CTA, skeleton) in `apps/web/src/styles/class-names.ts` using only existing tokens per design D5; verify `pnpm --filter @webastro/web exec tsc --noEmit` or the project's type check accepts the file.
- [x] 3.2 Create `apps/web/src/components/blog/LatestArticle.astro` with the accessible shell, skeleton state, `data-banner-src` fallback image URL, and module script consuming `blog:posts-loaded` / `blog:posts-failed` / `blog:filters-changed` plus URL filter checks; use no raw hex, no new `global.css` BEM rules, and no unused imports. Verify static guards with `pnpm --filter @webastro/web exec vitest run tests/components/hygiene.test.ts tests/validation/header-blog-tokens.test.ts tests/validation/blog-legacy-styles.test.ts`.
- [x] 3.3 Wire `apps/web/src/pages/blog/index.astro` to render `<LatestArticle />` below `<BlogBanner />`, compute latest with `selectLatestPost`, exclude that slug from the grid, and dispatch posts-loaded/failed events after load; update `apps/web/src/components/shared/Search.astro` to dispatch `blog:filters-changed` from its filter paths without changing filtering behavior. Verify `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/blog-latest.test.ts` passes.
- [x] 3.4 Document `LatestArticle.astro` in `docs/design/design-components.md` (purpose, props/data flow, states, responsive layout, a11y, usage only on `/index`). Verify the entry exists and `pnpm --filter @webastro/web exec vitest run tests/validation/anti-drift.test.ts tests/validation/header-blog-tokens.test.ts` passes.
- [x] 3.5 Run the updated coupled E2E suites and verify green: `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/blog.test.ts tests/validation/e2e/blog-banner.test.ts tests/validation/e2e/blog-latest.test.ts tests/validation/e2e/client-navigation.test.ts tests/validation/e2e/seo.test.ts`.

## 4. Integration verification

- [x] 4.1 Run all web unit and static validation suites (`pnpm --filter @webastro/web test` and `pnpm --filter @webastro/web run test:validation:static`) and verify they pass.
- [x] 4.2 Run the full E2E validation suite (`pnpm --filter @webastro/web run test:validation:e2e`) and verify build, blog performance, and all E2E tests pass.
- [x] 4.3 Verify no backend/API/data-model files changed (`git status --short`) and validate change artifacts (`npx openspec validate blog-latest-article-section --strict` and `npx openspec validate --all --strict`) pass.

## Workflow follow-up

- Run `/verify blog-latest-article-section` after implementation.
- Run `/adversarial-review` before archive.
- Archive with `pnpm exec openspec archive blog-latest-article-section --yes` once review passes.
