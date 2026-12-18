# Spec Delta

## ADDED Requirements

### Requirement: Anonymous by-ID article reads only expose published articles
The system SHALL respond `404 Not Found` with message `"Artículo no encontrado"` to `GET /api/v1/articles/:id` when the requester is unauthenticated or lacks the `admin`/`editor` role and the target article is not `published`. Authenticated users with role `admin` or `editor` SHALL retrieve any article, including `draft`, through the same endpoint.

#### Scenario: Anonymous reads a published article by ID
- **WHEN** an unauthenticated client GETs `/api/v1/articles/art123` for an article with `status: "published"`
- **THEN** the API responds `200 OK` with the article in `data`

#### Scenario: Anonymous reads a draft article by ID
- **WHEN** an unauthenticated client GETs `/api/v1/articles/art456` for an article with `status: "draft"`
- **THEN** the API responds `404 Not Found` with the message `"Artículo no encontrado"`

#### Scenario: Admin reads a draft article by ID
- **WHEN** an authenticated user with role `admin` or `editor` GETs `/api/v1/articles/art456` for a `draft` article
- **THEN** the API responds `200 OK` with the draft article in `data`

#### Scenario: Authenticated non-admin user reads a draft article by ID
- **WHEN** an authenticated user whose role is neither `admin` nor `editor` GETs `/api/v1/articles/art456` for a `draft` article
- **THEN** the API responds `404 Not Found` with the message `"Artículo no encontrado"`

### Requirement: Public article responses include resolved cover_url
The system SHALL include a derived `cover_url` field (string or null) in article responses, resolved from `cover_media_id`: the referenced media document's `url` when the media document exists, the raw value itself when `cover_media_id` is a legacy http(s) URL, and null when `cover_media_id` is null or references a missing media document. `cover_url` SHALL NOT be persisted in the article document.

#### Scenario: Article with a media cover resolves cover_url
- **GIVEN** an article whose `cover_media_id` references an existing media document with `url: "https://storage.googleapis.com/bucket/media/media-1-portada.jpg"`
- **WHEN** a client GETs the article (list, by ID, or by slug)
- **THEN** the response article includes `cover_url: "https://storage.googleapis.com/bucket/media/media-1-portada.jpg"`

#### Scenario: Legacy http cover_media_id passes through
- **GIVEN** an article whose `cover_media_id` is `"https://example.com/legacy-cover.jpg"` (legacy raw URL)
- **WHEN** a client GETs the article
- **THEN** the response article includes `cover_url: "https://example.com/legacy-cover.jpg"`

#### Scenario: Article without cover returns null cover_url
- **GIVEN** an article whose `cover_media_id` is null
- **WHEN** a client GETs the article
- **THEN** the response article includes `cover_url: null`

#### Scenario: Missing media document returns null cover_url
- **GIVEN** an article whose `cover_media_id` references a media document that no longer exists
- **WHEN** a client GETs the article
- **THEN** the response article includes `cover_url: null`

### Requirement: published_at timestamp on articles
The system SHALL persist a `published_at` field (ISO-8601 string or null) on articles: set to the server time when the article status becomes `published`, null while the article has never been published, and preserved (not cleared) when a published article returns to `draft`. The field SHALL be returned in article responses.

#### Scenario: Article created as published sets published_at
- **WHEN** an article is created with `status: "published"`
- **THEN** the stored document has a non-null `published_at` ISO-8601 timestamp
- **AND** the create response includes it

#### Scenario: Article created as draft has null published_at
- **WHEN** an article is created with `status: "draft"`
- **THEN** the stored document has `published_at: null`

#### Scenario: Publishing a draft sets published_at
- **WHEN** an existing `draft` article is updated to `status: "published"`
- **THEN** the stored document has a non-null `published_at` reflecting the publish time

#### Scenario: Unpublishing preserves published_at
- **WHEN** a `published` article with `published_at` set is updated to `status: "draft"`
- **THEN** the stored document keeps its previous `published_at` value

## MODIFIED Requirements

### Requirement: Unauthenticated requests are rejected
The system SHALL return `401 Unauthorized` for create, update, and delete operations without a valid Firebase JWT. The `GET /api/v1/articles` and `GET /api/v1/articles/:id` endpoints SHALL allow unauthenticated requests but SHALL only expose published articles: unauthenticated listings return only `published` articles, and by-ID reads of non-`published` articles resolve to `404 Not Found`.

#### Scenario: Unauthenticated create fails
- **WHEN** an unauthenticated client POSTs to `/api/v1/articles`
- **THEN** the API returns `401 Unauthorized`

#### Scenario: Unauthenticated update fails
- **WHEN** an unauthenticated client PATCHes `/api/v1/articles/:id`
- **THEN** the API returns `401 Unauthorized`

#### Scenario: Unauthenticated delete fails
- **WHEN** an unauthenticated client DELETEs to `/api/v1/articles/:id`
- **THEN** the API returns `401 Unauthorized`

#### Scenario: Unauthenticated list returns only published articles
- **WHEN** an unauthenticated client GETs `/api/v1/articles`
- **THEN** the response contains only articles with `status: "published"`

#### Scenario: Unauthenticated by-ID read of a draft returns 404
- **WHEN** an unauthenticated client GETs `/api/v1/articles/:id` for an article whose `status` is `draft`
- **THEN** the API returns `404 Not Found` with the message `"Artículo no encontrado"`

#### Scenario: Invalid token in list request returns 401
- **WHEN** a client GETs `/api/v1/articles` with an invalid Authorization header
- **THEN** the API returns `401 Unauthorized`

### Requirement: Retrieve article with Tiptap content
The system SHALL return the `content` field as a Tiptap JSON object when retrieving, by ID or slug, any article the requester is allowed to read.

#### Scenario: Get article by ID returns Tiptap JSON content
- **WHEN** a client GETs `/api/v1/articles/:id` for a published article, or any article as an authenticated admin/editor
- **THEN** the response `200 OK` includes the article with `content` as a Tiptap JSON object

#### Scenario: Get article by slug returns Tiptap JSON content
- **WHEN** a client GETs `/api/v1/articles/:slug` for a published article
- **THEN** the response `200 OK` includes the article with `content` as a Tiptap JSON object

#### Scenario: Get non-existent article returns 404
- **WHEN** a client GETs `/api/v1/articles/non-existent-id`
- **THEN** the API returns `404 Not Found` with error message in Spanish

### Requirement: Modelo de datos del artículo con referencia a media

The system SHALL persistir artículos en la colección `articles` con los campos: `id`, `title`, `slug`, `content` (Tiptap JSON objeto), `cover_media_id` (referencia opcional a `media.id`, reemplaza a `cover_url` deprecado persistido), `category_id` (referencia a `categories.id`), `tags` (array opcional), `status` (`draft` | `published`), `author_id`, `created_at`, `updated_at`, `published_at` (ISO-8601, null hasta la primera publicación).

#### Scenario: Article document structure
- **WHEN** an article is created and persisted to Firestore
- **THEN** the document contains `id`, `title`, `slug`, `content`, `cover_media_id`, `category_id`, `tags`, `status`, `author_id`, `created_at`, `updated_at`, `published_at`
- **AND** `content` is a Tiptap JSON object with `type: 'doc'` and `content: array`
- **AND** `category_id` references an existing document in `categories`
- **AND** `cover_media_id`, when present, references an existing document in `media`
- **AND** `status` is either `draft` or `published`
- **AND** `published_at` is null for a draft that has never been published
