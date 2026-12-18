## Purpose

Definir cómo el contenido de los artículos se almacena, valida y expone como un documento Tiptap JSON, incluyendo las reglas de creación, actualización, publicación y borrado de artículos.

## Requirements

### Requirement: Article content is stored as Tiptap JSON
The system SHALL store the `content` field of an article as a Tiptap JSON document (object with `type: 'doc'` and `content: array`) in Firestore, and SHALL return the exact same object on reads.

#### Scenario: Article content persists as a Tiptap JSON object
- **WHEN** an article is created with a valid Tiptap JSON document
- **THEN** the `content` field stored in Firestore is a JSON object with `type: 'doc'` and a `content` array (not a serialized string)
- **AND** subsequent reads of the article return the exact same object

### Requirement: Create article with Tiptap content
The system SHALL allow authenticated admin/editor users to create articles where the `content` field is a valid Tiptap JSON document.

#### Scenario: Create article with valid Tiptap JSON
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with a body containing `title`, `slug`, `content` (valid Tiptap JSON), `cover_url`, `category_id`, `status`, and optionally `tags`
- **THEN** the API returns `201 Created` with the created article object
- **AND** the `content` field in Firestore is stored as an object (not a string)

#### Scenario: Create article fails with invalid Tiptap JSON
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with `content` that is not a valid Tiptap document (missing `type: 'doc'`, `content` not an array, or not an object)
- **THEN** the API returns `400 Bad Request` with error message `"El contenido debe ser un documento Tiptap válido"`

#### Scenario: Create article fails when content exceeds 5MB
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with `content` whose serialized size exceeds 5 MB
- **THEN** the API returns `400 Bad Request` with error message `"El contenido no puede superar los 5 MB"`

#### Scenario: Create article fails with missing required fields
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with a missing or empty required field (`title`, `slug`, `cover_url`, `category_id`, `status`, or `content`)
- **THEN** the API returns `400 Bad Request` with field-specific error messages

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

### Requirement: Update article with Tiptap content
The system SHALL allow authenticated admin/editor users to update the `content` field of an existing article with a new valid Tiptap JSON document.

#### Scenario: Update article content with valid Tiptap JSON
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with a new `content` field (valid Tiptap JSON)
- **THEN** the API returns `200 OK` with the updated article
- **AND** the `content` field in Firestore reflects the new Tiptap JSON object

#### Scenario: Update article content with invalid Tiptap JSON fails
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with `content` that is not a valid Tiptap document
- **THEN** the API returns `400 Bad Request` with error message `"El contenido debe ser un documento Tiptap válido"`

#### Scenario: Partial update does not modify unchanged fields
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with only `title`
- **THEN** the article's `content`, `cover_url`, `category_id`, `tags`, `status`, and `author_id` remain unchanged

### Requirement: Publish and unpublish articles
The system SHALL allow authenticated admin/editor users to change the `status` of an article between `draft` and `published`.

#### Scenario: Publish a draft article
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with `status: "published"`
- **THEN** the API returns `200 OK` with `status: "published"`
- **AND** the `content` field remains unchanged (still a Tiptap JSON object)

#### Scenario: Unpublish a published article
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with `status: "draft"`
- **THEN** the API returns `200 OK` with `status: "draft"`

### Requirement: Delete article
The system SHALL allow authenticated admin users to delete articles.

#### Scenario: Admin deletes an article
- **WHEN** an authenticated admin DELETE to `/api/v1/articles/:id`
- **THEN** the API returns `200 OK` with success message
- **AND** the article document is removed from Firestore

#### Scenario: Non-admin cannot delete an article
- **WHEN** an authenticated editor DELETE to `/api/v1/articles/:id`
- **THEN** the API returns `403 Forbidden` with error message `"No tienes permisos para realizar esta acción"`

### Requirement: Author ID remains immutable

The system SHALL NOT allow modification of the `author_id` field after an article is created.

#### Scenario: author_id is not exposed in UpdateArticleDto
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with `author_id` in the body
- **THEN** the API ignores the `author_id` field and does not update it in Firestore

### Requirement: Duplicate slug is rejected
The system SHALL reject creation or update of an article if the `slug` is already in use (case-insensitive).

#### Scenario: Create article with duplicate slug fails
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with a `slug` already used by another article
- **THEN** the API returns `409 Conflict` with error message `"El slug ya está en uso"`

### Requirement: Article listing returns Tiptap JSON content
The system SHALL return `content` as a Tiptap JSON object in article listings (GET `/api/v1/articles`).

#### Scenario: List articles returns Tiptap JSON content in each item
- **WHEN** a client GETs `/api/v1/articles` with pagination
- **THEN** each article item in the response has `content` as a Tiptap JSON object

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

