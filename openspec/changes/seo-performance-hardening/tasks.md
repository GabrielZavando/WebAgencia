# Tasks

## 1. SEO metadata red tests

- [x] 1.1 Extend `apps/web/tests/validation/e2e/seo.test.ts` to assert on `/` and `/blog`: absolute `og:image` and `twitter:image` pointing to `/og-default.jpg`, `og:image:width=1200`, `og:image:height=630`, `og:image:type=image/jpeg`, non-empty `og:image:alt`, canonical `og:url`, `twitter:card=summary_large_image`, `twitter:title`, and `twitter:description`; add a default-OG assertion for a page without explicit image such as `/contacto`. Verify `seo.test.ts` fails red before implementation.
- [x] 1.2 Update `apps/web/tests/validation/e2e/home-redesign.test.ts` metadata test to expect `og:image` ending in `/og-default.jpg` (instead of the hashed `gabriel.*.webp`) and verify the test fails red before implementation.

## 2. SEO metadata implementation

- [x] 2.1 Create `apps/web/public/og-default.jpg` as a 1200x630 JPEG and verify with `file apps/web/public/og-default.jpg` that dimensions are 1200x630 and type is JPEG.
- [x] 2.2 Update `apps/web/src/components/shared/Head.astro` to default `ogImage` to the absolute `/og-default.jpg` URL, emit `og:image:width`, `og:image:height`, `og:image:type`, `og:image:alt`, always emit `og:url` from `canonicalURL`, remove the `includeOgUrl` opt-in prop, and add `twitter:card=summary_large_image`, `twitter:title`, `twitter:description`, and `twitter:image`. Verify `Head.astro` compiles through the web build.
- [x] 2.3 Update `apps/web/src/layouts/MainLayout.astro` to match `Head.astro` props (remove `includeOgUrl` and forward any image metadata props) and update `apps/web/src/pages/index.astro` to use the default `/og-default.jpg` metadata (remove `getImage`/`gabriel.jpeg` frontmatter and custom OG props). Verify `pnpm --filter @webastro/web build` succeeds.
- [x] 2.4 Run `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/seo.test.ts tests/validation/e2e/home-redesign.test.ts` and verify the SEO metadata assertions are green.

## 3. Duplicate h1 elimination

- [x] 3.1 Tighten heading assertions from `h1:not(.header__logo)` to strict document-level `h1` count = 1 in `seo.test.ts`, `home-redesign.test.ts`, `blog-banner.test.ts`, `blog-latest.test.ts`, and `blog-listing.test.ts`; verify these tests fail red before the Header change.
- [x] 3.2 In `apps/web/src/components/shared/Header.astro`, change only the logo wrapper tags from `<h1 class="header__logo">` / `</h1>` to `<div class="header__logo">` / `</div>`, preserving all classes, attributes, link, and image. Verify the tightened Home/Blog heading tests pass and `.header__logo` visual selectors remain intact.
- [x] 3.3 Run `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/seo.test.ts tests/validation/e2e/home-redesign.test.ts tests/validation/e2e/blog-banner.test.ts tests/validation/e2e/blog-latest.test.ts tests/validation/e2e/blog-listing.test.ts` and verify all pass.

## 4. Performance E2E hardening and verification

- [x] 4.1 Update `apps/web/tests/validation/e2e/performance.test.ts` to use a 15s navigation timeout, abort third-party requests to `fonts.googleapis.com`, `fonts.gstatic.com`, `challenges.cloudflare.com`, and `www.googletagmanager.com` via `page.route`, replace `domContentLoadedStart`/`domContentLoadedEnd` with `domContentLoadedEventStart`/`domContentLoadedEventEnd`, and remove the fake `lcp` field. Verify `performance.test.ts` passes with the hardened readiness check.
- [x] 4.2 Run `pnpm --filter @webastro/web test:validation:static` and `pnpm --filter @webastro/web test:validation:e2e` and verify the full static validation and E2E suites pass, including `hygiene.test.ts` and blog specs.
- [x] 4.3 Inspect `git diff --stat` and verify no forbidden files were modified: BlogBanner, LatestArticle, BlogCta, blog listing rendering, Search logic, article-detail page, Header/Footer styling or typography, API spec/backend, or archived OpenSpec changes.
- [x] 4.4 Run `npx openspec validate --all --strict` and verify it passes with no errors.

## Workflow follow-up

- Archive the change with the native OpenSpec CLI only after review and verification are complete.
