## 1. Contrato y envelope (blog-fetch)

- [x] 1.1 RED: crear `apps/web/src/scripts/blog-fetch.test.ts` — con `vi.mock` de
  `src/lib/api-client`: (a) `fetchBlogPosts` llama `GET /api/v1/articles?limit=100`,
  (b) deserializa el envelope `{ data: Article[], meta }` y devuelve los posts,
  (c) propaga `ApiError` si la API falla, (d) caché 5 min en `sessionStorage` clave
  `blog_posts_cache`. Verificación: `pnpm --filter @webastro/web test` falla (red).
- [x] 1.2 GREEN: reescribir `src/scripts/blog-fetch.ts` importando
  `Article`/`Category`/`TiptapJSON` de `@webastro/shared-types`, con interfaces locales
  `ArticlesListResponse`/`CategoriesListResponse` y consumo del endpoint real
  (cero referencias a `/api/v1/blog/posts`). Verificación: tests 1.1 verdes;
  `pnpm --filter @webastro/web test` exit 0.

## 2. Renderer Tiptap JSON → HTML

- [x] 2.1 RED: crear `apps/web/src/lib/tiptap-html.test.ts` — doc Tiptap con paragraph,
  heading (1–6), bulletList/orderedList/listItem, blockquote, codeBlock, horizontalRule,
  hardBreak, image (src/alt/title) y text+marks (bold/italic/strike/code/underline/link)
  → HTML esperado; texto `<script>alert(1)</script>` se escapa; attrs fuera de whitelist
  (p.ej. `onclick` en image) se ignoran; nodo desconocido se omite con su contenido;
  `extractTiptapText` concatena texto plano. Verificación: suite falla (red).
- [x] 2.2 GREEN: implementar `apps/web/src/lib/tiptap-html.ts`
  (`renderTiptapToHtml`, `extractTiptapText`) tipado con shared-types, whitelist +
  escaping, sin dependencias nuevas (respeta `tests/validation/dependency-audit.test.ts`).
  Verificación: tests 2.1 verdes; `pnpm --filter @webastro/web build` sin errores de tipos.

## 3. Sanitizador HTML con atributos on*

- [x] 3.1 RED: crear `apps/web/src/lib/blog-sanitize.test.ts` — elimina bloques
  `<script>`/`<style>`, tags estructurales (html/head/body/meta/link/title/DOCTYPE/xml) y
  atributos `on*` (onclick/onload/onerror, comillados y sin comillas); preserva markup
  seguro (`<p>`, `<a href>`, `<img src/alt>`). Verificación: suite falla (red).
- [x] 3.2 GREEN: implementar `apps/web/src/lib/blog-sanitize.ts` unificando los dos
  `sanitizeContent()` inline duplicados + limpieza de `on*`. Verificación: tests 3.1
  verdes.

## 4. Mapeo Article → vista BlogPost

- [x] 4.1 RED: extender `blog-fetch.test.ts` con tests de mapeo: `category_id` → nombre
  vía `GET /api/v1/categories` (fallo de categorías → category null); byline
  "Gabriel Zavando"; excerpt desde texto Tiptap truncado a 150 + elipsis; `cover_media_id`
  URL http(s) → coverImage, si no → null; `publishedAt` = `created_at` (fallback
  `updated_at`); `published` = `status === 'published'`; el caché almacena posts YA
  mapeados. Verificación: suite falla (red).
- [x] 4.2 GREEN: implementar `articleToBlogPost` + fetch de categorías en blog-fetch.
  Verificación: tests verdes.

## 5. Post individual por slug

- [x] 5.1 RED: tests de `fetchBlogPostBySlug(slug)` — llama
  `GET /api/v1/articles/slug/:slug`, deserializa `{ data }`, mapea el artículo; 404 →
  `null`; error de red → `ApiError`; categoría del detalle vía
  `GET /api/v1/categories/:id` con degradación graceful si falla. Verificación: suite
  falla (red).
