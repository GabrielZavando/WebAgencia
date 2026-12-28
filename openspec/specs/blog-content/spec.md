# Capability: blog-content

## Purpose

Mostrar posts de blog cargados en runtime (CSR) desde la API NestJS, con caché de sesión, sanitización de contenido y soporte para vista individual por slug. Generar sitemap dinámico que incluye posts publicados.

## Requirements

### Requirement: Origen de datos
The system **SHALL** obtener la lista de posts publicados desde
`${PUBLIC_API_URL}/api/v1/articles?limit=100` (endpoint público que solo devuelve
artículos `published` a clientes anónimos), deserializando el envelope `{ data, meta }`
y mapeando cada `Article` al modelo de vista del blog antes de renderizar.

#### Scenario: Primera visita a /blog
- **Given** sessionStorage está vacío
- **When** el usuario accede a `/blog`
- **Then** aparecen 3 skeleton cards
- **And** tras fetch + mínimo 800ms se renderizan los posts reales.

#### Scenario: Request al endpoint real
- **When** se carga `/blog` sin caché válido
- **Then** el navegador solicita `GET /api/v1/articles?limit=100`
- **And** ninguna petición se hace a rutas no contractuales (p.ej. `/api/v1/blog/posts`).

#### Scenario: Deserialización del envelope
- **Given** la API responde `200` con `{ "data": [ ...articles ], "meta": { "total", "page", "limit" } }`
- **When** el frontend procesa la respuesta
- **Then** se renderizan exclusivamente los artículos de `data` como posts del blog.

### Requirement: Cache de sesión
The system **SHALL** cachear la respuesta en `sessionStorage` con clave `blog_posts_cache` durante 5 minutos.

#### Scenario: Visita repetida en less than 5 minutes
- **Given** ya hay posts en sessionStorage
- **When** el usuario recarga `/blog`
- **Then** se sirven desde cache (sin nueva petición API).

### Requirement: Skeleton + delay mínimo
The system **SHALL** mostrar skeleton cards durante la carga. If la respuesta llega en menos de 800ms, **SHALL** esperar hasta cumplir 800ms (evita parpadeo).

#### Scenario: Skeleton visible mínimo 800ms
- **Given** la API responde en 200ms
- **When** se cargan los posts
- **Then** el skeleton permanece visible hasta completar 800ms.

### Requirement: Sanitización de contenido
The system **SHALL** quitar de cualquier HTML inyectado:
- bloques `<script>` y `<style>`
- tags estructurales `<html>`, `<head>`, `<body>`, `<meta>`, `<link>`, `<title>`, `<!DOCTYPE>`, `<?xml`
- atributos `on*` (onclick, onload, onerror, etc.), con valores comillados o sin comillas

#### Scenario: Post contiene script malicioso
- **Given** un post produce HTML con `<script>alert(1)</script>` en su contenido
- **When** se renderiza al usuario
- **Then** el script ya no está en el DOM (sanitizado antes de inyectar).

#### Scenario: Atributo on* eliminado
- **Given** el HTML a inyectar contiene `<img src="x.png" onclick="steal()">` o
  `<a href="#" onmouseover='bad()'>`
- **When** se sanitiza e inyecta el contenido
- **Then** el DOM resultante no contiene ningún atributo cuyo nombre empiece por `on`.

### Requirement: Posts individuales en /blog/[...slug]
The system **SHALL** generar las rutas `/blog/<slug>` en build-time desde el listado real
de artículos publicados, y en runtime cargar el post individual desde
`GET /api/v1/articles/slug/:slug` (endpoint público que solo expone artículos
publicados; 404 en cualquier otro caso).

#### Scenario: Navegación a post individual
- **Given** existe un artículo publicado con `slug: "mi-post"`
- **When** el usuario accede a `/blog/mi-post`
- **Then** se muestra título, contenido renderizado y metadata del post.

#### Scenario: Post inexistente o no publicado
- **Given** no existe un artículo publicado con ese slug (la API responde `404`)
- **When** el usuario accede a `/blog/slug-inexistente`
- **Then** se muestra el mensaje "Artículo no encontrado" sin exponer errores técnicos.

### Requirement: Filtrado por categoría (query)
The system **SHALL** soportar filtrado vía `?category=` que oculta cards que no coinciden (case-insensitive).

