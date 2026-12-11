# Design — fix-public-blog-contract

## Context

La API expone un contract público ya documentado (api-spec.yml + capability
`article-tiptap-content`): `GET /api/v1/articles` (anónimo → solo published, `limit`
máx 100 por `QueryArticlesDto`), `GET /api/v1/articles/slug/:slug` (solo published,
404 en otro caso) y `GET /api/v1/categories` / `GET /api/v1/categories/:id` (públicos).
El frontend del blog nunca se alineó a él: llama rutas inexistentes y espera un shape
inventado. Este change alinea el frontend al contract existente sin tocar la API.

Tipos canónicos: `@webastro/shared-types` ya define `Article`, `Category`,
`TiptapNode/TiptapMark/TiptapJSON`; apps/web ya depende del paquete. El frontend importa
esos tipos en vez de redefinirlos.

## Decisions

### D1 — Contrato unificado: consumir `/api/v1/articles` directo (sin adaptador `/blog/posts`)
Un adaptador `/blog/posts` exigiría código nuevo en NestJS (serializar Tiptap→HTML,
enriquecer category/author) y actualizar api-spec.yml — que este change difiere. El
endpoint público ya existe, está especado y la API fuerza `status=published` para
anónimos. Decisión confirmada por el usuario.

### D2 — Renderizado Tiptap JSON → HTML en cliente, renderer propio sin dependencias nuevas
`src/lib/tiptap-html.ts` con `renderTiptapToHtml(doc)` y `extractTiptapText(doc)`.
- Node set soportado (el del editor admin: StarterKit + Image): `paragraph`,
  `heading` (level 1–6), `bulletList`, `orderedList`, `listItem`, `blockquote`,
  `codeBlock`, `horizontalRule`, `hardBreak`, `image` (attrs `src`/`alt`/`title`).
- Marks: `bold`, `italic`, `strike`, `code`, `underline`, `link` (`href` +
  `rel="noopener noreferrer"` + `target="_blank"`).
- Whitelist estricta: attrs no listados se ignoran; nodos desconocidos se omiten
  (con su contenido); marks desconocidos se ignoran; todo texto y valores de atributo
  se escapan (`& < > " '`).
- Cero dependencias nuevas (`@tiptap/html` o similar añadiría peso al bundle público y
  `tests/validation/dependency-audit.test.ts` bloquea deps no aprobadas).
- El mapper de blog-fetch llama al renderer, de modo que `BlogPost.content` sigue siendo
  un string HTML y el view code no cambia de shape.

### D3 — Sanitizador compartido con limpieza de atributos `on*`
`src/lib/blog-sanitize.ts` unifica los dos `sanitizeContent()` duplicados inline y añade
la eliminación de atributos `on\w+` (comillados y sin comillas), exigida por la spec.
Es defensa-en-profundidad sobre el output del renderer (que ya es whitelist-based).

### D4 — Mapeo Article → vista BlogPost (blog-fetch.ts)
La interfaz `BlogPost` del frontend se mantiene (view code estable) pero se ensambla
desde el contract real:
- `category`: `GET /api/v1/categories` (público) → mapa id→nombre, embebido en el
  post mapeado. Si el fetch de categorías falla, se mapea a null (degradación sin chip).
- `author`: byline constante `Gabriel Zavando` — `GET /api/v1/users` es admin-only y el
  sitio tiene autor único (decisión del usuario). Temporal hasta que la API exponga
  nombres de autor (change futuro).
- `excerpt`: derivado de `extractTiptapText(content)`, truncado a 150 chars + "..."
  (la API no tiene campo excerpt).
