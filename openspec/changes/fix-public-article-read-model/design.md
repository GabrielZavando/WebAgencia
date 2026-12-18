# Design

## Context

See proposal.md for motivation. Current state that shapes this design:

- `GET /api/v1/articles/:id` (`ArticlesController.findOne` → `ArticlesService.findByIdOrSlug`) has no guard and no status filter; the admin editor loads drafts through it (`ArticleForm.tsx`), which is why it was left open.
- `GET /api/v1/articles` already implements the exact pattern we need: `OptionalAuthGuard` sets `request.user = { userId, email, role }` (role from the Firebase token, default `'user'`), and the controller forces `status=published` for non-privileged callers.
- `MediaModule` already exports `MediaRepository`; `MediaRepository.findById(id)` exists but there is no batch read.
- `ArticlesService.update()` already loads the article before writing (404 + slug-duplicate checks), so it can detect draft→published transitions without extra reads.
- The web maps `Article` → `BlogPost` in `src/scripts/blog-fetch.ts` (`coverImage` from a legacy http(s) check on `cover_media_id`, `publishedAt` from `created_at || updated_at`).
- This project has client-portal users (`client-portal-auth` capability): authenticated does NOT imply privileged. Role checks must be explicit, not `!!user`.

## Goals / Non-Goals

**Goals:**

- Unprivileged callers cannot distinguish a draft from a missing article via `GET /articles/:id` (same 404 as the by-slug endpoint).
- Public article responses are self-sufficient for rendering (cover URL, publication date) without extra authenticated calls.
- Zero behavior change for the public list and by-slug endpoints, and for admin/editor editing flows.

**Non-Goals:**

- Pagination beyond the existing `limit=100` ceiling (deferred, G4).
- Build-time `PUBLIC_API_URL` wiring robustness (deferred, G5).
- Backfilling `published_at` for articles published before this change (consumer fallback covers them; revisit only if the client asks).
- Exposing author names or server-side excerpts (documented as deliberate in `docs/data-model.md`).

## Decisions

### D1 — By-ID hardening reuses the list endpoint's pattern: `OptionalAuthGuard` + role check, 404 semantics

`GET /articles/:id` gets `@UseGuards(OptionalAuthGuard)` and a `@CurrentUser() user` param. The controller passes `includeUnpublished = user?.role === 'admin' || user?.role === 'editor'` to the service; every other caller (anonymous, or authenticated with any other role — including client-portal users) gets published-only, with drafts resolving to the standard `404 "Artículo no encontrado"`.