#### Scenario: Filtro por categoría
- **Given** el usuario accede a `/blog?category=Marketing`
- **When** los posts cargan
- **Then** solo se muestran cards con `data-category === "marketing"`.

### Requirement: Manejo de errores
The system **SHALL** mostrar mensaje amigable con icono `cloud_off` y botón "Reintentar" cuando `ApiError` ocurre (no errores técnicos al usuario final).

#### Scenario: Sin posts publicados
- **Given** la API devuelve array vacío
- **When** se limpia el skeleton
- **Then** aparece mensaje "No hay artículos publicados aún".

#### Scenario: API no responde
- **Given** la API retorna error de red
- **When** se agota el intento de fetch
- **Then** aparece mensaje de error con botón "Reintentar".

### Requirement: Sitemap dinámico
The system **SHALL** generar `/sitemap.xml` (endpoint propio `src/pages/sitemap.xml.ts`)
que combina:
- Páginas estáticas: `/`, `/blog`, `/contacto`, `/politica-de-privacidad`
- URLs dinámicas `${PUBLIC_API_URL}/api/v1/articles?limit=100` (envelope `{ data, meta }`)
  filtradas por `status === 'published'`

#### Scenario: Build sitemap con posts
- **Given** el backend responde `200` con artículos publicados en `data`
- **When** se ejecuta el build
- **Then** el sitemap contiene todas las páginas estáticas vigentes + una entrada por post con
  `lastmod` derivado de `updated_at` o `created_at` (fechas ISO).

#### Scenario: Sitemap includes contact and omits removed routes
- **Given** el sitio se construye con las rutas públicas vigentes
- **When** se solicita `/sitemap.xml`
- **Then** el sitemap incluye `/contacto`
- **And** no contiene `/servicios`, `/metodologia` ni `/diagnostico`

### Requirement: Sitemap cache
The system **SHALL** enviar `Cache-Control: s-maxage=3600, stale-while-revalidate` en respuesta del sitemap.

#### Scenario: Cache headers en sitemap
- **Given** se solicita `/sitemap.xml`
- **When** se inspeccionan los headers de respuesta
- **Then** incluye `Cache-Control: s-maxage=3600, stale-while-revalidate`.

### Requirement: Renderizado de contenido Tiptap
The system **SHALL** renderizar el campo `content` de cada artículo (documento Tiptap
JSON) a HTML en el cliente, usando un renderer con whitelist de nodos y marks
(paragraph, heading, listas, blockquote, codeBlock, horizontalRule, hardBreak, image;
bold, italic, strike, code, underline, link), escapando todo texto y valores de
atributos, e ignorando nodos, marks y atributos desconocidos.

#### Scenario: Documento Tiptap completo se renderiza a HTML
- **Given** un artículo cuyo `content` es un doc Tiptap con heading, párrafos, lista,
  link e image
- **When** se renderiza el post
- **Then** el DOM muestra el HTML equivalente para cada nodo soportado.

#### Scenario: Texto con markup se escapa
- **Given** un nodo de texto cuyo valor es `<script>alert(1)</script>`
- **When** se renderiza el documento
- **Then** el texto aparece escapado en el DOM y no se ejecuta como HTML.

#### Scenario: Nodos y atributos desconocidos se ignoran
- **Given** el doc Tiptap contiene un nodo de tipo desconocido o atributos fuera de la
  whitelist (p.ej. `onclick` en una imagen)
- **When** se renderiza el documento
- **Then** el renderer omite el nodo/atributo sin romper el render del resto del post.

### Requirement: Mapeo de contrato Article a vista del blog
The system **SHALL** mapear cada `Article` del contract a la vista del blog, resolviendo
categoría por nombre, byline, excerpt, cover, fecha y estado como detallan los
escenarios. Cualquier resolución opcional que falle degrada sin romper el render del
post.

#### Scenario: Card muestra categoría y byline
- **Given** un artículo con `category_id` existente en `/api/v1/categories`
- **When** se renderiza su card en `/blog`
- **Then** la card muestra el nombre de la categoría y el byline "Gabriel Zavando"
  (autor único del sitio, hasta que la API exponga nombres de autor).

#### Scenario: Categoría no resuelta degrada sin chip
- **Given** el fetch de categorías falla o el `category_id` no existe en `/api/v1/categories`
- **When** se mapea el artículo
- **Then** el post se renderiza sin chip de categoría y sin errores técnicos.

