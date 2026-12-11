## Why

El blog público (apps/web) tiene frontend completo (caché 5 min, skeletons, filtros,
sanitizador) pero consume endpoints fantasma que no existen en la API real:
`/api/v1/blog/posts` (listado y getStaticPaths) y `/blog` (sitemap). La API expone
`GET /api/v1/articles` público (anónimo → solo published), `GET /api/v1/articles/slug/:slug`
y `GET /api/v1/categories`, ya documentados en `docs/api-spec.yml` y en la capability
`article-tiptap-content`. Además, el frontend espera un shape inventado (content como
HTML string, category/author como nombres, campo published, publishedAt) que no coincide
con el contrato real (Tiptap JSON, category_id, author_id, status). Los E2E mockean la
ruta fantasma, por lo que están verdes sin validar nada, y el sanitizador no limpia
atributos `on*` como exige la spec actual. Estamos en fase de desarrollo (sin contenido
en producción): es el momento de implementar el contract pendiente correctamente.

## What Changes

- `src/scripts/blog-fetch.ts` consume `GET /api/v1/articles?limit=100`, deserializa el
  envelope `{ data, meta }` y mapea `Article` (Tiptap JSON, category_id, status) a la
  vista del blog: categoría por nombre vía `GET /api/v1/categories`, byline constante
  "Gabriel Zavando", excerpt derivado del texto Tiptap (≤150), cover solo si
  `cover_media_id` es URL http(s) (fallback banner), `publishedAt` = `created_at`
  (fallback `updated_at`). Caché sessionStorage 5 min (clave `blog_posts_cache`) se
  mantiene, cacheando los posts ya mapeados.
- Nuevo renderer cliente Tiptap JSON → HTML (`src/lib/tiptap-html.ts`), tipado con
  `@webastro/shared-types`, whitelist de nodos/marks (StarterKit + Image del editor
  admin), texto y atributos escapados, cero dependencias nuevas.
- Sanitizador unificado en `src/lib/blog-sanitize.ts` (extraído de los duplicados inline)
  que además elimina atributos `on*` (cierra el gap de la spec).
- Detalle `/blog/<slug>`: getStaticPaths consume el listado real; en runtime pasa a
  `GET /api/v1/articles/slug/:slug` (contenido fresco, sin depender del caché de lista);
  script `define:vars` (inline, imports no bundleados) migrado a módulo bundleado.
- Sitemap consume el endpoint real + envelope, filtra `status === 'published'` y deriva
  `lastmod` de `updated_at`/`created_at` ISO (antes esperaba `updatedAt._seconds` de
  Firestore sobre un endpoint inexistente).
- E2E reescrito contra el contract real: servidor fixture zero-dep
  (`tests/validation/e2e/fixtures/contract-api-server.mjs`) iniciado por el webServer de
  Playwright antes del build (`PUBLIC_API_URL` → fixture), de modo que getStaticPaths
  genera slugs reales y el runtime consulta HTTP real; `page.route` solo para casos de
  error sobre las rutas reales. Esto además corrige el fallo latente: sin este cambio,
  `/blog/<slug>` no existe en el build sin API (tests 5.5/5.6 solo pasaban con un dev
  server encendido vía `reuseExistingServer`).
- Corrección de drifts de documentación: `docs/data-model.md` (línea ~83 afirma que
  `/blog` / `/blog/posts` existen como alias — falso; vista BlogPost reescrita al contrato
  real), `docs/design/LOCAL_DEV.md`, `apps/web/.env.example` y
  `apps/web/scripts/link-api-local-dev.sh` (endpoints reales + convención `PUBLIC_API_URL`
  sin `/api/v1`, consistente con `docs/deployment.md` y las llamadas de leads).
- Cero cambios en `apps/api`, `apps/admin` y `docs/api-spec.yml` (este último ya documenta
  el contrato real correctamente).

## Capabilities

### New Capabilities

(Ninguna. Se modifica una capacidad existente.)

### Modified Capabilities

- `blog-content`: origen de datos pasa al contract real (`/api/v1/articles` + envelope);
  posts individuales cargan desde `/api/v1/articles/slug/:slug`; sanitización gana
  cobertura verificada de atributos `on*`; sitemap consume el endpoint real; se añaden
  renderizado Tiptap cliente y mapeo Article → vista del blog (categoría, byline, excerpt,
  cover, fechas).

## Impact

- Código afectado (solo apps/web): `src/scripts/blog-fetch.ts` (reescritura),
  `src/lib/tiptap-html.ts` (nuevo), `src/lib/blog-sanitize.ts` (nuevo),
  `src/lib/sitemap-builder.ts` (nuevo), `src/scripts/blog-detail.ts` (nuevo),
  `src/pages/blog/index.astro`, `src/pages/blog/[...slug].astro`,
  `src/pages/sitemap.xml.ts`, `tests/validation/e2e/blog.test.ts` (reescritura),
  `tests/validation/e2e/fixtures/contract-api-server.mjs` (nuevo),
  `playwright-validation.config.ts` (webServer), tests unitarios nuevos.
- Docs: `docs/data-model.md`, `docs/design/LOCAL_DEV.md`, `apps/web/.env.example`,
  `apps/web/scripts/link-api-local-dev.sh`.
- Specs: delta de `blog-content` (se sincroniza al archivar).
- No afecta: `apps/api` (contrato intacto), `apps/admin`, `docs/api-spec.yml`.
- Riesgos acotados (documentados en design.md): paginación >100 posts, `cover_media_id`
  como ID de media sin endpoint público, `author_id` sin resolución pública (byline
  constante hasta un cambio futuro de API).
