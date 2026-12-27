# Design

## Context

See `proposal.md` - Why and the `blog-content` delta spec in this change.

- `/blog` (`apps/web/src/pages/blog/index.astro`) is statically built and loads posts client-side. `fetchBlogPosts()` (`apps/web/src/scripts/blog-fetch.ts`) serves `blog_posts_cache` from `sessionStorage` (5 min) or fetches `GET /api/v1/articles?limit=100` + `/api/v1/categories`, mapping to `BlogPost` (with `publishedAt = published_at || created_at || updated_at` and `published = status === 'published'`).
- The public API orders articles by `created_at desc` (`apps/api/src/articles/articles.repository.ts`), not `published_at`, so "first array item" is not a correct definition of latest published.
- `Search.astro` filters `.post-card` nodes by `data-title` / `data-category`, toggles `#noResultsMsg`, and syncs `?q=`; `?category=` is applied after grid render.
- Existing E2E contract fixture `apps/web/tests/validation/e2e/fixtures/contract-api-server.mjs` has dynamic `iso()` dates and returns `art-seo` (`published_at` fixed `2026-12-10`) before `art-web` (`published_at: null`, `created_at = iso(7)`), which is not deterministic against today's date.
- Existing tests that constrain the area: `blog.test.ts`, `blog-banner.test.ts`, `client-navigation.test.ts`, `seo.test.ts` (single `<h1>`), `header-blog-tokens.test.ts` (no hex in `src/components/blog/*.astro`), `blog-legacy-styles.test.ts` (blog BEM allowlist in `global.css`), `hygiene.test.ts`, `hostinger-compat.test.ts` (static output).
- Design constraints: Tailwind utility-first via `src/styles/class-names.ts` constants; no new BEM in `global.css`; no raw hex; single content `<h1>` (banner); existing tokens only; reduced-motion respected.

## Goals / Non-Goals

**Goals:**
- Deterministic client-side selection of the latest published article by `publishedAt` descending.
- A self-contained `LatestArticle.astro` component matching `reference/blog-section.png`, fed from the existing single fetch.
- Grid exclusion, filter hiding, loading/empty/error/cache/soft-nav coordination, responsive and AA-accessible markup.
- Deterministic E2E fixture and green contract/validation suites.

**Non-Goals:**
- No backend/API contract change (no new query parameter, no `published_at` server ordering).
- No redesign of `BlogBanner`, grid card visuals, Search styling, or article-detail pages.
- No new design tokens, fonts, dependencies, or React islands.
- No changes to `blog_posts_cache` format or fetch counts.

## Decisions

### D1: Latest selection is a pure helper sorting published posts by `publishedAt`
Add `apps/web/src/scripts/blog-latest.ts` with typed pure functions:
- `selectLatestPost(posts: readonly BlogPost[]): BlogPost | null` - filter `post.published`, parse `publishedAt` with `Date.parse`, sort descending, tie-break by `slug.localeCompare` for determinism, return first.
- `formatShortArticleDate(iso: string): string` - `toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })` with trailing month period removed (reference `20 dic 2026`); return `''` on invalid input.
- `renderLatestArticle(post: BlogPost, fallbackCoverSrc: string): string` - escaped HTML using the shared `escapeHtml`; cover prefers `post.coverImage` else `fallbackCoverSrc`; category badge omitted when `category` is null; CTA `Leer artículo` link to `/blog/${encodeURIComponent(post.slug)}`.

Alternatives: first array item (fast but wrong when `created_at` order diverges from `published_at`); server sort (requires API/spec change out of scope). Client-side sort matches the spec and keeps the API contract untouched.

### D2: `LatestArticle.astro` is the owner of the featured DOM; `index.astro` emits data events
- Create `apps/web/src/components/blog/LatestArticle.astro`: static shell inserted between `<BlogBanner />` and `.blog-section` in `index.astro`. It renders `<section id="latest-article" aria-labelledby="latest-article-heading">` with an accessible heading, a skeleton state (`skeleton-card`-like structure or Tailwind pulse placeholders), and a content slot. Import `banner-blog.jpg` in frontmatter and expose its URL via a `data-banner-src` attribute (same pattern as `blog-detail.ts`; avoids `define:vars` which breaks module imports).
- `index.astro` computes `latest = selectLatestPost(posts)`, renders the grid from `posts.filter(p => p.slug !== latest?.slug)`, and dispatches `CustomEvent('blog:posts-loaded', { detail: posts })`; on catch dispatches `CustomEvent('blog:posts-failed')`. Event listener in `LatestArticle.astro` (registered once at module scope) selects latest and injects `renderLatestArticle`, or hides the section on empty/failure.
- On `astro:page-load`, the component resets to its skeleton before the new posts arrive; generation/replace logic prevents duplicate sections or stale renders across soft navigation.
- Alternative considered: fetching again inside `LatestArticle.astro` - rejected (duplicate HTTP requests, breaks cache and request-count E2E). Alternative: build-time props on the component - rejected (introduces a second fetch path and conflicts with client cache/min-delay behavior).

