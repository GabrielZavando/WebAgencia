# Proposal

## Why

Public pages lack complete social preview metadata: only Home declares `og:image`, and it uses a portrait WebP, while `/blog` and other public routes emit no `og:image` or `og:url`, and no page emits Twitter card tags. Home and `/blog` also contain two document-level `<h1>` elements because the shared Header logo is wrapped in an `<h1>`; current tests mask this by excluding `.header__logo`. Finally, the performance E2E spec still carries fragile/misleading readiness code (no navigation timeout, no third-party request isolation, invalid navigation timing field names). These gaps weaken SEO/social sharing, leave heading semantics inconsistent for audits, and make the performance check non-deterministic.

## What Changes

- Add a universal 1200x630 JPEG fallback at `apps/web/public/og-default.jpg` and make `Head.astro` default to its absolute URL when no page-specific `ogImage` is passed.
- Emit complete social metadata from `Head.astro`: `og:image:width`, `og:image:height`, `og:image:type`, `og:image:alt`, `og:url` by default, and Twitter card tags (`twitter:card=summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image`).
- Update Home to use the shared 1.91:1 default image instead of generating a portrait WebP from `gabriel.jpeg`.
- Change only the Header logo wrapper tag from `<h1 class="header__logo">` to `<div class="header__logo">`, preserving classes, markup structure, CSS, and visual output.
- Tighten E2E heading assertions from `h1:not(.header__logo)` to a strict document-level `h1` count of 1 across Home and Blog specs.
- Harden `performance.test.ts`: 15s navigation timeout, intercept/abort third-party hosts (`fonts.googleapis.com`, `fonts.gstatic.com`, `challenges.cloudflare.com`, `www.googletagmanager.com`), correct `domContentLoadedEventStart`/`domContentLoadedEventEnd` fields, and remove the misleading fake `lcp` value.
- Add default-OG assertions for pages that do not pass `ogImage` explicitly, and extend `/blog` SEO assertions.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `landing-public`: Complete default social metadata (Open Graph + Twitter) for public pages, replace Home's local-profile-photo OG requirement with the shared 1.91:1 default asset, and move the Home heading requirement from "one content h1 outside the logo" to a strict single document-level h1 with non-heading logo markup.
- `blog-content`: Update the Blog heading requirements so `/blog` exposes exactly one `<h1>` in the document, not merely one outside the shared Header logo.

## Impact

- Affected code: `apps/web/src/components/shared/Head.astro`, `apps/web/src/layouts/MainLayout.astro`, `apps/web/src/pages/index.astro`, `apps/web/src/components/shared/Header.astro` (tag-only logo wrapper), and a new static asset `apps/web/public/og-default.jpg`.
- Affected tests: `apps/web/tests/validation/e2e/seo.test.ts`, `home-redesign.test.ts`, `blog-banner.test.ts`, `blog-latest.test.ts`, `blog-listing.test.ts`, `performance.test.ts`.
- No changes to BlogBanner, LatestArticle, BlogCta, Blog listing rendering, Search logic, article-detail pages, Header/Footer styling or typography, API contracts/backend, or OpenSpec archives.
