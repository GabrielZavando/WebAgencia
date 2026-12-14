# Tasks

## 1. Infraestructura de tests para Storage

- [x] 1.1 Crear `apps/api/src/__mocks__/firebase-admin/storage.ts` (mock de `getStorage`) y registrar el `moduleNameMapper` en `jest.config` de `apps/api`; verificar con `pnpm -r --filter @webastro/api exec jest --listTests` que la config carga sin errores y que un test trivial del mock pasa.
- [x] 1.2 Escribir test fallido de `MediaService` que simule upload a Storage vía `getStorage()` (rojo): cubre caso feliz (bucket().file().save) y error sin app inicializada. Verificar que falla por falta de implementación.

## 2. MediaService — upload y metadata

- [x] 2.1 Implementar `MediaService.upload()` mínimo para pasar 1.2 (verde): guarda objeto en Firebase Storage, hace `makePublic()`, construye URL pública determinista y persiste documento en colección `media` (id, filename, url, mime_type, size, uploaded_by, created_at, updated_at) usando `FirebaseService.getFirestore()`. Refactorizar si corresponde. Verificación: tests de 1.2 en verde.
- [x] 2.2 Test fallido de validación de tipo permitido (whitelist: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`) con mensaje en español; luego implementar validación en service (verde). Verificación: test pasa.
- [x] 2.3 Test fallido de límites de tamaño (imágenes 5 MB, PDF 10 MB) con mensaje en español; implementar en service (verde). Verificación: test pasa.
- [x] 2.4 Test fallido de verificación de magic bytes (JPEG/PNG/GIF/WEBP/PDF) contra MIME declarado — caso MIME falsificado rechazado con 400; implementar validador en service (verde). Verificación: test pasa.
- [x] 2.5 Test fallido de sanitización de filename (sin path traversal ni caracteres de control; nombre legible conservado) y `uploaded_by` tomado del usuario autenticado ignorando el valor del cliente; implementar (verde). Verificación: test pasa.

## 3. MediaRepository

- [x] 3.1 Test fallido de `MediaRepository` (pattern de `articles.repository.ts`): listar con filtros `mime_type` y `uploaded_by`, paginación page/limit, count de total; implementar queries Firestore para pasar (verde). Verificación: test pasa.
- [x] 3.2 Test fallido de `findById` y `delete` del repositorio (documento inexistente → `null`); implementar (verde). Verificación: test pasa.

## 4. MediaController + registro en módulo

- [x] 4.1 Test fallido de `MediaController`: `POST /api/v1/media` con `FileInterceptor` (multipart `file`), guardias `AuthGuard` + `RolesGuard` + `@SetRoles('admin', 'editor')`, respuesta `201` con `{ data: media }` vía interceptor global; implementar controller delegando en `MediaService` (verde). Verificación: test pasa.
- [x] 4.2 Test fallido de `GET /api/v1/media` (200 con `meta.pagination`), `GET /api/v1/media/:id` (200 / 404) y `DELETE /api/v1/media/:id` (200 / 404), todos con guardias admin/editor; implementar handlers (verde). Verificación: test pasa.
- [x] 4.3 Crear `media.module.ts` (proveedores controller/service/repository, dependencia `FirebaseModule`), registrar `MediaModule` en `app.module.ts`, y reemplazar `CreateMediaDto` por validación multipart (whitelist MIME, tamaño, magic bytes, uploaded_by del token); ajustar DTOs/entidad sin cambiar la forma de respuesta `Media`. Verificación: `pnpm -r --filter @webastro/api exec jest` verde completo.
- [x] 4.4 Test E2E del flujo completo upload→list→detail→delete con Storage mockeado (401 sin token, 400 tipo/tamaño inválido, 404 inexistente). Verificación: test E2E pasa.

## 5. Documentación de contratos

- [x] 5.1 Agregar los 4 endpoints a `docs/api-spec.yml` (`POST /api/v1/media` multipart, `GET /api/v1/media`, `GET /api/v1/media/{id}`, `DELETE /api/v1/media/{id}`) con request/response reales (incluyendo 400/401/404) y códigos correctos. Verificación: lint del spec (yaml válido) y revisión visual contra respuestas del controller.
- [x] 5.2 Agregar sección de entidad `Media` en `docs/data-model.md` (Backend — Firebase Firestore: campos, colección, reglas: uploaded_by = UID del token, objetos con lectura pública, orden Firestore-first para delete) y retirar la referencia implícita a media como futuro. Verificación: revisión de que `cover_media_id` en la sección Article referencia la entidad documentada.

## 6. Verificación integral

- [x] 6.1 Ejecutar `pnpm -r test` (todos los workspaces en verde, cobertura ≥ 80% en el módulo media).
- [x] 6.2 Ejecutar `pnpm -r build` y `pnpm -r lint` en verde.
- [x] 6.3 Ejecutar `pnpm exec openspec validate --all --strict` → 0 fallos.

## Workflow follow-up

- Ejecutar `/verify` contra los escenarios del delta `firebase-storage` antes de archivar.
- Archivar el change con `pnpm exec openspec archive implement-media-library-api --yes`.
- El change siguiente (editor de artículos + UI de librería de medios) consume estos contratos.