#### Scenario: Excerpt derivado del contenido
- **Given** un artículo sin campo excerpt cuyo contenido excede 150 caracteres de texto
  plano
- **When** se mapea a la vista del blog
- **Then** el excerpt mostrado tiene máximo 150 caracteres + elipsis.

#### Scenario: Cover no resoluble usa el banner por defecto
- **Given** un artículo con `cover_media_id` que no es URL http(s)
- **When** se renderiza el post
- **Then** se usa la imagen banner por defecto del blog como portada.

#### Scenario: Fecha y estado desde el contract
- **Given** un artículo con `created_at`/`updated_at` ISO y `status: "published"`
- **When** se mapea a la vista del blog
- **Then** `publishedAt` = `created_at` (fallback `updated_at`) y `published` =
  `status === 'published'`.

### Requirement: Article covers in the public blog
The public blog SHALL render each post's cover from the article's resolved `cover_url` when the API response provides one, and SHALL fall back to the default blog banner when `cover_url` is null.

#### Scenario: Post card shows the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the blog list renders the post card
- **THEN** the card shows an image whose `src` is the `cover_url` value

#### Scenario: Post detail banner uses the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the user opens `/blog/<slug>`
- **THEN** the detail banner shows the `cover_url` image

#### Scenario: Post without cover falls back to the default banner
- **GIVEN** an article whose API response includes `cover_url: null`
- **WHEN** the blog renders the post
- **THEN** the list card shows no image element and the detail banner uses the default blog banner image

### Requirement: Publication date display
The public blog SHALL display each post's publication date from the article's `published_at` when present, falling back to `created_at` and then `updated_at` for legacy articles that were published before `published_at` existed.

#### Scenario: Post published through the new field shows its publication date
- **GIVEN** an article whose API response includes a non-null `published_at`
- **WHEN** the blog renders the post
- **THEN** the displayed date is derived from `published_at`

#### Scenario: Legacy post falls back to created_at
- **GIVEN** an article whose API response has `published_at: null` and a non-null `created_at`
- **WHEN** the blog renders the post
- **THEN** the displayed date is derived from `created_at`

### Requirement: Blog routes render after soft navigation
The public blog list and article detail SHALL load and render their current route's content when reached through client-side navigation, not only through a full document load.

#### Scenario: Blog list reached from another public page
- **GIVEN** a visitor starts on a different public page
- **WHEN** the visitor follows an internal link to `/blog` without a full document reload
- **THEN** the skeletons are replaced by published post cards or the appropriate empty/error state

#### Scenario: Article reached from the blog list
- **GIVEN** published post cards are visible on `/blog`
- **WHEN** the visitor follows a post link without a full document reload
- **THEN** the requested article's banner, content, metadata, document title, and description reflect that article's slug

#### Scenario: Visitor returns to the blog list
- **GIVEN** a visitor has navigated from the list to an article
- **WHEN** the visitor returns to `/blog` through client-side navigation
- **THEN** the list renders again from valid session cache or a fresh request without duplicate cards or handlers

### Requirement: Runtime post cards are visibly revealed
Dynamically rendered post cards SHALL reach a computed visible state after rendering and MUST NOT remain at zero opacity because they missed initial page setup.

#### Scenario: Post cards render after asynchronous loading
- **WHEN** the blog inserts fetched post cards into the listing
- **THEN** every card eligible for viewport reveal reaches computed opacity `1`

#### Scenario: Existing reveal behavior remains intact
- **WHEN** the blog page renders its static banner content and dynamic cards
- **THEN** both use the shared reveal behavior without preventing either from becoming visible

### Requirement: Blog listing has a responsive card layout
The blog listing SHALL present runtime post cards in a responsive grid on the fixed-dark listing surface: one column below 768px, two columns from 768px, and three columns from 1200px. Cards SHALL use the `--color-search-bg` surface, `--color-search-border` 1px border, `--radius-md` radius, 16:9 cover image, and hover/focus affordance without layout shift or overflow.

#### Scenario: Listing on a narrow viewport
- **GIVEN** a viewport width of 320px or 375px
- **WHEN** published post cards are rendered
- **THEN** cards stack in a single-column layout without horizontal page overflow

