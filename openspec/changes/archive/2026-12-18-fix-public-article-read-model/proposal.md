# Proposal

## Why

The public site (`apps/web`) consumes published articles from the API, but the public article read model has three defects discovered while auditing the blog exposure flow:

1. **Draft exposure (security):** `GET /api/v1/articles/:id` has no auth guard and no status filter, so any anonymous client that knows a document ID can read unpublished article content (`ArticlesService.findByIdOrSlug` returns drafts as-is).
2. **Invisible covers (functional):** Articles store `cover_media_id` (a media document ID), but media lookups are admin/editor-only and article responses never include a resolved URL. The public blog therefore *always* falls back to the default banner — editors pick covers that visitors never see.
3. **Missing publication date (data):** Articles have no `published_at`. The public site displays `created_at` (fallback `updated_at`), so a draft published months after creation shows the wrong date.

The admin panel already publishes articles end-to-end; these gaps are the last obstacles to a correct public read model.

## What Changes

- **Harden anonymous by-ID reads:** `GET /api/v1/articles/:id` returns `404 Not Found` for non-`published` articles to unauthenticated clients and to authenticated users without the `admin`/`editor` role. Authenticated `admin`/`editor` users keep full read access (the admin editor loads drafts through this endpoint). No 401/403 is introduced for missing rights — drafts are indistinguishable from missing articles (404), same as the by-slug endpoint today.
- **Resolve `cover_url` in article responses:** every article read (list, by ID/slug, create/update responses) includes a derived `cover_url` (string or null) resolved from `cover_media_id` → media document URL, with passthrough for legacy raw http(s) values and null when the media document is missing.
- **Add `published_at`:** persisted ISO-8601 timestamp, set when an article transitions to `published` (on create or update), kept while a draft, and preserved (not cleared) on unpublish; exposed in all article responses.
- **Public blog consumes the new fields:** `apps/web` maps `cover_url` for post covers (fallback to the default banner) and `published_at` for display dates (fallback to `created_at`/`updated_at`).
- **Kept unchanged:** public list behavior (`GET /api/v1/articles` already forces `published` for anonymous users), `GET /api/v1/articles/slug/:slug` (already 404 for drafts), pagination shape.
- **Deferred (out of scope):** pagination beyond the current `limit=100` ceiling (G4) and build-time `PUBLIC_API_URL` wiring robustness (G5).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `article-tiptap-content`: anonymous by-ID reads expose only published articles; article responses include derived `cover_url`; article data model gains `published_at`; the "unauthenticated requests" contract covers `GET /api/v1/articles/:id`.
- `blog-content`: the public blog renders post covers from the resolved `cover_url` (banner fallback) and displays the publication date from `published_at` (with legacy fallbacks).

## Impact

- **API (`apps/api`)**: `articles` module (controller guards, service read logic, repository persistence, cover resolution via `MediaModule`), Swagger examples, `packages/shared-types` `Article` interface. No new Firestore indexes (`published_at` is not queried, only stored).
- **Web (`apps/web`)**: `src/scripts/blog-fetch.ts` view-model mapping + unit tests. No admin changes (admin keeps reading drafts through the same endpoint with its Firebase session).
- **Docs**: `docs/api-spec.yml` (Article schema, by-ID endpoint), `docs/data-model.md` (new field, derived field, BlogPost view origins).
- **Compatibility**: additive for published articles; the only behavioral break is intentional — anonymous draft reads by ID change from `200` to `404` (not marked **BREAKING** because the exposed behavior was a defect, no legitimate consumer depends on it).
