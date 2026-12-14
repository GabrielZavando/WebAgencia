# Proposal: implement-media-library-api

## Why

El módulo `apps/api/src/media/` quedó como código muerto: tiene DTOs y la entidad `Media`, pero no controller, ni service, ni repository, y no está registrado en `app.module.ts`. La spec `firebase-storage` ya define la colección `media` y la relación `cover_media_id` (que `articles.repository` ya escribe), pero el requisito "Sin endpoints de Storage" explícitamente difiere la subida de archivos a este change. El panel admin no puede subir imágenes ni PDFs, y el próximo change (editor de publicaciones con Tiptap) necesita esta librería como prerrequisito.

## What Changes

- Completar `apps/api/src/media/` con controller, service, repository y module (multipart vía `FileInterceptor` de `@nestjs/platform-express`).
- Exponer los endpoints:
  - `POST /api/v1/media` — upload de archivo (`image/*` o `application/pdf`), guarda en Firebase Storage y metadata en Firestore.
  - `GET /api/v1/media` — listado paginado con filtros por `mime_type` y `uploaded_by`.
  - `GET /api/v1/media/:id` — detalle de un medio.
  - `DELETE /api/v1/media/:id` — elimina el objeto de Storage y el documento de Firestore.
- Registrar `MediaModule` en `app.module.ts`.
- Agregar los 4 endpoints a `docs/api-spec.yml`.
- Documentar la entidad `Media` en `docs/data-model.md` (deja de ser implícita/futuro).
- Modificar la spec `firebase-storage`: retirar el requisito "Sin endpoints de Storage en este change" y agregar los requisitos de los endpoints, límites de tamaño, tipos permitidos y reglas de seguridad.
- `CreateMediaDto` pasa de contrato JSON-body a formato multipart: los metadatos (`filename`, `mime_type`, `size`) se derivan del archivo recibido en servidor; `uploaded_by` se toma del usuario autenticado (no del body).

## Capabilities

### Modified Capabilities

- `firebase-storage` — deja de ser infraestructura pasiva: pasa a exponer los endpoints HTTP de la librería de medios (upload, listado, detalle, eliminación), límites de tamaño/tipos y reglas de seguridad de subida. La colección `media` y la relación `cover_media_id` ya definidas se mantienen sin cambios.

## Impact

- **Código afectado:** `apps/api/src/media/` (nuevos controller/service/repository/module), `apps/api/src/app.module.ts` (registro), `apps/api/src/__mocks__/firebase-admin/` (agregar mock de `storage` para tests).
- **API:** 4 endpoints nuevos documentados en `docs/api-spec.yml`.
- **Base de datos:** colección Firestore `media` (ya definida en spec) + objetos en Firebase Storage.
- **Infraestructura:** bucket de Storage configurable con `FIREBASE_STORAGE_BUCKET` (ya soportado por `FirebaseService`); los objetos de media requieren lectura pública (son imágenes/PDF consumidos por el sitio).
- **Fuera de alcance:** UI de librería de medios en `apps/admin` (change de integración con el editor, posterior), integración con el editor de artículos.
