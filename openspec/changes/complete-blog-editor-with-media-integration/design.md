# Design

## Context

El módulo `media` de `apps/api` está completo (4 endpoints con AuthGuard + RolesGuard `admin`/`editor`): subida multipart (`POST /api/v1/media`, campo `file`), listado paginado con filtros (`mime_type`, `uploaded_by`), detalle y eliminación. El entity `Media` expone `id`, `filename`, `url`, `mime_type`, `size`, `uploaded_by`, timestamps.

En `apps/admin`, el CRUD de artículos ya funciona contra la API real: `ArticlesTable` (listado, estado, error, eliminar) y `ArticleForm` (Tiptap, POST/PATCH, slug auto-generado, extracto derivado, Bearer via `getAuthHeaders()`). La portada hoy se captura como URL temporal guardada en `cover_media_id` (spec `cms-admin-panel`, scenario "Portada por URL temporal"). El `Toolbar` de Tiptap no tiene acciones de imagen ni enlace; `ArticleForm` ya monta `@tiptap/extension-image` para renderizar contenido existente.

Restricciones: no modificar `apps/api`; todo el trabajo es frontend admin; TDD estricto; `pnpm -r test/build/lint` verdes.

## Goals / Non-Goals

**Goals:**
- Isla `MediaLibrary`: grid modal con listado paginado, filtro por tipo (imágenes/PDFs), subida con estados y selección de un medio.
- Integración en `ArticleForm`: portada real vía `cover_media_id` + preview, e inserción de PDFs como enlaces en el contenido Tiptap.
- Eliminar `/admin/blog/editor-test`, su isla, tests y el ítem "Editor (prueba)" del sidebar.
- Documentación sincronizada (`docs/api-spec.yml`) y suites de validación actualizadas.

**Non-Goals:**
- Eliminación de medios desde la UI (endpoint existe; se reservará para otro change).
- Editor de texto alternativo del enlace PDF (title/rel) o inserción de imágenes inline en el contenido.
- Cambios en la API pública de web (SSG) ni en el modelo de datos.

## Decisions

1. **MediaLibrary como isla React reutilizable con prop `mode`.**
   `MediaLibraryModal` con props `{ open, onClose, mode: 'cover' | 'pdf', onSelect(media) }`. Dos modos en un componente evita duplicar listado/subida/filtros; `ArticleForm` decide qué hacer con el medio seleccionado.
   - Alternativa descartada: dos componentes separados (duplicación de estados y fetching).

2. **Filtro por tipo mapeado a `mime_type`.**
   "Imágenes" → query `mime_type=image/jpeg` no basta para cubrir png/webp/gif; el filtro de UI agrupa y la consulta de imágenes itera los mime types de imagen (una petición por tipo o filtro client-side sobre el listado paginado). Se elige filtro client-side sobre las páginas ya cargadas + refetch al cambiar de tab, para no depender de múltiples round-trips.
   - Alternativa descartada: `uploaded_by` (no es filtro de tipo).

3. **Portada: estado local + preview.**
   `ArticleForm` guarda `coverMedia: Media | null`; al guardar envía `cover_media_id: coverMedia?.id ?? null`. En modo edición con `cover_media_id` existente, se resuelve el medio con `GET /api/v1/media/:id` (si falla, se muestra placeholder sin bloquear el guardado). La vista previa usa `media.url`.
   - Alternativa descartada: seguir aceptando URL temporal — se elimina por decisión del change.

4. **PDFs como enlaces Tiptap (`@tiptap/extension-link`).**
   Nueva dependencia `@tiptap/extension-link` (no viene en StarterKit). Al seleccionar un PDF en modo `pdf`, se inserta en el cursor un párrafo con un texto-enlace cuyo texto es `filename` y `href` es `media.url`. El enlace persiste dentro de `content` (Tiptap JSON válido) — no hay campo `attachments` en el backend y no se modificará.
   - Alternativa descartada: campo `attachments` custom (requeriría cambiar el DTO/backend, prohibido).

5. **Estados de carga/error (UX):**
   - Listado: skeleton por celda; error → mensaje español + "Reintentar".
   - Subida: indicador en el botón, botón deshabilitado durante upload; errores 400 (tipo/tamaño) muestran el `message` de la API; 401 redirige al login (mismo patrón de `ArticlesTable`).
   - Selección de portada en modo edición: placeholder neutral si el medio no se resuelve.
   - Todo en español latinoamericano neutro, sin datos parciales.

6. **Limpieza de la página de prueba.**
   Se eliminan `/admin/blog/editor-test.astro`, `EditorTest.tsx`, `EditorTest.test.tsx` y las referencias en `Sidebar.astro` (ítem "Editor (prueba)"), `admin/index.astro`, `tests/components/sidebar-render.test.ts` y `tests/validation/admin-cleanup.test.ts`. El acceso a "nuevo artículo" ya existe en el listado (`/admin/articles`).

7. **Dependencia y validación estructural.**
   `@tiptap/extension-link` se agrega a `ALLOWED_NEW_DEPS` en `tests/validation/dependency-audit.test.ts` (mismo patrón que las deps de Tiptap ya aprobadas). Las constantes de clases Tailwind nuevas (grid de medios, estados) viven en `src/styles/class-names.ts` según el umbral del estándar frontend (≥4 tokens o repetición).

8. **Autenticación.**
   Todas las llamadas de media usan `apiClient` + `getAuthHeaders()` (Bearer Firebase ID token), igual que el resto del panel; 401 → redirección a `/login`.

## Risks / Trade-offs

- [Filtro client-side depende de la paginación] → los tab de filtro refrescan desde la página 1; con límite por página 10+ y paginación "cargar más" el costo es bajo. Si crece, migrar a filtro server-side por prefijo `image/*` (requeriría cambio backend, fuera de alcance).
- [`GET /api/v1/media/:id` en modo edición añade una petición extra] → solo ocurre al precargar artículos con portada; fallo no bloquea el guardado (placeholder).
- [Enlaces PDF en `content` los vuelven visibles en el sitio público al renderizar] → comportamiento deseado; el renderizado de links ya lo maneja el renderizador Tiptap de `apps/web` (spec `blog-content`).
- [Eliminar la página de prueba puede romper snapshots/e2e existentes] → se actualizan `admin-cleanup.test.ts`, `sidebar-render.test.ts` y `index-route.test.ts` en la misma tarea.
- [Dependencia nueva] → allowlist del dependency-audit actualizado en la misma tarea que la instalación.

## Migration Plan

1. Desplegar `apps/admin` con la nueva biblioteca integrada (backend ya desplegado; sin cambios).
2. Los artículos guardados con URL temporal en `cover_media_id` seguirán renderizando en el sitio (campo es string); el admin no los corrompe — al editarlos sin tocar la portada, el valor temporal se preserva. Solo al seleccionar portada nueva se guarda un id real.
3. Rollback: revertir el deploy de `apps/admin` (página de prueba vuelve a existir solo en el historial de git).

## Open Questions

Ninguna pendiente — las dos decisiones materialmente ambiguas (mecanismo de adjuntos PDF, destino del ítem de prueba) fueron resueltas con el usuario: enlaces Tiptap para PDFs y eliminación de la página de prueba.