#### Scenario: Listing on a tablet viewport
- **GIVEN** a viewport width of 768px
- **WHEN** published post cards are rendered
- **THEN** the grid exposes two column tracks

#### Scenario: Listing on a desktop viewport
- **GIVEN** a desktop viewport (1200px or wider) and at least one published grid post
- **WHEN** the listing is rendered
- **THEN** the posts are distributed across three grid column tracks with consistent spacing

#### Scenario: Card interaction affordance
- **WHEN** a visitor hovers or keyboard-focuses an interactive card element
- **THEN** the card or link exposes a visible affordance without obscuring its content or changing the page layout
- **AND** transitions are disabled under `prefers-reduced-motion: reduce`

#### Scenario: Existing filtering hooks remain intact
- **GIVEN** cards rendered into `#postsGrid`
- **WHEN** the existing search or `?category=` filtering runs
- **THEN** cards still expose `.post-card`, `data-title`, `data-category`, and the existing title/meta/category/excerpt/CTA hooks so filtering continues to hide and show cards without changes to the search logic

### Requirement: Blog status states are readable and styled
Blog loading, empty, error, retry, and no-results states SHALL be visibly styled and readable in both supported themes.

#### Scenario: Empty or error state replaces loading
- **WHEN** the blog finishes with no published posts or a failed request
- **THEN** the corresponding empty or error message is visible in a readable container instead of an unstyled text fragment

#### Scenario: Existing search behavior displays no results
- **WHEN** the existing search/filter behavior displays the no-results element
- **THEN** the message has readable, visible styling and does not overlap the listing

#### Scenario: Retry remains available after navigation
- **GIVEN** the blog shows its request-error state after client-side navigation
- **WHEN** the visitor activates retry once
- **THEN** exactly one recovery attempt starts and its result replaces the error state

### Requirement: Blog index banner uses compact dark redesign
The Blog index `/blog` SHALL render a compact, flat `#24053D` banner with no photo background and no `70vh` hero height. Its single heading SHALL be `Bitácora para negocios que nunca cierran.` with `nunca cierran.` in `#FF0181`, and it MUST NOT render a separate subtitle. The article-detail banner and listing behavior remain unchanged.

#### Scenario: Blog index heading and accent match the reference
- **WHEN** a visitor loads `/blog`
- **THEN** the banner exposes the heading `Bitácora para negocios que nunca cierran.`
- **AND** the text `nunca cierran.` uses the `#FF0181` accent color
- **AND** the banner renders no separate subtitle element
- **AND** the document contains exactly one `<h1>`, which is the Blog banner title

#### Scenario: Blog index banner is compact and flat
- **WHEN** the `/blog` banner renders
- **THEN** its background is the flat `#24053D` surface with no background photo rendered
- **AND** its height is determined by content and padding rather than a `70vh` minimum height
- **AND** the banner content becomes visible during the existing reveal behavior

#### Scenario: Article-detail banner remains unchanged
- **WHEN** a visitor opens `/blog/<slug>`
- **THEN** the article-detail banner continues to use the existing cover or default blog banner image behavior
- **AND** the Blog index redesign does not alter article-detail routes or banner markup

### Requirement: Blog index search pill places the magnifier inside the Buscar button
The Blog index banner SHALL present a pill-shaped search control with a `#2D0A4A` surface and a pill `Buscar` submit button using `#C40062`. The magnifying-glass icon MUST be rendered inside the `Buscar` button and NOT inside the input. The input MUST use the placeholder `Busca por tema, rubro o palabra clave…`.

#### Scenario: Pill search structure and icon placement
- **WHEN** a visitor loads `/blog`
- **THEN** the banner contains a pill-shaped search form with one text input and one `Buscar` submit button
- **AND** the magnifying-glass icon is rendered inside the `Buscar` button
- **AND** the input contains no magnifying-glass icon
- **AND** the input placeholder reads `Busca por tema, rubro o palabra clave…`

#### Scenario: Existing search filtering remains intact
- **WHEN** a visitor types a query or submits the `Buscar` button on `/blog`
- **THEN** post cards filter by title or category exactly as before
- **AND** the `q` URL parameter updates as before
- **AND** the no-results state appears when no card matches

#### Scenario: Category query filtering remains intact
- **WHEN** a visitor loads `/blog?category=<category>`
- **THEN** the existing category filtering continues to hide non-matching cards

