# Design

## Context

See `proposal.md` — Why. `ClientRouter` is enabled in `apps/web/src/components/shared/Head.astro`, while the five target scripts still depend on `DOMContentLoaded`. `MainLayout.astro` creates its fade-in `IntersectionObserver` from a one-time `querySelectorAll` snapshot, so cards inserted after the asynchronous blog fetch are never observed. The blog BEM selectors are absent from source and built CSS. Existing Playwright coverage exercises full loads and Playwright visibility does not assert opacity.

The change must preserve SSG output, existing runtime API calls, session caching, sanitization, anti-spam behavior, and the current design tokens. No backend or data-model work is required. The delta specs define the observable contract; this document resolves lifecycle, concurrency, observer, styling, and test implementation choices.

## Goals / Non-Goals

**Goals:**

- Use one reliable initialization lifecycle for direct loads and every soft navigation.
- Make repeated initialization harmless and prevent stale asynchronous work from affecting a newer page.
- Reveal both static and dynamically inserted `.fade-in` content without observer leaks.
- Restore the existing blog class contract with responsive, token-based styles.
- Prove behavior with failing-first tests against the built site and real contract fixture.

**Non-Goals:**

- No changes to `Header.astro`, `Search.astro`, `Modal.astro`, `DetailedPipeline.astro`, or `ThemeSwitcher.astro`, and no unrelated listener-leak cleanup.
- No Tailwind migration of the whole blog, component redesign, global state store, new runtime dependency, or new animation.
- No changes to article/category/lead contracts, API code, admin code, `docs/api-spec.yml`, or `docs/data-model.md`.
- No changes to Search's filtering initialization or other defects outside the requested files and states.

## Decisions

### 1. Use Pattern B: one `astro:page-load` registration per target script

Each target module will expose a named initialization function and register it once with `document.addEventListener('astro:page-load', init)`. The handler will query the current DOM on every invocation and return immediately when its page-specific root is absent. `astro:page-load` covers both the initial load and soft navigation, so retaining `DOMContentLoaded` would only reintroduce duplicate initial execution.

- **Blog list:** move the current callback into a named list initializer; each run reads the current grid/status elements and URL category.
- **Blog detail:** keep module loading through `[...slug].astro`, but have `initBlogDetail` register the page-load lifecycle once and derive the slug from the current location for each page instance.
- **Plans:** use a named initializer and an idempotent `onchange` property handler, retaining the six-month default.
- **Contact:** use a named initializer and a per-form initialized marker so a repeated event on the same DOM cannot duplicate field or submit handlers; a newly swapped form initializes normally.
- **ModalMessage:** replace the inline one-shot IIFE with a bundled, typed module script. Its module-level page-load registration occurs once, while `window.modalHelpers` and document-level delegation are initialized only once. Delegated handlers always resolve modal elements from the current DOM.

**Alternative considered:** registering both `DOMContentLoaded` and `astro:page-load`, as some older components do. Rejected because it executes initialization twice on the first load and requires more guards without improving navigation coverage.

### 2. Use small per-component idempotence guards, not a shared initialization framework

The components have different binding models, so a generic registry would add indirection without removing much code. Fresh-DOM queries, property handlers where suitable, a form-local marker, and the existing typed `window.modalHelpers` singleton are sufficient. Document-level modal listeners will be installed only during the first modal-system initialization; later page-load events will not add them again.

**Alternative considered:** clone nodes or remove anonymous listeners before every initialization. Rejected because cloning loses state and anonymous listener removal is unreliable.

### 3. Invalidate stale asynchronous page work without changing fetch contracts

The blog list and detail modules will each maintain a monotonically increasing page-generation token. Starting a navigation initialization or invalidating on `astro:before-preparation` advances the token. Asynchronous functions capture their generation and check it after every `await`, including the artificial minimum-delay waits, before changing the DOM, title, metadata, or error state. They also verify that captured elements remain connected. Late errors from an invalidated generation are ignored rather than rendered on a newer page.

Retry uses an idempotent `onclick` binding and participates in the same generation checks. Existing `fetchBlogPosts`, `fetchBlogPostBySlug`, cache behavior, and API calls remain unchanged.

Contact submission will similarly associate its `AbortController` and disposed state with the current form instance. A one-time navigation-preparation cleanup aborts pending work; success, error, and finally paths skip UI updates when that form is disposed or disconnected. Modal timeouts will check that their target is still connected before acting.

**Alternative considered:** add optional `AbortSignal` parameters throughout `blog-fetch.ts`. Rejected for this repair because generation invalidation also covers non-cancellable delay promises and avoids expanding the fetch helper surface.

### 4. Extract an idempotent fade-in controller with targeted mutation observation