- [x] 5.2 GREEN: implementar en blog-fetch (reemplaza el lookup en lista cacheada).
  Verificación: tests verdes.

## 6. E2E de contrato real (fixture server) — RED de integración

- [x] 6.1 Crear `apps/web/tests/validation/e2e/fixtures/contract-api-server.mjs`
  (zero-dep, puerto 4318, CORS `Access-Control-Allow-Origin: *`):
  `GET /api/v1/articles?limit=100` → `{ data: [...articles con Tiptap JSON...], meta }`;
  `GET /api/v1/articles/slug/:slug` → `{ data }` | 404 contract;
  `GET /api/v1/categories` y `GET /api/v1/categories/:id`; cualquier otra ruta → 404
  (enforcement del contract). Verificación: `node contract-api-server.mjs &` +
  `curl localhost:4318/api/v1/articles` responde 200 con envelope; `curl` a ruta
  fantasma responde 404.
- [x] 6.2 Actualizar `apps/web/playwright-validation.config.ts` (webServer): iniciar el
  fixture server y construir con `PUBLIC_API_URL=http://localhost:4318`
  (`pnpm build && pnpm preview`). Verificación: el build de validación con el
  fixture server + `PUBLIC_API_URL` completan exitosamente y `pnpm preview`
  sirve el sitio; la generación de `/blog/<fixture-slug>` se verifica en 7.2,
  cuando `getStaticPaths` consume el endpoint real.
- [x] 6.3 Reparación pre-existente A: crear `apps/web/tests/validation/e2e/lighthouse.config.ts`
  exportando `lighthouseThresholds` (performance 85, accessibility 90, bestPractices 90,
  seo 90) — el archivo es referenciado por `performance.test.ts` pero nunca existió en
  git, rompiendo la carga de toda la suite de validación (detectado durante el apply;
  `docs/frontend-standards.md` lista este archivo como test de validación esperado).
  Verificación: `pnpm exec playwright test --config playwright-validation.config.ts
  --list` enumera los tests de la suite completa sin error de import.
- [x] 6.4 Reparación pre-existente B: añadir `channel: 'chrome'` al proyecto chromium de
  `apps/web/playwright-validation.config.ts` — Playwright 1.65 no soporta Ubuntu 20.04
  para su Chromium empaquetado; se usa el Chrome de sistema (`/usr/bin/google-chrome`).
  Verificación: la suite blog E2E lanza el navegador sin error de executable.
- [x] 6.5 RED: reescribir `apps/web/tests/validation/e2e/blog.test.ts` contra el
  contract real — happy paths SIN `page.route` (el runtime consulta el fixture server):
  listado renderiza posts desde Tiptap JSON (título, excerpt, categoría, byline), caché
  sessionStorage sin segundo fetch, detalle renderiza contenido + `document.title`,
  filtro `?category=` por nombre; escenarios de fallo con `page.route` sobre las rutas
  reales (`**/api/v1/articles*` → 500 → cloud_off + Reintentar). Verificación: suite
  blog FALLA mientras las páginas llamen endpoints fantasma (el fixture 404ea rutas no
  contractuales) — este es el estado red de la integración.

## 7. Cableado de páginas (GREEN de integración)

- [x] 7.1 Refactorizar `apps/web/src/pages/blog/index.astro`: script usa módulos
  compartidos (blog-fetch), `renderPost` escapa valores interpolados (helper
  `escapeHtml` con unit test), byline constante, `data-category` desde el nombre
  mapeado; eliminar `sanitizeContent` inline duplicado. Verificación: E2E de listado
  (6.3) verde para los escenarios de listado.