#### Scenario: Pill search is accessible and responsive
- **WHEN** the search control is rendered on desktop and narrow viewports
- **THEN** the form exposes an accessible search landmark and name, the input has an accessible label, and the decorative icon is hidden from assistive technology
- **AND** the control remains operable with visible keyboard focus and does not cause horizontal overflow at `320px` or `375px`
- **AND** text and button contrast meets WCAG AA

### Requirement: Latest published article featured section
The `/blog` page SHALL render a featured section directly below the Blog banner showing the published article with the most recent publication date, and MUST exclude that same article from the main posts grid. Publication dates SHALL use `published_at` with the existing `created_at`/`updated_at` fallback already exposed as the blog view's publication timestamp.

#### Scenario: Featured article is selected by publication date
- **GIVEN** the blog has several published articles with different publication dates
- **WHEN** the listing finishes loading
- **THEN** the featured section displays the article with the latest timestamp
- **AND** that article does not appear among the main grid cards

#### Scenario: Featured article shows its content and metadata
- **GIVEN** a selected latest article with title, content, category, publication date, and a resolved cover URL
- **WHEN** the featured section renders
- **THEN** it shows the title as a heading, a category badge, the publication date in short format, a derived excerpt, the cover image as the article link target for keyboard users, and a `Leer artículo` call to action linking to `/blog/<slug>`

#### Scenario: Missing badge or cover degrades gracefully
- **GIVEN** the latest article has no resolved category or no `cover_url`
- **WHEN** the featured section renders
- **THEN** the category badge is omitted without leaving an empty element
- **AND** the featured card uses the default blog banner image as its cover

#### Scenario: No published articles
- **GIVEN** the public articles request returns an empty list
- **WHEN** the listing resolves
- **THEN** the featured section is not shown and the existing empty-state message is displayed

### Requirement: Featured section respects active search and category filters
The latest-article featured section SHALL be hidden whenever a search query (`q`) or category filter (`category`) is active, and SHALL reappear when no filter is active. Filtering SHALL continue to operate on the main grid cards only.

#### Scenario: Search query hides the featured section
- **GIVEN** the featured section is visible on `/blog`
- **WHEN** the visitor types a non-empty search query or loads `/blog?q=<term>`
- **THEN** the featured section is hidden and only matching grid cards are considered for the no-results state

#### Scenario: Category filter hides the featured section
- **GIVEN** the visitor loads `/blog?category=<category>`
- **WHEN** the listing finishes loading
- **THEN** the featured section is hidden and the existing grid category filtering remains unchanged

#### Scenario: Clearing filters restores the featured section
- **GIVEN** the featured section is hidden because a search query or category filter is active
- **WHEN** the visitor clears the query and no category filter remains
- **THEN** the featured section becomes visible again

### Requirement: Featured section handles loading, error, cache, and navigation states
The featured section SHALL present a loading skeleton while blog posts load, MUST stay hidden during request-error handling, SHALL render from the existing session cache without an additional articles request, and SHALL render exactly once after client-side navigation back to `/blog`.

#### Scenario: Loading skeleton before content
- **GIVEN** session storage has no valid blog cache
- **WHEN** the visitor opens `/blog`
- **THEN** a loading skeleton is shown in the featured area until the listing resolves
- **AND** the resolved featured article replaces the skeleton

#### Scenario: Request error keeps the featured section hidden
- **GIVEN** the articles request fails
- **WHEN** the existing error state renders with its retry action
- **THEN** the featured section is hidden
- **AND** a successful retry renders the featured article alongside the grid

#### Scenario: Cached and soft-navigated blog renders one featured section
- **GIVEN** the visitor already loaded `/blog` within the session cache window or navigated away and back without a full reload
- **WHEN** the listing renders again
- **THEN** the featured section shows one latest article without duplicating its markup

### Requirement: Featured section is responsive and accessible
The featured section SHALL use a two-column image/content layout on desktop and a single stacked column on mobile, MUST NOT cause horizontal overflow at 320px and 375px viewports, and MUST meet WCAG AA contrast with visible keyboard focus. The `/blog` document MUST contain exactly one `<h1>`.

#### Scenario: Desktop and mobile layouts
- **GIVEN** the featured section renders on a desktop viewport
- **WHEN** its layout is measured
- **THEN** image and content appear side by side
- **AND** on a 320px or 375px viewport they stack without horizontal page overflow

