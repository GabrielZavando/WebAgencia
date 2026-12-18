# Data Model — WebAstro (unificado)

> **Fuente de verdad del dominio** para el monorepo. Las entidades de backend
> (Firebase Firestore + Supabase PostgreSQL) son canónicas; el Frontend (Astro) las
> **consume** vía API y mantiene vistas cliente documentadas en
> [Vista consumida por el Frontend](#vista-consumida-por-el-frontend-web).
> Las [Entidades planeadas](#entidades-planeadas-futuro) aún no tienen backend.

## Backend — Firebase Firestore

---

### User

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string (Firebase UID) | Identificador único (Firebase Auth UID) |
| email | string | Email del usuario |
| full_name | string | Nombre completo |
| role | string | Rol del usuario: `admin` \| `editor` |
| avatar_url | string (nullable) | URL pública del medio usado como avatar (colección `media`) o `null` si el usuario no tiene avatar |
| is_active | boolean | Si el usuario está activo |
| created_at | Timestamp | Fecha de creación |
| updated_at | Timestamp | Última modificación |

**Colección:** `users`

**Keying canónico:** el doc ID es el **Firebase Auth UID** (`users/{uid}`), no un auto-ID. Toda escritura de perfil (seed `scripts/create-admin-user.ts`, provisión en `POST /auth/login`) es idempotente vía `.set()`/`.update()` sobre ese doc. El campo `email` permanece indexado para queries existentes (`existsByEmail`, migración de perfiles legacy). Los perfiles legacy con doc ID auto-generado se normalizan a `users/{uid}` en el primer login y en la re-ejecución del seed.

**Reglas de negocio:**
- `avatar_url` almacena la URL pública de un documento `media` (relación débil, sin foreign key: si el medio se elimina, la URL queda colgante y la vista previa del perfil debe degradar a placeholder)
- El perfil propio se actualiza vía `PATCH /api/v1/auth/me`, que solo acepta `full_name` y `avatar_url`; `role`, `is_active` y `email` solo se modifican por un admin vía `PATCH /api/v1/users/{id}`
- `avatar_url: null` en el body del `PATCH /api/v1/auth/me` remueve el avatar actual; omitir el campo lo deja intacto

---

### Role

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string | Identificador único |
| name | string | Nombre del rol: `admin` \| `editor` |
| permissions | string[] | Lista de permisos |
| created_at | Timestamp | Fecha de creación |

**Colección:** `roles`

---

### Category

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string | Identificador único (Firestore auto-ID) |
| name | string | Nombre de la categoría |
| slug | string (único, indexado) | Slug URL-amigable |
| description | string (nullable) | Descripción opcional |
| created_at | Timestamp | Fecha de creación |
| updated_at | Timestamp | Última modificación |

**Colección:** `categories`

---

### Article

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string | Identificador único (Firestore auto-ID) |
| title | string | Título (5-150 caracteres) |
| slug | string (único, indexado) | Slug URL-amigable |
| content | Object (Tiptap JSON) | Cuerpo del artículo en formato Tiptap JSON (`{ type: 'doc', content: TiptapNode[] }`) |
| cover_media_id | string (nullable) | Referencia al documento `media` de la imagen de portada (ver [Media](#media)) |
| category_id | string | Referencia a category |
| tags | string[] (nullable) | Tags en minúsculas, sin espacios |
| status | string | Estado: `draft` \| `published` |
| author_id | string | Referencia a user |
| created_at | Timestamp | Fecha de creación |
| updated_at | Timestamp | Última modificación |
| published_at | Timestamp (nullable) | Marca de la primera publicación (o de la republicación tras despublicar); null mientras nunca se haya publicado. No se limpia al volver a `draft`. |

**Colección:** `articles`

**Índices:**
- `slug` único
- `status` + `created_at` compuesto
- `category_id`

**Nota:** El campo `content` almacena exactamente el objeto JSON que devuelve el editor Tiptap (versión 3.27.1). No se almacena como string plano. El formato es `{ type: 'doc', content: TiptapNode[] }` donde cada nodo puede tener `type`, `attrs`, `content` (anidado) y `marks`.

**Campo derivado `cover_url` (solo respuesta):** las respuestas de artículo incluyen un campo `cover_url` (string \| null) resuelto en tiempo de lectura desde `cover_media_id`: URL del documento `media` referenciado, passthrough del propio valor si es una URL http(s) legada, o null si no hay portada o el medio fue eliminado. **No se persiste** en el documento — no confundir con el histórico `cover_url` deprecado que sí se persistía y fue reemplazado por `cover_media_id`.

**Equivalencia Frontend:** el cliente consume `Article` vía `GET /api/v1/articles` (listado público, solo `published` para anónimos), `GET /api/v1/articles/slug/:slug` (detalle), `GET /api/v1/articles/:id` (solo `published` para llamadores sin rol admin/editor; los borradores requieren sesión admin/editor) y `GET /api/v1/categories` (nombres de categoría). El HTML del post se renderiza en el cliente desde el Tiptap JSON; la vista cliente se documenta en la sección [BlogPost](#vista-consumida-por-el-frontend-web).

---

### Media

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string | Identificador único (UUID generado por la API, coincide con el prefijo del path en Storage) |
| filename | string | Nombre sanitizado del archivo (sin path traversal ni caracteres de control, máx. 255 caracteres) |
| url | string (único) | URL pública determinista del objeto: `https://storage.googleapis.com/{bucket}/media/{uuid}-{filename}` |
| mime_type | string | `image/jpeg` \| `image/png` \| `image/webp` \| `image/gif` \| `application/pdf` |
| size | number | Tamaño en bytes (máx. 5 MB imágenes, 10 MB PDF) |
| uploaded_by | string | UID del usuario autenticado que subió el archivo (siempre del token; nunca del cliente) |
| created_at | Timestamp | Fecha de creación |
| updated_at | Timestamp | Fecha de subida (la metadata no se actualiza; re-upload crea un documento nuevo) |

**Colección:** `media`

**Reglas de negocio:**
- Subida solo vía `POST /api/v1/media` (multipart) por usuarios `admin` o `editor`
- El MIME declarado se verifica contra los magic bytes del archivo recibido; si no coinciden, se rechaza
- El objeto en Storage se guarda como `media/{uuid}-{filename-saneado}` con lectura pública (por objeto, no reglas de bucket)
- Eliminación Firestore-first: si el objeto de Storage ya no existe (media huérfano), el documento se elimina igual
- `articles.cover_media_id` referencia el `id` de un documento `media` (relación débil, sin foreign key)

**Índices:**
- `mime_type`
- `uploaded_by`
- `created_at` (orden por defecto del listado)

## Backend — Supabase PostgreSQL

---

### Lead

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | UUID (PK) | Identificador único |
| email | VARCHAR(255) UNIQUE | Email normalizado |
| full_name | VARCHAR(255) | Nombre sanitizado |
| status | VARCHAR(50) | Estado: `subscriber` \| `contact` |
| metadata | JSONB | event_id, timestamp, form_id, version |
| attribution | JSONB | utm_source, utm_medium, utm_campaign, etc. |
| payload | JSONB | identity_critical, profile_optional, custom_fields |
| created_at | TIMESTAMPTZ | Fecha de creación |
| updated_at | TIMESTAMPTZ | Última modificación |

**Tabla:** `leads`

---

### ContactMessage

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | UUID (PK) | Identificador único |
| lead_id | UUID (FK) | Referencia a leads |
| message | TEXT | Mensaje de contacto |
| created_at | TIMESTAMPTZ | Fecha de creación |

**Tabla:** `contact_messages`

---

## Estructura JSONB para Leads

### Metadata
```json
{
  "event_id": "UUID-v4-generado-por-api",
  "timestamp": "ISO-8601-server-time",
  "form_id": "formulario_newsletter_web OR formulario_contacto_web",
  "version": "1.1"
}
```

### Attribution
```json
{
  "utm_source": "formulario_suscripcion OR formulario_contacto",
  "utm_medium": "web",
  "utm_campaign": null,
  "utm_content": null,
  "utm_term": null,
  "landing_url": null
}
```

### Payload
```json
{
  "identity_critical": {
    "email": "string_normalizado",
    "full_name": "string_sanitizado"
  },
  "profile_optional": {
    "job_title": null,
    "company": "string OR null",
    "phone": null,
    "address": null,
    "industry_sector": null
  },
  "custom_fields": {
    "message": "string (solo en consultas de contacto)",
    "status": "subscriber OR contact"
  }
}
```

## Vista consumida por el Frontend (Web)

El Frontend no escribe en estas entidades; las consume vía API. A continuación se
documenta la **forma cliente** de las entidades backend y los datos que viven en el
propio Frontend.

### Lead (vista cliente → `POST /leads/contact`)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | string (2-120) | Nombre del contacto |
| email | string (email) | Email de contacto |
| phone | string? | Teléfono (opcional) |
| subject | string? | Asunto (opcional) |
| message | string (10+) | Mensaje |
| meta | object? | Telemetría del cliente: userAgent, referrer, page, ts (opcional; aceptada por el DTO, no se persiste) |
| turnstileToken | string? | Cloudflare Turnstile token (opcional; aceptado por el DTO, verificación server-side pendiente) |
| receivedAt | timestamp (server) | Cuándo se recibió |

**Reglas cliente:**
- Anti-spam: honeypot + Turnstile + análisis de contenido (cooldown 2 min en cliente)
- Validación cliente: email regex, longitud mínima/máxima
- El backend normaliza a `Lead` (PostgreSQL) con `status = contact`

### BlogPost (vista cliente → `/api/v1/articles`)

El frontend mapea cada `Article` del contract a esta vista. El campo `content` del
backend (Tiptap JSON) se renderiza a HTML en el cliente con un renderer de whitelist
(`src/lib/tiptap-html.ts`).

| Campo | Tipo | Origen en el contract |
|-------|------|-------------|
| slug | string (PK) | `article.slug` |
| title | string | `article.title` |
| excerpt | string | Derivado del texto plano del contenido Tiptap, truncado a 150 caracteres (la API no tiene campo excerpt) |
| content | string (HTML) | `article.content` (Tiptap JSON) renderizado a HTML en cliente |
| coverImage | string \| null | `article.cover_url` (campo derivado que la API resuelve desde `cover_media_id`); null → fallback al banner del blog |
| category | string \| null | Nombre resuelto vía `GET /api/v1/categories` (mapa id→nombre); null si falla |
| author | string | Byline constante "Gabriel Zavando" (autor único del sitio; la API no expone nombres de autor públicamente) |
| publishedAt | string (ISO) | `article.published_at` (fallback `created_at`, luego `updated_at` para artículos previos al campo) |
| published | boolean | `article.status === 'published'` (defensivo; la API fuerza published para anónimos) |

**Reglas cliente:**
- El listado consume `GET /api/v1/articles?limit=100` y deserializa el envelope `{ data, meta }`
- El detalle consume `GET /api/v1/articles/slug/:slug` (404 → "Artículo no encontrado")
- El contenido se sanitiza en cliente antes de inyectar (strip `<script>`, `<style>`, tags estructurales y atributos `on*` — `src/lib/blog-sanitize.ts`)
- Cache sessionStorage 5 min (clave `blog_posts_cache`) sobre los posts YA mapeados

### SystemConfig (configuración del sitio)

No es una entidad de base de datos; es configuración consumida/leída por el Frontend.

| Campo | Tipo | Descripción |
|-------|------|-------------|
| name | string | Nombre del sitio |
| description | string | Descripción SEO |
| websiteUrl | string (URL) | URL canónica |
| logoUrl | string (URL) | Logo |
| address | string | Dirección física |
| phone | string | Teléfono |
| email | string | Email de contacto |
| social | object | Redes sociales |

**Origen:** `src/config/company.config.ts` (fallback estático) + API vía `src/utils/config.ts`.
**Reglas:**
- El fallback estático siempre debe existir (build SSG no requiere API)
- El cliente intenta obtener config dinámica en runtime pero no bloquea si falla

### Datos estáticos locales (NO son entidades de dominio)

Viven en `src/data/*.json` como datos estáticos del sitio.

| Archivo | Contenido |
|---------|-----------|
| `src/data/services.json` | Lista de servicios / packs (3 paquetes) |
| `src/data/plans.json` | Planes tarifarios |
| `src/data/menu.json` | Items del menú de navegación |

## Entidades planeadas (futuro)

Aún no tienen backend; el Frontend las anticipa en su diseño.

### ClientUser (login admin único)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| email | string (PK) | Único email del admin |
| passwordHash | string | Hash bcrypt/argon2 (backend only — NUNCA expuesto) |
| role | "admin" (literal) | Único rol permitido |
| createdAt | timestamp | Creación |

**Reglas:**
- **Solo 1 usuario admin** en el sistema (no es multi-tenant)
- **No hay endpoint de registro** público
- **No hay UI de recuperación de contraseña** (proceso manual fuera de banda)
- La creación del admin ocurre vía seed/script del backend, no desde el cliente

### AuthSession (login admin)

Respuesta real de `POST /api/v1/auth/login` (la API no emite token; verifica el Firebase ID token recibido en el body):

| Campo | Tipo | Descripción |
|-------|------|-------------|
| data.user.id | string (Firebase UID) | Identificador del admin |
| data.user.email | string | Email del admin |
| data.user.role | "admin" \| "editor" | Rol |
| data.user.full_name | string | Nombre completo |
| meta.message | string | "Inicio de sesión exitoso" |

**Reglas cliente:**
- La sesión la gestiona el client SDK de Firebase Auth (no hay token ni expiración en la respuesta)
- Cada petición autenticada incluye el ID token vigente en el header `Authorization: Bearer` (vía `user.getIdToken()`)
- `data.user.id` es el **Firebase Auth UID** real (el perfil vive keyeado en `users/{uid}`); `GET /api/v1/auth/me` retorna ese mismo id
- El rol de cada request lo resuelve la API en este orden: custom claim `role` del ID token → perfil Firestore `users/{uid}.role` → `'user'` (deny-by-default)
- Frontend NO guarda el token en localStorage para evitar XSS
- Refresh token fuera de alcance (el client SDK renueva el ID token automáticamente)

### DiagnosticSubmission (futuro)

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | string | Identificador |
| answers | object | Respuestas del wizard |
| contact | object | Datos de contacto |
| submittedAt | timestamp | Cuándo se envió |

**Origen:** Formulario dinámico en `src/scripts/diagnostico-form.ts`.
**Reglas:** Validación local antes de POST a `/diagnostico` (endpoint aún no documentado).

## Reglas de negocio del dominio

- Un usuario puede ser `admin` o `editor`
- Solo `admin` puede gestionar usuarios y roles
- `admin` y `editor` pueden crear/editar artículos y categorías
- Un artículo debe tener estado `draft` o `published`
- Slugs de artículos y categorías deben ser únicos y URL-amigables
- Tags se sanitizan a minúsculas y sin espacios
- El status `subscriber` está **reservado** para el flujo de newsletter, diferido hasta que sea prioridad de negocio (sin migración de DB; ver spec `newsletter-double-optin` en openspec)
- Los leads del formulario de contacto tienen status `contact`
- Los mensajes de contacto se vinculan a un lead existente
- **ClienteLead**: un lead nunca se reenvía automáticamente al cliente; es para uso interno
- **Blog visibilidad**: sólo `published === true` aparece en listados y sitemap
- **Login admin**: 1 solo usuario, sin registro público, sin recovery UI
- **Idioma**: contenido del sitio en **español**; nombres de campos de API/datos en **inglés**

## Convenciones de nombres

- Colecciones Firestore: singular, camelCase (`users`, `articles`)
- Tablas PostgreSQL: plural, snake_case (`leads`, `contact_messages`)
- Campos: snake_case en PostgreSQL, camelCase en Firestore
- Tablas backend (NestJS): plural, snake_case, inglés (`leads`, `blog_posts`, `users`)
- Campos FK: `{tabla_referenciada_singular}_id` (`user_id`)
- Timestamps: siempre `created_at` y `updated_at` (backend) → serializados a camelCase en JSON (`createdAt`)
- Slugs: lowercase, separados por guiones
- Validación frontend compartida con backend (mismo schema, doble fuente de verdad)

## Anti-patterns prohibidos

- ❌ Exponer `passwordHash` o `password` en respuestas API
- ❌ Guardar JWT en `localStorage` desde el cliente (XSS)
- ❌ Endpoint público de registro
- ❌ Rol distinto a `admin` en JWT del cliente
- ❌ Persistir datos de Lead en `src/data/` (siempre dinámica API)

## Gestión de Base de Datos

### Supabase PostgreSQL (Leads)

Las tablas de Leads (`leads`, `contact_messages`) se gestionan directamente en Supabase:

- **SDK:** `@supabase/supabase-js` (cliente de Supabase para NestJS)
- **Migraciones:** Se realizan directamente en el Dashboard de Supabase o vía SQL
- **RLS:** Row Level Security se implementará en futuros cambios

```bash
# Las migraciones se hacen directamente en Supabase Dashboard
# O vía SQL en el Editor de SQL de Supabase
```

### Firebase Firestore (Auth, Blog)

Las colecciones de Firebase (`users`, `roles`, `articles`, `categories`) se gestionan vía Firebase Admin SDK.