- [x] 7.2 Refactorizar `apps/web/src/pages/blog/[...slug].astro`: `getStaticPaths`
  consume `GET /api/v1/articles?limit=100` (envelope, try/catch → `[]`); migrar el
  script `define:vars` a módulo bundleado `src/scripts/blog-detail.ts` con
  `data-banner-src` para el fallback de portada; runtime usa `fetchBlogPostBySlug` +
  `sanitizeBlogHtml`; 404 → "Artículo no encontrado". Verificación: E2E de detalle (6.3)
  verde; suite blog completa verde
  (`pnpm --filter @webastro/web test:validation:e2e -- blog`).

## 8. Sitemap al contract real

- [x] 8.1 RED: crear `apps/web/src/lib/sitemap-builder.test.ts` — builder recibe
  artículos + siteUrl → XML con páginas estáticas + una `<url>` por artículo
  `status === 'published'` y `lastmod` ISO desde `updated_at` || `created_at`.
  Verificación: suite falla (red).
- [x] 8.2 GREEN: extraer `buildSitemapXml()` a `apps/web/src/lib/sitemap-builder.ts` y
  reescribir `apps/web/src/pages/sitemap.xml.ts` consumiendo
  `GET /api/v1/articles?limit=100` (envelope) con `PUBLIC_API_URL` unificado (eliminar
  fallback muerto `http://localhost:8080` y parsing `updatedAt._seconds`). Verificación:
  tests verdes + `dist/sitemap.xml` del build de validación incluye los posts del
  fixture con lastmod ISO.

## 9. Regresión de suite de validación

- [x] 9.1 Ejecutar la suite completa de validación y confirmar cero regresiones
  respecto al baseline: comparar contra una ejecución con el código de páginas original
  (stash del diff, conservando las reparaciones de infra channel/lighthouse). Verificación:
  los tests de blog (6/6) + performance + seo-files verdes, y NINGÚN test que falle deba a
  este change. Resultado verificado: 9 tests fallan en contact/newsletter/seo pero
  fallaban IDÉNTICAMENTE en el baseline (pre-existentes, páginas fuera de scope: 6.2,
  7.1–7.5, 10.2, 10.4×2) → 0 regresiones nuevas. `pnpm test:validation` no puede dar
  exit 0 hasta reparar esos 9 en un change dedicado.

## 10. Limpieza de drifts (docs + scripts)

- [x] 10.1 Corregir `docs/data-model.md`: eliminar la afirmación falsa de alias
  `/blog` / `/blog/posts` (línea ~83) y reescribir la sección "BlogPost (vista cliente)"
  al contract real (contenido HTML renderizado en cliente desde Tiptap JSON; categoría
  vía `/categories`; byline "Gabriel Zavando"; fechas ISO; cover con fallback).
  Verificación: la sección no menciona `/blog/posts` y describe el mapeo real de D4.
- [x] 10.2 Corregir `docs/design/LOCAL_DEV.md`, `apps/web/.env.example` y
  `apps/web/scripts/link-api-local-dev.sh`: endpoints reales
  (`GET /api/v1/articles`, `GET /api/v1/articles/slug/:slug`, `GET /api/v1/categories`)
  y convención `PUBLIC_API_URL` base sin `/api/v1` (rutas completas `/api/v1/...` en
  código, consistente con leads y `docs/deployment.md`). Verificación: grep de
  `blog/posts` en docs/scripts sin resultados; `PUBLIC_API_URL` consistente en los
  tres archivos.

## 11. Criterios de aceptación / gates finales

- [x] 11.1 Ghost-endpoint grep: `grep -rn "api/v1/blog" apps/web/src apps/web/tests
  apps/web/scripts` sin resultados y ninguna llamada API a `/blog` en
  `sitemap.xml.ts`. Verificación: grep vacío (0 endpoints fantasma).
- [x] 11.2 `pnpm -r test` verde (api + web + admin). Verificación: exit 0.
- [x] 11.3 `pnpm -r build` verde. Verificación: exit 0.
- [x] 11.4 `pnpm -r lint` verde (donde el script exista). Verificación: exit 0.
- [x] 11.5 Validar el change: `pnpm exec openspec validate fix-public-blog-contract
  --strict`. Verificación: 0 failed.