Introduce a small typed `apps/web/src/scripts/fade-in.ts` and unit-test it with mocked observers. `MainLayout.astro` will delegate only its current fade-in setup to this controller; its scroll button, anchor-link handling, and existing layout event registration remain otherwise untouched.

The controller will:

- Reuse an active controller when layout initialization runs more than once for the same page lifecycle.
- Scan existing `.fade-in` elements and observe them with the current threshold/root margin behavior.
- Use one `MutationObserver` on `document.body` with `{ childList: true, subtree: true }`, inspecting only added elements and their `.fade-in` descendants. It will not observe attributes or character data.
- Track observed elements with a `WeakSet`, add `.animate` and unobserve after intersection, and ignore duplicate observations.
- Immediately reveal eligible content when reduced motion is requested; a reduced-motion CSS override will ensure content never depends on animation to become readable.
- Disconnect observers and reset active state once on `astro:before-preparation`; the next page-load initializes against the new DOM. Existing anchor-based forced reveal remains available.

**Alternative considered:** dispatch a custom “content rendered” event only from the blog. Rejected because it couples producers to the layout and leaves future dynamic `.fade-in` producers with the same invisible-content failure. A filtered MutationObserver is generic and requires no producer API.

### 5. Restore only the enumerated legacy blog selectors

Add the missing rules to `apps/web/src/styles/global.css` for `.posts-grid`, `.post-card` and its existing image/content/title/meta/excerpt/category elements, `.blog-section`, `.blog-status`, `.no-results-message`, `.blog-empty-message`, and `.blog-error-message`, including their existing modifiers and interactive descendants.

The grid will be mobile-first: one column at narrow widths and additional columns at token-consistent breakpoints. Cards will use existing surface, text, border, spacing, radius, typography, and shadow tokens; images will have stable dimensions/aspect behavior; hover and focus affordances will not shift layout. Empty/error/no-results containers will share readable spacing, alignment, and token-based colors in both themes. Transforms and transitions will honor reduced motion.

The `tailwind-bem-migration` delta explicitly records this as a bounded exception. Structural tests will enforce the allowlist and token usage so the exception does not become permission for broader BEM additions.

**Alternative considered:** migrate all runtime templates to Tailwind utilities. Rejected as a larger markup migration than requested; the user explicitly selected a legacy CSS restoration and the existing class strings are static and easy to preserve.

### 6. Test observable navigation and computed presentation

New tests will be written and shown failing before each implementation unit:

- **Vitest:** `fade-in.test.ts` will cover initial nodes, nested dynamically added nodes, duplicate scans, intersection reveal, reduced motion, and cleanup.
- **Structural validation:** focused tests will verify the scoped CSS selectors, token-only colors, responsive rules, and reduced-motion handling without duplicating the entire stylesheet.
- **Blog Playwright:** extend `blog.test.ts` with direct and soft navigation to the list and detail, return navigation, delayed responses after leaving a page, retry request counts, computed opacity, responsive grid columns, overflow, and visible status states.
- **Landing/contact Playwright:** add soft-navigation coverage for the pricing switch, contact field behavior, current-form timing, exactly one lead POST after repeated visits, modal open/update/close/Escape/focus restoration, and no duplicate transitions.

A test-only `window` sentinel will verify that linked navigations preserve the JavaScript document context and are genuinely soft. Assertions will use Playwright auto-retry and computed styles rather than opacity-blind visibility checks; request assertions will be unconditional. Existing tests and the contract fixture remain the source of API behavior.

## Risks / Trade-offs

- **Whole-body mutation observation adds runtime overhead** → Watch only child-list/subtree additions, filter immediately for `.fade-in`, deduplicate with a `WeakSet`, and disconnect during navigation preparation.
- **Astro script execution differs between bundled and inline scripts** → Use bundled modules for the target behavior, singleton guards for document-level listeners, and repeated soft-navigation E2E tests to prove actual behavior.
- **Delayed fetch or timer completion can update a newer page** → Generation/disposed checks after every await, connected-element checks, and navigation cleanup; include delayed-response tests.
- **Adding BEM conflicts with the general migration policy** → The delta spec records the explicit blog-only exception and structural tests reject expansion beyond it.
- **Opacity and layout regressions can pass DOM-only E2E assertions** → Assert computed opacity, grid columns, overflow, and concrete request counts in the built site.
- **Contact and modal behavior depend on persistent globals** → Reuse the existing typed `window.modalHelpers` contract and test repeated visits rather than introducing another global registry.

## Migration Plan

1. Land the change in small TDD tasks without feature flags; direct-load behavior must remain green throughout.
2. Run targeted tests after each task, then the complete web Vitest suite, structural validation, Playwright validation, and production SSG build.
3. Deploy the resulting static `apps/web/dist` artifact through the existing Coolify process. No database, API, environment, or runtime migration is needed.
4. Roll back by redeploying the previous static artifact or reverting the change; no persisted schema or client data migration is involved.
