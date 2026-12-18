# Tasks

## 1. Shared contract types

- [x] 1.1 Add `published_at: string | null` (persisted) and derived `cover_url?: string | null` (response-only, marked with a comment) to the `Article` interface in `packages/shared-types/src/index.ts` and `apps/api/src/articles/entities/article.entity.ts`. Verify: `pnpm --filter @webastro/api build` succeeds.

## 2. Contract documentation (source of truth, spec-first)

- [x] 2.1 Update `docs/api-spec.yml`: add `published_at` and `cover_url` to the Article schema; document `GET /api/v1/articles/{id}` as published-only for unprivileged callers (404 for drafts, admin/editor full access). Verify: `grep -n "published_at" docs/api-spec.yml` shows the schema fields and the by-id path description.
- [x] 2.2 Update `docs/data-model.md`: add `published_at` to the Article table; document `cover_url` as a derived response-only field (noting the historical deprecated persisted `cover_url` to avoid confusion); update the BlogPost view origins (`coverImage` ← `cover_url`, `publishedAt` ← `published_at` → `created_at` → `updated_at`). Verify: `grep -n "published_at" docs/data-model.md` shows the table row and the BlogPost mapping rows.

## 3. Repository: published_at persistence

- [x] 3.1 RED: extend `apps/api/src/articles/articles.repository.spec.ts` — create with `status: "published"` persists a non-null ISO `published_at`; create as draft persists `published_at: null`; update with `{ setPublishedAt: true }` writes `published_at`. Verify: `pnpm --filter @webastro/api test -- articles.repository` shows the new cases failing before any implementation change.
- [x] 3.2 GREEN: implement in `articles.repository.ts` — `create` stamps `published_at` per status/flag, `update` accepts the `setPublishedAt` option and writes the timestamp. Verify: re-running `pnpm --filter @webastro/api test -- articles.repository` passes the full repository suite.

## 4. Service: publish transitions and by-ID read hardening

- [x] 4.1 RED: extend `apps/api/src/articles/articles.service.spec.ts` — `create` forwards the published flag when `status: "published"`; `update` passes `{ setPublishedAt: true }` only on draft→published (not published→published, not unpublish); `findByIdOrSlug(id, { includeUnpublished: false })` throws NotFound for a draft and returns it with `{ includeUnpublished: true }`. Verify: `pnpm --filter @webastro/api test -- articles.service` shows the new cases failing.
- [x] 4.2 GREEN: implement in `articles.service.ts` per design D2/D3 (options flag on `findByIdOrSlug`, transition detection in `update`). Verify: re-running `pnpm --filter @webastro/api test -- articles.service` passes the service suite.

## 5. Controller: role-aware by-ID reads

- [x] 5.1 RED: extend `apps/api/src/articles/articles.controller.spec.ts` — `GET /articles/:id`: anonymous draft → 404, anonymous published → 200, admin draft → 200, editor draft → 200, authenticated non-admin role → 404; `GET /articles` behavior unchanged (anonymous forced published). Verify: `pnpm --filter @webastro/api test -- articles.controller` shows the new cases failing.
- [x] 5.2 GREEN: add `OptionalAuthGuard` to `findOne`, translate the user role into `includeUnpublished` per design D1, and refresh the route's Swagger annotations (by-id summary reflects published-only access). Verify: re-running `pnpm --filter @webastro/api test -- articles.controller` passes the controller suite.

## 6. Cover resolution

- [x] 6.1 Add `MediaRepository.findByIds(ids: string[])` — RED: spec first in `media.repository.spec.ts` covering existing documents, missing documents, and chunking over 10 refs; GREEN: `firestore.getAll` in chunks of 10. Verify: `pnpm --filter @webastro/api test -- media.repository` passes.
- [x] 6.2 RED: extend `articles.service.spec.ts` — by-ID, by-slug, list, create, and update responses compose `cover_url` (media id → media `url`; legacy http(s) `cover_media_id` passes through; null on missing media or no cover; the list path deduplicates lookups into a single `findByIds` call). Verify: `pnpm --filter @webastro/api test -- articles.service` shows the new cases failing.
- [x] 6.3 GREEN: implement the enrichment in `articles.service.ts` per design D4, import `MediaModule` in `articles.module.ts`, and refresh the controller's Swagger response examples with `cover_url`/`published_at`. Verify: `pnpm --filter @webastro/api test` (full suite) and `pnpm --filter @webastro/api build` pass.

## 7. Web: consume the enriched read model

- [x] 7.1 RED: extend `apps/web/src/scripts/blog-fetch.test.ts` — the view model uses `cover_url` (null when absent) and prefers `published_at` for `publishedAt` with `created_at`/`updated_at` fallbacks, for both list and by-slug fetches. Verify: `pnpm --filter @webastro/web test -- blog-fetch` shows the new cases failing.
- [x] 7.2 GREEN: update `articleToBlogPost` in `blog-fetch.ts` per design D6 (drop `resolveCoverImage`; `coverImage: article.cover_url ?? null`). Verify: re-running `pnpm --filter @webastro/web test -- blog-fetch` passes the suite.
- [x] 7.3 Extend the Playwright contract fixture `tests/validation/e2e/fixtures/contract-api-server.mjs` with `cover_url`/`published_at` and assert the rendered cover image and publication date in `tests/validation/e2e/blog.test.ts`. Verify: after `pnpm --filter @webastro/web build`, `pnpm --filter @webastro/web test:validation:e2e -- blog` passes.

## 8. Integration verification

- [x] 8.1 Run the full verification set: `pnpm --filter @webastro/api test`, `pnpm --filter @webastro/api lint`, `pnpm --filter @webastro/web test`, and `npx openspec validate --all --strict` — all green; plus a manual check that the admin editor still loads a draft article by ID with an admin session (design risk: admin regression).

## Workflow follow-up

- Run `/verify fix-public-article-read-model` against the delta specs once all tasks are checked.
- Run `/adversarial-review` before archiving.
- Archive with the native CLI (`pnpm exec openspec archive fix-public-article-read-model --yes`), then commit via `/commit`.