### Requirement: Campo opcional cover_media_id referenciando colección media

The system SHALL permitir que un artículo referencie un documento de la colección `media` como imagen de portada mediante el campo opcional `cover_media_id`.

#### Scenario: Article with cover_media_id references existing media
- **WHEN** an article is created with `cover_media_id` set to a valid `media.id`
- **THEN** the article is stored with the reference to the media document
- **AND** the referenced media document exists in the `media` collection

#### Scenario: Article can be created without cover_media_id
- **WHEN** an article is created without `cover_media_id`
- **THEN** the article is stored successfully with `cover_media_id` as null or absent

### Requirement: Campo opcional tags en artículos

The system SHALL permitir que un artículo tenga un campo opcional `tags` como array de strings para etiquetado.

#### Scenario: Article with tags
- **WHEN** an article is created with `tags: ["seo", "web"]`
- **THEN** the article is stored with the tags array

#### Scenario: Article without tags
- **WHEN** an article is created without `tags`
- **THEN** the article is stored successfully with `tags` as null or absent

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

### Requirement: Slug único case-insensitive en artículos

The system SHALL rechazar la creación o actualización de un artículo si el `slug` ya está en uso por otro artículo (comparación case-insensitive).

#### Scenario: Create article with duplicate slug fails
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with a `slug` already used by another article
- **THEN** the API returns `409 Conflict` with error message `"El slug ya está en uso"`

#### Scenario: Update article to duplicate slug fails
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with a `slug` already used by a different article
- **THEN** the API returns `409 Conflict` with error message `"El slug ya está en uso"`

### Requirement: Status solo draft o published

The system SHALL permitir que el campo `status` de un artículo tome únicamente los valores `draft` o `published`.

#### Scenario: Create article with valid status
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with `status: "draft"` or `status: "published"`
- **THEN** the API returns `201 Created` with the article

#### Scenario: Create article with invalid status fails
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with `status: "archived"`
- **THEN** the API returns `400 Bad Request` with error message `"El estado debe ser draft o published"`

### Requirement: Public article retrieval by slug

The system **SHALL** expose `GET /api/v1/articles/slug/:slug` as the public endpoint for fetching a single article by its slug, returning the `content` field as a Tiptap JSON object.

#### Scenario: Published article is returned by slug
- **WHEN** a client GETs `/api/v1/articles/slug/como-optimizar-tu-sitio-web`
- **THEN** the API returns `200 OK` with the article whose `slug` matches
- **AND** the response includes `content` as a Tiptap JSON object with `type: 'doc'`

#### Scenario: Draft article is not exposed publicly by slug
- **WHEN** a client GETs `/api/v1/articles/slug/:slug` for an article whose `status` is `draft`
- **THEN** the API returns `404 Not Found` with the message `"Artículo no encontrado"`

#### Scenario: Unknown slug returns 404
- **WHEN** a client GETs `/api/v1/articles/slug/no-existe`
- **THEN** the API returns `404 Not Found` with the message `"Artículo no encontrado"`

### Requirement: Article listing filters and pagination

The system **SHALL** support pagination (`page`, `limit`) and optional filters (`status`, `category_id`) on `GET /api/v1/articles`, forcing `status=published` for unauthenticated requests.

#### Scenario: Authenticated request filters by status and category
- **WHEN** an authenticated admin/editor GETs `/api/v1/articles?status=draft&category_id=cat123&page=2&limit=20`
- **THEN** the API returns `200 OK` with drafts belonging to `cat123`
- **AND** `meta` includes `total`, `page: 2` and `limit: 20`

#### Scenario: Unauthenticated request only sees published articles
- **WHEN** an unauthenticated client GETs `/api/v1/articles?status=draft`
- **THEN** the API returns `200 OK`
- **AND** every returned article has `status: "published"`

#### Scenario: Limit is capped to a safe maximum
- **WHEN** a client GETs `/api/v1/articles?limit=500`
- **THEN** the API returns at most 100 articles
- **AND** `meta.limit` is `100`

### Requirement: Duplicate slug rejection uses HTTP 409

The system **SHALL** respond with HTTP status `409 Conflict` when creating or updating an article with a slug already used by another article.

#### Scenario: Create with duplicate slug returns 409
- **WHEN** an authenticated admin/editor POSTs to `/api/v1/articles` with a slug already in use
- **THEN** the HTTP status code is `409`
- **AND** the response message is `"El slug ya está en uso"`

#### Scenario: Update to a duplicate slug returns 409
- **WHEN** an authenticated admin/editor PATCHes `/api/v1/articles/:id` with a slug used by a different article
- **THEN** the HTTP status code is `409`
- **AND** the response message is `"El slug ya está en uso"`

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