#### Scenario: Heading structure and keyboard access
- **WHEN** a visitor navigates `/blog` with a keyboard
- **THEN** the document contains exactly one `<h1>` and the featured title uses a lower heading level
- **AND** the featured links are focusable with a visible focus indicator
- **AND** text and the call to action meet WCAG AA contrast

### Requirement: Blog listing uses a fixed-dark gallery surface and header
The `/blog` listing and its closing CTA SHALL render on a fixed `--color-dark` surface with white text regardless of `data-theme`, consistent with the fixed-dark Header and Blog banner. The listing SHALL show a gallery header row with an `<h2>` `Artículos recientes` on the left and an aquamarine counter on the right, outside `#postsGrid`.

#### Scenario: Listing surface is fixed dark in both themes
- **GIVEN** the site is rendered with `data-theme="light"` or `data-theme="dark"`
- **WHEN** a visitor opens `/blog`
- **THEN** the listing section and CTA render on the `--color-dark` background with white text in both themes

#### Scenario: Header shows heading and grid post count
- **GIVEN** the blog has published posts and one is excluded as the featured latest article
- **WHEN** the grid finishes rendering
- **THEN** the header shows `Artículos recientes` as an `<h2>` and a counter with the grid post count (excluding the featured article) formatted as `N artículos`

#### Scenario: Singular counter
- **GIVEN** the grid renders exactly one post after excluding the featured article
- **WHEN** the grid finishes rendering
- **THEN** the counter reads `1 artículo`

#### Scenario: Single page h1 is preserved
- **WHEN** `/blog` renders with posts
- **THEN** the document contains exactly one `<h1>`, which is the Blog banner title, and the listing/CTA headings are `<h2>` or `<h3>`

### Requirement: Blog cards display category, author, and publication date
Each grid card SHALL present a category badge (omitted when the post has no category), the author byline, and the short publication date in its meta row, plus a white bold title, a muted excerpt, and a full-width pill `Leer artículo →` CTA linking to `/blog/<slug>`.

#### Scenario: Card renders full metadata
- **GIVEN** a published grid post with category, author, and publication date
- **WHEN** its card is rendered
- **THEN** the meta row contains the category badge, the author `Gabriel Zavando`, and a `<time>` element with `datetime` and short label such as `20 dic 2026`
- **AND** the card title is a heading linking to `/blog/<encoded-slug>`
- **AND** the CTA reads `Leer artículo` and links to `/blog/<encoded-slug>`

#### Scenario: Missing category is omitted
- **GIVEN** a grid post without a category
- **WHEN** its card is rendered
- **THEN** no empty badge element is rendered

#### Scenario: Badge tone is deterministic per category
- **GIVEN** two grid posts with the same category name
- **WHEN** their cards are rendered
- **THEN** both badges use the same approved brand accent palette
- **AND** a different category deterministically maps to one of the two brand palettes without per-render randomness

#### Scenario: Card text meets WCAG AA
- **WHEN** a grid card is rendered
- **THEN** the title, excerpt, meta text, badge text, and CTA text meet WCAG AA contrast against their backgrounds

### Requirement: Blog listing closing CTA section
The `/blog` page SHALL render a closing CTA card below the posts grid with a circular portrait image, the eyebrow `VALPARAÍSO · CHILE`, the `<h2>` headline `¿Conversamos sobre tu WhatsApp en 20 minutos?`, and a pill link `Agendar Sesión de Diagnóstico` pointing to `/contacto`.

#### Scenario: Closing CTA structure and copy
- **WHEN** `/blog` finishes rendering
- **THEN** a CTA card appears after the listing grid with the eyebrow `VALPARAÍSO · CHILE`
- **AND** an `<h2>` with the text `¿Conversamos sobre tu WhatsApp en 20 minutos?`
- **AND** a link labeled `Agendar Sesión de Diagnóstico` with `href="/contacto"`

#### Scenario: Circular portrait reserves space
- **WHEN** the closing CTA renders
- **THEN** the portrait is clipped to a circle with an aquamarine ring and has explicit width and height to avoid layout shift

#### Scenario: CTA is responsive and accessible
- **GIVEN** viewports of 320px and 375px
- **WHEN** `/blog` renders
- **THEN** the CTA stacks without horizontal page overflow and its text/button meet WCAG AA contrast
