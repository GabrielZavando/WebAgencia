# Design

## Context

See `proposal.md` for motivation. Current metadata is produced by `apps/web/src/components/shared/Head.astro` and forwarded from `MainLayout.astro`; `index.astro` is the only page that passes a custom image (an Astro-generated WebP from `gabriel.jpeg`). The shared Header wraps its logo link in an `<h1>` (`apps/web/src/components/shared/Header.astro`), while Home and `/blog` render their own content `<h1>`. CSS for the logo is class-based (`.header__logo`, `.header__logo a`, `.header__logo a .logo`), not tag-based. `performance.test.ts` already uses `domcontentloaded`, but logs non-standard navigation timing fields and does not isolate third-party requests.

## Goals / Non-Goals

**Goals:**
- One predictable 1200x630 JPEG social preview fallback for every public page.
- Complete Open Graph plus Twitter Card metadata emitted by the shared Head.
- Exactly one document-level `<h1>` on Home and `/blog`, without visual or CSS changes to the Header logo.
- Deterministic performance E2E readiness check with an explicit timeout and blocked third-party hosts.
- Strict heading assertions in all coupled E2E tests.

**Non-Goals:**
- Visual redesign, typography, palette, radius, or layout changes.
- Changing BlogBanner, LatestArticle, BlogCta, listing rendering, Search logic, or article-detail behavior.
- Adding dynamic per-article `og:image` metadata (article detail continues to use the default fallback through the shared Head).
- Adding real Lighthouse execution or production Turnstile/font-loading changes.
- Backend/API contract changes or OpenSpec archive operations.
- `_design-system` spec changes: the tag-only Header fix preserves all existing design/accessibility/visual requirements.

## Decisions

1. **Universal fallback asset at `apps/web/public/og-default.jpg` (1200x630 JPEG).**
   Rationale: a stable public URL avoids hashed asset names and Astro image processing, gives predictable dimensions for social crawlers, and works for pages that never pass an image. Home switches to this same asset for consistent 1.91:1 previews. Alternative: keep the Astro-processed portrait WebP — rejected because it upscales a 896x1120 source and WebP support is less consistent across social crawlers.

2. **`Head.astro` owns all metadata defaults and emission.**
   Rationale: every public page already renders through `MainLayout` → `Head`, so defaults guarantee coverage for `/blog`, `/contacto`, legal pages, and 404 without touching their page files. Defaults:
   - `ogImage = new URL('/og-default.jpg', siteBase).toString()`
   - `og:image`, `og:image:width=1200`, `og:image:height=630`, `og:image:type=image/jpeg`, `og:image:alt`
   - `og:url = canonicalURL` emitted unconditionally; remove the opt-in `includeOgUrl` prop from Head/MainLayout and its use in `index.astro`
   - `twitter:card=summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image` derived from the same OG title/description/image values.
   `index.astro` drops the `getImage`/`gabriel.jpeg` frontmatter and renders `<MainLayout>` without custom OG props.

3. **Header logo wrapper changes tag only: `h1` → `div`.**
   Rationale: removes the duplicate document-level heading while preserving the `.header__logo` class, `transition:name`, link, image, styles, and accessible name. CSS selectors and existing tests use `.header__logo` rather than `h1.header__logo`. Alternative: demote HomeHero/BlogBanner content headings to `<h2>` — rejected because it breaks content semantics and existing content-heading assertions; BlogBanner is also out of scope.

4. **Tests assert document-level single `<h1>`.**
   Replace `h1:not(.header__logo)` with strict `h1` count = 1 in `seo.test.ts`, `home-redesign.test.ts`, `blog-banner.test.ts`, `blog-latest.test.ts`, `blog-listing.test.ts`. This makes the masking selector impossible to regress.

5. **Performance E2E hardening stays test-only.**
   `performance.test.ts` keeps `waitUntil: 'domcontentloaded'` and adds `timeout: 15_000`; routes abort requests to `fonts.googleapis.com`, `fonts.gstatic.com`, `challenges.cloudflare.com`, and `www.googletagmanager.com` so readiness does not depend on external services; uses `domContentLoadedEventStart`/`domContentLoadedEventEnd`; removes the misleading `lcp` field rather than adding a flaky custom PerformanceObserver in this scope. Alternative: real LCP/CLS/TBT observers — deferred because budget calibration is environment-sensitive and outside this hardening.

## Risks / Trade-offs

- [Changing Home OG image changes the URL asserted by `home-redesign.test.ts`] → Update the test to expect `/og-default.jpg` and verify built metadata in `seo.test.ts`.
- [New binary asset could be wrong dimensions or format] → Verify with `file`/image metadata that it is a 1200x630 JPEG during implementation.
- [Removing `includeOgUrl` could break callers] → Search for all `includeOgUrl` references and update `index.astro`, `MainLayout.astro`, `Head.astro`; no other pages pass it.
- [Aborting third-party hosts in E2E masks third-party outage behavior] → Acceptable because this spec measures static document readiness; fonts/Turnstile/GTM remain covered by their own functional tests and production behavior is unchanged.
- [Header logo no longer contributes a heading landmark] → Each page keeps its own descriptive `<h1>`; the logo link remains accessible via its image alt and `/` href.
- [Social platforms cache previews] → New metadata takes effect on next crawl/rebuild; no code-level mitigation needed.

## Migration Plan

Static site rebuild only: deploy the new asset and code, rebuild `apps/web`. No data migration or API changes. Rollback reverts the change's files and rebuilds; no persistent state is affected.
