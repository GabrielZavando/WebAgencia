# Proposal

## Why

El editor de artículos del panel (`apps/admin`) guarda la portada como una URL temporal en `cover_media_id` y no existe forma de gestionar archivos desde el panel: el módulo `media` de la API (4 endpoints, subida a Firebase Storage) está completo pero sin frontend que lo consuma. Además, el ítem "Editor (prueba)" del sidebar apunta a una página de prueba que duplica el editor real ya implementado. Este change conecta la biblioteca de medios con el editor de publicaciones y elimina la página de prueba.

## What Changes

- Nuevo componente `MediaLibrary` (isla React): modal/grid que lista medios vía `GET /api/v1/media` con paginación y filtro por tipo (imagen/PDF), permite subir archivos nuevos vía `POST /api/v1/media` (multipart) y seleccionar un medio.
- Integración en `ArticleForm`: la imagen de portada se selecciona desde la biblioteca (`cover_media_id` = `media.id` real, con preview desde `media.url`), reemplazando la entrada de URL temporal; los PDFs se adjuntan insertando un enlace (filename → `media.url`) en el contenido Tiptap (nueva dependencia `@tiptap/extension-link`).
- Sidebar: el ítem "Editor (prueba)" se elimina y el acceso al editor real queda cubierto por el ítem "Artículos" (listado + "Nuevo artículo"). Se elimina la página `/admin/blog/editor-test`, su componente y sus tests.
- Actualización de descripciones en `docs/api-spec.yml` (`cover_media_id` ya no acepta URL temporal; se describe como referencia a `media`).

## Capabilities

### New Capabilities

- `media-library`: UI de la biblioteca de medios del panel de administración (listado paginado, filtros por tipo, subida de archivos con estados de carga/error, selección) y su integración con el editor de artículos para portada e inserción de PDFs.

### Modified Capabilities

- `cms-admin-panel`: el requirement "Editor de artículos con Tiptap" cambia el escenario de portada (selección desde biblioteca de medios en lugar de URL temporal); se **eliminan** los requirements "Página de prueba del editor Tiptap" y "Extensión de imágenes preparada para Storage" junto con la página `/admin/blog/editor-test`.

> **Nota**: no se crea una spec `articles` — la capability real es `article-tiptap-content`, que **ya define** `cover_media_id` (campo opcional y su relación con `media`), igual que `firebase-storage` define la colección y los endpoints de media. No hay cambios de DTO ni de backend en este change, por lo que esas specs no requieren delta.

## Impact

- `apps/admin`: componentes nuevos (`MediaLibrary`, `MediaLibraryModal`), modificación de `ArticleForm` y `Sidebar.astro`, eliminación de `EditorTest.tsx`, `/admin/blog/editor-test.astro` y sus tests; nueva dependencia `@tiptap/extension-link` (requiere agregar al allowlist de `tests/validation/dependency-audit.test.ts`); actualización de `admin-cleanup.test.ts` y `sidebar-render.test.ts`; constantes de clases Tailwind en `src/styles/class-names.ts`.
- `docs/api-spec.yml`: descripciones del campo `cover_media_id`.
- Backend (`apps/api`): **sin cambios** (restricción del change).
- Todas las llamadas usan el header `Authorization: Bearer <Firebase ID token>` existente (`getAuthHeaders()`).