### D3: Filter hiding is coordinated through a small `Search.astro` event
- `Search.astro` (`filterPosts`, `filterByCategory`, and initial apply) dispatches `CustomEvent('blog:filters-changed', { detail: { active } })`, where `active` is true when the trimmed query is non-empty or a category filter is applied.
- `LatestArticle.astro` listens and toggles the section's visibility; at render time it also reads current URL filters (`q`, `category`) so initial filtered loads are hidden without relying on event order.
- Alternative: LatestArticle sniffing input/URL events directly; rejected because it duplicates Search's filter state. This is a small additive change to `Search.astro` without altering filtering behavior.

### D4: Cover fallback and image behavior
- `coverImage` present → use it; null → `banner-blog.jpg` URL passed via `data-banner-src`. Image uses `alt` equal to the article title, fixed responsive box (`aspect-video` on mobile, full-height cover on desktop) and width/height or aspect ratio to avoid CLS; lazy/eager loading per above-the-fold positioning (the featured card is near the top, so avoid `loading="lazy"` for its cover to protect LCP).

### D5: Styling with existing tokens and `classNames` constants (no `global.css` edits)
Add literal complete constants in `apps/web/src/styles/class-names.ts` (e.g. `latestArticleSection`, `latestArticleCard`, `latestArticleImage`, `latestArticleContent`, `latestArticleMeta`, `latestArticleBadge`, `latestArticleDate`, `latestArticleTitle`, `latestArticleExcerpt`, `latestArticleCta`, `latestArticleSkeleton*`). Layout and token usage:
- Container: `mx-auto w-full max-w-6xl px-4 py-8 md:px-6` (reference card ≈1084px wide at 1134 viewport, ~24–30px outer margin).
- Card: `grid grid-cols-1 overflow-hidden rounded-lg border border-home-royal-violet bg-search-bg lg:grid-cols-2`; `overflow-hidden` clips image corners to radius.
- Image: `aspect-video w-full object-cover lg:aspect-auto lg:h-full`.
- Content: `flex min-w-0 flex-col gap-4 p-6 md:p-8`.
- Meta row: `flex flex-wrap items-center justify-between gap-2`.
- Badge: `rounded-full bg-home-aquamarine/15 px-3 py-1 font-primary text-xs font-semibold text-home-aquamarine` (closest existing-token approximation of the reference dark teal pill).
- Date: `font-primary text-xs font-semibold text-white/75`.
- Title: `<h2>` with `<a>`; `font-headings text-xl font-bold leading-tight text-white`.
- Excerpt: `font-primary text-sm leading-relaxed text-white/75`.
- CTA: `inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-full bg-cta px-5 py-2.5 font-headings text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-home-aquamarine` with `material-symbols-outlined` `arrow_forward` marked `aria-hidden="true"`.
- Title link and CTA both target `/blog/<encoded-slug>`; hover/focus states visible; existing `fade-in` behavior reused only if it does not depend on grid observers.
- Token rationale: reuse `--color-search-bg` (surface #2D0A4A), `--color-home-royal-violet` (border #7C09D8), `--color-cta` (#C40062), `--color-white`, `--color-home-aquamarine`, and `white/75` per approved decisions. Badge background is approximated with `home-aquamarine/15` instead of introducing a token.

### D6: Deterministic contract fixture
Update `apps/web/tests/validation/e2e/fixtures/contract-api-server.mjs` to use fixed dates for both articles so `art-seo` (`published_at: 2026-12-10T10:00:00.000Z`) is deterministically the latest, and `art-web` keeps `published_at: null` with a fixed older `created_at` (e.g. `2026-12-01T10:00:00.000Z`) to preserve the legacy fallback scenario. Keep `cover_url`/category differences. Expected consequences in E2E: the featured section asserts `art-seo`; the grid shows `art-web` only; filtered views that match only `art-seo` show the no-results state because the featured section is hidden under filters.

### D7: Tests (TDD) and docs
- Unit (Vitest, node/jsdom as appropriate): `apps/web/src/scripts/blog-latest.test.ts` for selection, date formatting, escaping, badge/cover fallbacks.
- E2E: new `apps/web/tests/validation/e2e/blog-latest.test.ts`; update `blog.test.ts` and `blog-banner.test.ts` counts/expectations; verify `client-navigation.test.ts` and `seo.test.ts` still hold.
- Update `docs/design/design-components.md` with the `LatestArticle.astro` entry (props, states, usage, a11y).

## Risks / Trade-offs

- [Legacy `created_at` ordering means a newly published old article may not be in the first 100 results] → Documented limitation; client sorts within the fetched page. A server-side `published_at` sort would be a separate API change.
- [Excluding the latest from the grid + hiding the featured section under filters can yield an empty result for the latest article's category] → Explicit product decision; tests assert the coherent no-results state and this is recorded in the spec.
- [Badge background approximation with `home-aquamarine/15` differs from reference `#003730`] → Accepted token-reuse trade-off; contrast remains AA; can revisit with a dedicated token in a future change.
- [Duplicate event listeners or stale renders on soft navigation] → Listeners registered once at module scope; per-load reset plus generation/current-DOM checks.
- [New near-top cover can affect LCP] → Use eager loading and explicit aspect ratio; check `performance.test.ts` and Lighthouse thresholds.
- [E2E fixture/text changes break existing assertions] → Update all coupled tests in the same task order, run full validation suite before completion.
- [Compliance guards (`header-blog-tokens`, `hygiene`, `blog-legacy-styles`)] → No hex in component, no unused imports, no `global.css` additions, no dead classes.
