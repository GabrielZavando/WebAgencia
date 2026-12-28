# Tasks

## 1. Tiptap-derived metadata and safe heading structure

- [x] 1.1 Add failing Vitest cases for reading time (round up, minimum, empty body), article-body `h1` normalization, and default empty alt text for images without alt; verify `pnpm --filter @webastro/web test -- src/scripts/blog-fetch.test.ts src/lib/tiptap-html.test.ts` fails for the new cases.
- [ ] 1.2 Implement the local reading-time view-model value and article-body heading/image-alt behavior; verify the focused Vitest command from 1.1 passes and existing renderer/sanitizer tests remain green.

## 2. Article detail shell and metadata

- [x] 2.1 Add failing Playwright assertions in `blog-article.test.ts`, `blog.test.ts`, and `seo.test.ts` for one article `h1`, title/summary/category/date/author/avatar/copy action, absence of the detail Search form, and independent 16:9 cover; verify `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts tests/validation/e2e/blog-article.test.ts tests/validation/e2e/blog.test.ts tests/validation/e2e/seo.test.ts` fails on the missing behavior.
- [x] 2.2 Replace only the article detail's Banner/Search structure with the editorial header and independent cover figure, retaining route fetch, 404/error handling, page metadata, and soft-navigation guards; verify the focused Playwright command from 2.1 passes and listing/search assertions remain unchanged.

## 3. Editorial body, design tokens, and responsive layout

- [x] 3.1 Add failing Playwright checks for 32px mobile/56px `md` title sizes, body typography, 16:9 cover rendering, no overflow at 320px/375px, and detail-route readiness in `performance.test.ts`; verify the focused E2E tests fail before styling is implemented.
- [x] 3.2 Add the article-specific semantic title-size token and document it, then style the dynamic Tiptap body under its wrapper using existing approved color/font tokens and responsive utilities; verify the new computed-style tests, design-token checks, and `pnpm --filter @webastro/web run test:validation:static` pass.

## 4. Copy action, editorial CTA, and related articles

- [x] 4.1 Add failing unit/E2E cases for clipboard success/failure status, CTA image/actions, related-post ordering/current-slug exclusion, and missing/failed related data; verify the focused Vitest and Playwright cases fail before implementation.
- [x] 4.2 Implement the page-local accessible copy action, static 4:3 CTA, and up-to-three related article selection using the existing blog fetch/cache; verify the focused tests from 4.1 pass and an unavailable related list does not block article content.

## 5. Public-layout WhatsApp action and integration verification

- [x] 5.1 Add failing Playwright checks for exactly one WhatsApp action on Home and one on `/blog`, article detail, and another shared-layout public route, including narrow viewport focus/overflow; verify the focused test fails before changing the layout.
- [x] 5.2 Render the existing FloatingWhatsApp component from `MainLayout.astro` on non-home routes while leaving Home's current instance untouched; verify the tests from 5.1 pass and `/blog` listing markup, search behavior, and card counts remain unchanged apart from the shared floating control.
- [x] 5.3 Run `pnpm --filter @webastro/web run test`, `pnpm --filter @webastro/web run test:validation`, `pnpm --filter @webastro/web build`, and `npx openspec validate --all --strict`; verify all commands pass before marking the change complete.
