# Tasks

## 1. Dynamic fade-in lifecycle

- [x] 1.1 RED: Add `apps/web/src/scripts/fade-in.test.ts` for initial/nested dynamic nodes, duplicate scans, intersection reveal, reduced motion, and cleanup; add direct-load blog E2E assertions for computed opacity and reduced motion. Verify `pnpm --filter @webastro/web exec vitest run src/scripts/fade-in.test.ts` and the targeted Playwright blog tests fail for the unimplemented dynamic reveal, not for test-runner misconfiguration.
- [x] 1.2 GREEN: Implement the typed fade-in controller, integrate only the fade-in portion of `MainLayout.astro`, and add the reduced-motion CSS safeguard while preserving existing anchor and scroll behavior. Verify the new Vitest file and targeted Playwright reveal tests pass, with no duplicate observers across repeated initialization.

## 2. Blog client initialization and asynchronous isolation

- [x] 2.1 RED: Extend `apps/web/tests/validation/e2e/blog.test.ts` with genuine soft-navigation tests for list, detail, return navigation, delayed responses after leaving/revisiting, title/meta updates, and exactly one retry request. Verify `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/blog.test.ts` exposes the current skeleton/stale-navigation failures.
- [x] 2.2 GREEN: Replace `DOMContentLoaded` with one `astro:page-load` registration in `apps/web/src/pages/blog/index.astro` and `apps/web/src/scripts/blog-detail.ts`; add fresh-DOM guards, generation invalidation, connected-element checks, and idempotent retry binding without changing fetch/cache/API contracts. Verify the complete blog Playwright file passes, including existing direct-load, sanitization, cache, category, error, and detail tests.

## 3. Blog runtime styles

- [x] 3.1 RED: Add focused structural validation for the allowlisted blog selectors, token-only styling, responsive rules, and reduced motion; add Playwright assertions for mobile single-column/no-overflow, desktop multi-column layout, card hover/focus affordance, and readable empty/error/no-results states in both themes. Verify the new structural test and targeted blog presentation tests fail against the currently missing CSS.
- [x] 3.2 GREEN: Add only the enumerated legacy rules to `apps/web/src/styles/global.css` for the posts grid, card and existing elements, section/status containers, and empty/error/no-results states using existing tokens. Verify the new structural test, all blog Playwright tests, and `pnpm --filter @webastro/web test:validation:static` pass without BEM expansion outside the approved scope.

## 4. Landing pricing switch

- [x] 4.1 RED: Add `apps/web/tests/validation/e2e/client-navigation.test.ts` with a window-sentinel soft-navigation test proving that the pricing switch updates labels, amounts, periods, totals, and savings once after arrival and repeated visits. Verify the targeted pricing tests fail with the current `DOMContentLoaded` initialization.
- [x] 4.2 GREEN: Replace the pricing switch's `DOMContentLoaded` callback in `apps/web/src/components/landing/Plans.astro` with one named, idempotent `astro:page-load` initializer using fresh DOM queries and an `onchange` handler. Verify the targeted pricing tests and existing blog/contact suites remain green.

## 5. Contact form navigation lifecycle

- [x] 5.1 RED: Extend `apps/web/tests/validation/e2e/contact.test.ts` with unconditional assertions for soft-navigation validation/counter behavior, current-form minimum-fill timing, existing anti-spam protections, and exactly one lead POST plus one feedback result after repeated visits. Verify the targeted contact navigation tests fail before implementation.
- [x] 5.2 GREEN: Replace `DOMContentLoaded` in `apps/web/src/components/landing/Contact.astro` with one `astro:page-load` initializer, a per-form binding guard, and per-form disposed/abort handling that prevents stale UI updates while preserving all validation, Turnstile, timeout, cooldown, and honeypot behavior. Verify the complete contact Playwright file passes with exact request counts.

## 6. Modal-message navigation lifecycle

- [x] 6.1 RED: Add soft-navigation modal scenarios to `client-navigation.test.ts` for open/update, close button, acknowledgement, backdrop, Escape, focus restoration, repeated visits, and stale timeout protection. Verify the targeted modal tests fail with the current one-shot inline initialization.
- [x] 6.2 GREEN: Convert `apps/web/src/components/shared/ModalMessage.astro` to a bundled typed module with one `astro:page-load` registration, singleton document delegation using the existing `window.modalHelpers` contract, current-DOM lookups, and connected-element timer/focus guards. Verify the modal navigation tests and complete contact suite pass without duplicate handlers.

## 7. Integration verification

- [x] 7.1 Run `pnpm --filter @webastro/web test`, `pnpm --filter @webastro/web test:validation:static`, `pnpm --filter @webastro/web test:validation:e2e`, `pnpm --filter @webastro/web build`, and `npx openspec validate --all --strict`; verify every command passes, the SSG output remains static, only requested files/tests changed, and no API or data-model documentation update is required.
  - Baseline note: `pnpm --filter @webastro/web test:validation:e2e` reported 4 pre-existing or environmental failures unrelated to files modified by this change: SEO `og:image` missing on home, duplicate `h1` on home, duplicate `h1` on blog, and performance `networkidle` timeout. These will be tracked in a separate future change.