- `coverImage`: `cover_media_id` se usa solo si es URL http(s) (api-spec: "ID de media o
  URL temporal de portada"); si es ID de media no hay endpoint público para resolverlo
  (módulo `media/` sin controller) → null → fallback al banner por defecto.
- `publishedAt` = `created_at` (fallback `updated_at`) — la API no tiene publishedAt.
- `published` = `status === 'published'` (defensivo; la API ya fuerza published para
  anónimos).
- Caché: se mantiene clave `blog_posts_cache` + TTL 5 min, pero almacena los posts
  YA MAPEADOS (evita re-fetch de categorías en cada render).
- Staging TDD: la tarea 1 implementa endpoint + envelope + caché con el mapper básico
  (`content: ''`, `excerpt: ''`, `category: null`); las tareas 2 (renderer) y 4 (mapeo)
  completan el mapper guiadas por sus tests RED.

### D5 — Paginación: una sola llamada `?limit=100`
`QueryArticlesDto` limita `limit` a 100. En fase dev no hay >100 posts publicados; si
sucede, el loop de paginación se implementa en el change futuro de contract. El listado
runtime, `getStaticPaths` y el sitemap usan la misma llamada.

### D6 — Detalle por slug directo (endpoint público)
`fetchBlogPostBySlug(slug)` → `GET /api/v1/articles/slug/:slug` (reemplaza el lookup en
lista cacheada; contenido siempre fresco). 404 → null → UI "Artículo no encontrado".
Categoría del detalle vía `GET /api/v1/categories/:id` (público), con degradación
graceful si falla (sin chip). Confirmado por el usuario.

### D7 — Migración del script de `[...slug].astro` a módulo bundleado
El `<script define:vars>` fuerza `is:inline` (los imports relativos no se bundleean de
forma fiable). Se reemplaza por script bundleado `src/scripts/blog-detail.ts` +
atributo `data-banner-src` en el contenedor para el fallback de portada. `getStaticPaths`
consume el listado real con try/catch → `[]` (el build nunca depende de la API).

### D8 — E2E contract-accurate + servidor fixture zero-dep
Problema: `/blog/<slug>` se genera en build-time (getStaticPaths); `page.route` no puede
interceptar el fetch del build → sin API, la página no existe en el build (fallo latente
actual: tests 5.5/5.6 solo verdes con dev server encendido).
Solución (elegida por el usuario): `tests/validation/e2e/fixtures/contract-api-server.mjs`
— servidor Node sin dependencias que sirve fixtures con el contract EXACTO (envelope
`{data, meta}`, Tiptap JSON, categorías, 404 real). Durante el apply se consolidó en un
**único proceso foreground** que además ejecuta `astro build` como hijo (con
`PUBLIC_API_URL` baked) y luego sirve `dist/` estático en 4321. Motivo: `astro preview`
se daemoniza (detached) y sobrevive al kill de Playwright; con `reuseExistingServer:
false`, un huérfano en 4321 aborta el run siguiente ("port already used") y los traps de
shell no son confiables ante SIGKILL. Con el proceso unificado, el tree-kill de
Playwright limpia ambos puertos de forma determinista (readiness = 503 hasta que el
build termina).

Reparaciones pre-existentes de infraestructura E2E (aprobadas por el usuario durante el
apply, detectadas al ejecutar la suite):
- `channel: 'chrome'` en `playwright-validation.config.ts`: Playwright 1.65 no empaqueta
  Chromium para Ubuntu 20.04 (OS del entorno); se usa el Chrome del sistema.
- `tests/validation/e2e/lighthouse.config.ts`: referenciado por `performance.test.ts`
  pero nunca versionado en git → restaurado con umbrales (performance 85, accessibility
  90, bestPractices 90, seo 90) consistentes con `docs/frontend-standards.md`.

Detalles del E2E de validación:
- `playwright-validation.config.ts` webServer: `node contract-api-server.mjs` con
  readiness en `http://localhost:4321` → getStaticPaths genera slugs reales y el runtime
  hace HTTP real (happy paths SIN page.route).
- `page.route` solo para escenarios de fallo, interceptando las rutas REALES
  (`**/api/v1/articles*` → 500), siguiendo el patrón de `contact.test.ts` /
  `newsletter.test.ts` (que siguen interceptando sus propias rutas, ya que page.route
  tiene precedencia sobre la red → no se ven afectados).
- El fixture server 404ea cualquier ruta no contractual: si el frontend volviera a llamar
  un endpoint fantasma, los tests fallan (enforcement del contract).
- CORS: el runtime consulta cross-origin (4321 → 4318); el fixture server responde con
  `Access-Control-Allow-Origin: *` (igual que la API real en producción).

### D9 — Convención de URLs y corrección del drift de env vars
El código usa rutas completas `/api/v1/...` con `PUBLIC_API_URL` como base SIN versión
(consistente con las llamadas de leads y `docs/deployment.md`
`PUBLIC_API_URL=https://api.tudominio.com`). `.env.example`, `LOCAL_DEV.md` y
`link-api-local-dev.sh` documentan `PUBLIC_API_URL=.../api/v1` → doble prefijo
(`api/v1/api/v1/...`). Se corrigen estos drifts (sin cambiar código: la convención del
código ya es la correcta).

### D10 — Sitemap al contract real
`src/pages/sitemap.xml.ts` (endpoint prerendered en SSG: el fetch ocurre en build):
consume `GET /api/v1/articles?limit=100`, deserializa envelope, filtra
`status === 'published'`, `lastmod` desde `updated_at` || `created_at` (ISO strings; se
elimina el parsing `updatedAt._seconds` de Firestore y el fallback muerto
`http://localhost:8080`). Se extrae `buildSitemapXml()` a `src/lib/sitemap-builder.ts`
para unit tests.

## Testing strategy

- Unit (Vitest + jsdom, colocation `src/**`): `tiptap-html.test.ts` (nodos, marks,
  escaping, whitelist, texto plano), `blog-sanitize.test.ts` (script/style/estructurales,
  **on\***, markup seguro preservado), `blog-fetch.test.ts` (envelope, mapeo, caché,
  by-slug, errores — con `vi.mock` de api-client), `sitemap-builder.test.ts`.
- E2E validación (build+preview + fixture server): `blog.test.ts` reescrito — render
  desde Tiptap JSON, categoría visible, byline, caché sin segundo fetch, detalle +
  document.title, filtro `?category=`, error 500 → cloud_off + Reintentar.
- Gates: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint`, grep de endpoints fantasma = 0,
  `openspec validate --strict`.

## Out of scope / future work (explícito)

- Paginación >100 posts publicados (loop de páginas).
- Resolución de `cover_media_id` como ID de media (requiere endpoint público de media o
  enriquecimiento en la respuesta — change futuro de contract/API).
- Nombres de autor reales (byline constante hasta que la API los exponga).
- `docs/api-spec.yml` (ya correcto; sin cambios).
- Header `Cache-Control` del sitemap en hosting estático (lo sirve nginx; comportamiento
  actual sin cambios).
- Fix del drift de `PUBLIC_API_URL` en staging ya desplegado (si aplica) — solo se
  corrigen los ejemplos/docs/scripts de este repo.
