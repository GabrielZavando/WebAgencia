## MODIFIED Requirements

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

### Requirement: Sitemap dinámico
The system **SHALL** generar `/sitemap.xml` (endpoint propio `src/pages/sitemap.xml.ts`)
que combina:
- Páginas estáticas: `/`, `/servicios`, `/metodologia`, `/diagnostico`, `/blog`, `/politica-de-privacidad`
- URLs dinámicas `${PUBLIC_API_URL}/api/v1/articles?limit=100` (envelope `{ data, meta }`)
  filtradas por `status === 'published'`

#### Scenario: Build sitemap con posts
- **Given** el backend responde `200` con artículos publicados en `data`
- **When** se ejecuta el build
- **Then** el sitemap contiene todas las páginas estáticas + una entrada por post con
  `lastmod` derivado de `updated_at` o `created_at` (fechas ISO).

## ADDED Requirements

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