- **404 over 401/403:** the by-slug endpoint already returns 404 for drafts; 403 would let unprivileged callers confirm a draft exists. Consistency + no existence oracle.
- **Role check over `!!user`:** client-portal users authenticate with Firebase but must not read drafts.
- Alternatives rejected: `RolesGuard` (403 + would break the admin editor's current anonymous-tolerant flow), a `@Public()` skip (no such decorator exists in this codebase; introducing one is out of scope).

### D2 — Service-level flag, not HTTP concerns, in `findByIdOrSlug`

`findByIdOrSlug(idOrSlug: string, options?: { includeUnpublished?: boolean })`. When false/absent and the resolved article is not `published`, throw the existing `NotFoundException`. The controller owns role→flag translation; the service stays transport-agnostic. Alternative rejected: passing the whole `CurrentUser` into the service (leaks HTTP/auth concepts into the domain layer).

### D3 — `published_at` written by the repository on service-detected transitions

Semantics: set to server time whenever `status` becomes `published` (create-with-published, or update draft→published); `null` before first publish; preserved on unpublish. Republishing later stamps a fresh time (it is a new publication event).

Mechanics: `ArticlesService.update()` already fetches the article; when `updateArticleDto.status === 'published' && article.status === 'draft'`, it passes `{ setPublishedAt: true }` to `ArticlesRepository.update()`, which writes `published_at: now` alongside `updated_at`. `create()` passes it when `status === 'published'`, otherwise persists `published_at: null`.

- Alternatives rejected: repository re-reading the doc before update (duplicate read on every PATCH), stamping `published_at` on every PATCH that leaves `status: "published"` (drifts the date on typo fixes), mutating the DTO with an internal flag (hidden contract).

### D4 — `cover_url` resolved at read time in `ArticlesService`, batched via a new `MediaRepository.findByIds`

Resolution rule per spec: `cover_media_id` starting with `http(s)://` passes through as `cover_url` (legacy data); otherwise it is treated as a media ID; missing/null references yield `null`. The service collects the distinct non-legacy IDs across the result set, fetches them with a new `MediaRepository.findByIds(ids)` (Firestore `getAll`, chunked in groups of 10 refs — the documented per-call limit), and composes `cover_url` onto each article. Enrichment applies uniformly to list, by-ID, by-slug, and create/update responses so the read model is consistent everywhere.

- Alternatives rejected: per-article `findById` in a loop (up to 100 sequential reads per list request), denormalizing the media URL into the article document at write time (goes stale when a media document is deleted; media re-upload already creates a new document, so read-time resolution stays correct for free).
- Module wiring: `ArticlesModule` imports `MediaModule` (it already exports `MediaRepository`). No cycle: Media does not import Articles.

### D5 — Type shape: additive fields on the shared `Article` interface

`Article` gains `published_at: string | null` (persisted) and `cover_url?: string | null` (derived, optional so persisted-shaped objects without enrichment remain assignable). A code comment marks `cover_url` as response-only. `packages/shared-types` is updated in the same task as the API entity so the web compiles against one contract. Alternative rejected: a separate `ArticleResponse` type (ripples through admin and web consumers for little value; the optional field keeps all existing call sites valid).

### D6 — Web mapping: consume the new fields, drop the legacy client-side cover check

`articleToBlogPost` becomes `coverImage: article.cover_url ?? null` and `publishedAt: article.published_at || article.created_at || article.updated_at`. The current `resolveCoverImage` http-check on `cover_media_id` is removed: the API's passthrough now owns that legacy concern, and keeping a duplicate check would violate single-source-of-truth. The 5-minute `sessionStorage` cache stores already-mapped posts, so at most one cache window can serve stale covers after deploy — acceptable.

### D7 — Contract surfaces updated with the code

Swagger examples in `articles.controller.ts`, `docs/api-spec.yml` (Article schema + by-ID endpoint), and `docs/data-model.md` (persisted field, derived field with the deprecation-collision note, BlogPost view origins) are updated in the same tasks as the code they document. The Playwright contract fixture (`tests/validation/e2e/fixtures/contract-api-server.mjs`) gains `cover_url`/`published_at` so the e2e blog tests assert the new mapping end-to-end.

## Risks / Trade-offs

- [List latency: up to 10 extra `getAll` round trips] → distinct-ID dedup keeps it proportional to unique covers per page (≤ limit ≤ 100); Firestore `getAll` is a single batched RPC per chunk; acceptable for a blog list.
- [Admin editor regression] `ArticleForm` loads drafts via `GET /articles/:id`; if the role check misfires, editing breaks → controller spec covers admin/editor draft reads explicitly; manual check of the admin edit flow before closing the change.
- [Name collision: `cover_url`] a persisted `cover_url` field was deprecated historically and replaced by `cover_media_id`; the new `cover_url` is derived and never persisted → documented in `data-model.md` and the entity comment to prevent confusion.
- [Existing published articles have `published_at: null`] → web falls back to `created_at` (unchanged display); no migration required.
- [Deploy order] API first (additive), then web rebuild; a web deploy ahead of the API degrades to today's behavior (null cover, created_at date) — no breakage. The existing `rebuild-public` webhook covers post-deploy article saves.

## Migration Plan

1. Deploy API (new fields are additive; old readers tolerate the extra keys since entities spread `...doc.data()`).
2. Rebuild/deploy web (manual rebuild or any article save via the existing webhook).
3. Rollback: revert API deploy; `published_at`/`cover_url` simply stop being returned. No destructive data change, no index changes (`published_at` is stored, never queried).

## Open Questions

- Backfill `published_at` for already-published articles (one-off script vs leave fallback)? Safe to defer — the web fallback displays `created_at` exactly as today; revisit only if the client wants accurate historical dates.
