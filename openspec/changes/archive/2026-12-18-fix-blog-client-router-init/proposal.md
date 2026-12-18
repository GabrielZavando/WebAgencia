# Proposal

## Why

Astro's `ClientRouter` performs soft navigations without firing `DOMContentLoaded` again, but the blog, pricing switch, contact form, and modal-message system depend on that event. Those pages therefore retain skeletons or inert controls after client-side navigation. Blog cards also remain transparent because the fade-in observer only sees its initial DOM snapshot, and their runtime BEM classes have no stylesheet rules; current E2E tests miss both failures because they use full page loads and do not assert computed opacity.

## What Changes

- Replace `DOMContentLoaded`-only initialization with one idempotent `astro:page-load` registration in the blog list, blog detail, pricing switch, contact form, and modal-message system.
- Make initialization safe across repeated navigations, including fresh DOM queries, duplicate-listener prevention, and cancellation or invalidation of stale asynchronous blog work.
- Extend the shared fade-in mechanism so `.fade-in` elements inserted after initialization are observed and revealed, with observer cleanup and reduced-motion behavior preserved.
- Restore the missing responsive blog listing, card, status, empty, error, and no-results styles in `global.css`, using existing design tokens and recording a narrowly scoped legacy-CSS exception.
- Add failing-first unit, structural, and Playwright coverage for initial loads, soft navigations, dynamic reveal, computed visibility, blog presentation, and duplicate-handler prevention.
- Leave components that already use `astro:page-load` unchanged, and preserve the existing API contracts, content sanitization, caching, anti-spam rules, and SSG deployment model.

## Capabilities

### New Capabilities

- `client-navigation`: Cross-cutting public-site behavior for View Transitions initialization, idempotent rebinding, asynchronous lifecycle safety, and reveal of dynamically inserted content.

### Modified Capabilities

- `blog-content`: Add requirements for blog list/detail rendering after soft navigation and for visible, responsive, fully styled runtime-generated blog states.
- `landing-public`: Add requirements for the pricing switch and modal-message interactions to remain operational after soft navigation without duplicate bindings.
- `lead-capture`: Add requirements for contact-form behavior after soft navigation, including one submission per user action and preservation of existing validation and anti-spam behavior.
- `tailwind-bem-migration`: Define a bounded exception that permits restoring the enumerated legacy blog selectors in `global.css` without expanding BEM usage elsewhere.

## Impact

- **Frontend code:** `apps/web/src/pages/blog/index.astro`, `apps/web/src/pages/blog/[...slug].astro` only if script wiring changes, `apps/web/src/scripts/blog-detail.ts`, `apps/web/src/components/landing/Plans.astro`, `apps/web/src/components/landing/Contact.astro`, `apps/web/src/components/shared/ModalMessage.astro`, and `apps/web/src/layouts/MainLayout.astro`.
- **Styling:** `apps/web/src/styles/global.css`; a small typed fade-in module may be introduced to make observer behavior unit-testable.
- **Tests:** `apps/web/tests/validation/e2e/blog.test.ts`, contact/navigation E2E coverage, and focused Vitest or structural validation tests.
- **Unchanged systems:** Public article/category/lead API contracts, `docs/api-spec.yml`, `docs/data-model.md`, backend code, admin code, runtime dependencies, and SSG output.
