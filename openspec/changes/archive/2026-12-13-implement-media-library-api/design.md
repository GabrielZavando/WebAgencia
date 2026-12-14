# Design

## Context

Ver proposal.md — Why. Estado actual relevante:

- `FirebaseService` ya expone `getStorage()` (spec `firebase-storage`, cliente listo) y `getFirestore()`.
- `apps/api/src/media/` tiene `CreateMediaDto`, `QueryMediaDto` y la entidad `Media`; no tiene controller/service/repository ni registro en `app.module.ts`.
- `articles.repository` ya escribe `cover_media_id` (la relación artículo-media del lado artículo ya existe).
- Guardias disponibles: `AuthGuard` + `RolesGuard` + `@SetRoles('admin', 'editor')` (patrón de `articles.controller.ts`).
- Interceptor de respuesta global con formato `{ data, error, meta }` y soporte de `meta.pagination`.
- Mocks de Jest para `firebase-admin/app`, `/auth`, `/firestore` — **no existe mock de `firebase-admin/storage`**.
- `@nestjs/platform-express` está en dependencias (trae Multer implícito); no hay ningún endpoint multipart hoy.

## Goals / Non-Goals

**Goals:**
- Ciclo completo de media vía API: upload → listar → detalle → eliminar, todo autenticado.
- Metadata derivada en servidor (sin confiar en el cliente) y `uploaded_by` desde el token.
- Contratos documentados en `docs/api-spec.yml` y entidad en `docs/data-model.md`.

**Non-Goals:**
- UI de librería de medios en `apps/admin` (change de integración posterior).
- Integración con el editor Tiptap de artículos.
- Transformación/redimensionamiento de imágenes (`sharp` queda para un change posterior si el editor lo exige).
- Signed URLs o lectura privada: los media son públicos por diseño.

## Decisions

1. **Multipart con `FileInterceptor` (@nestjs/platform-express), no base64 ni pre-signed URLs.**
   - Base64 infla el payload ~33% y complica la validación; pre-signed URLs moverían la lógica de auth/sanitización al cliente.
   - `FileInterceptor` con `limits.fileSize` configurado por tipo en el controller: límite duro a nivel Multer **y** validación explícita en service (defensa en doble capa; el mensaje de error de Multer se reemplaza por mensaje en español consistente).

2. **Tipos permitidos: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`. Límites: 5 MB imágenes, 10 MB PDF.**
   - Cubre el caso de uso del blog (portadas e imágenes de contenido) y adjuntos (PDF de propuestas). SVG y HEIC quedan fuera: SVG permite XSS embebido y HEIC no se renderiza en navegadores universales.

3. **Validación de magic bytes en service (no confiar en `file.mimetype`).**
   - El MIME de Multer viene del header del cliente y es falsificable. Se validan los magic bytes reales (JPEG `FF D8 FF`, PNG `89 50 4E 47`, GIF `GIF8`, WEBP `RIFF....WEBP`, PDF `%PDF`) contra la extensión/MIME declarado. Suficiente para los 5 tipos permitidos sin dependencia extra (no `file-type`: nueva dep no aprobada por el `dependency-audit` test).

4. **Filename sanitizado + nombre único en Storage.**
   - Se normaliza el nombre del cliente (se conserva el nombre legible para el documento `media.filename`), pero el objeto en Storage se guarda como `{uuid}-{nombre-saneado}` para evitar colisiones y path traversal. URL pública construida a partir del bucket: `https://storage.googleapis.com/{bucket}/{path}` (determinista, evita el token de URL firmada de `getDownloadURL`).

5. **`makePublic()` sobre el objeto, no reglas de Storage públicas por defecto.**
   - Los media son de consumo público (sitio/blog), pero se hace público por objeto al momento del upload en vez de abrir el bucket completo con reglas uniformes: menor superficie si en el futuro se agregan archivos privados (propuestas, contratos) al mismo bucket.

6. **Eliminación de Storage y Firestore en service con tolerancia a objeto ausente.**
   - `DELETE` elimina primero el documento de Firestore y luego el objeto de Storage; si el objeto ya no existe en Storage (media huérfano), la eliminación no falla (`404` solo si el documento de Firestore no existe). El orden evita medios visibles con objeto borrado; el caso inverso deja un objeto huérfano sin referencia, aceptable y auditable vía Storage.

7. **Filtros de listado: `mime_type` exacto + `uploaded_by`, con paginación `page`/`limit` existente en `QueryMediaDto`.**
   - El criterio de aceptación pide "tipo, uploaded_by". `mime_type` exacto ya cubre el caso real (el admin filtra por `image/jpeg` tras ver el detalle). Un filtro prefijo (`image/*`) agrega queries compuestas que Firestore exige indexar; se difiere hasta que la UI lo necesite.

8. **DTOs existentes se reusan con ajuste mínimo.**
   - `QueryMediaDto` queda igual. `CreateMediaDto` se reemplaza por validación basada en el archivo + sanitización (los campos filename/url/mime_type/size del DTO JSON-body actual son aserciones no verificables del cliente); la entidad `Media` y su forma de respuesta se mantienen idénticas.

## Risks / Trade-offs

- [Multer mantiene el buffer en memoria con `limits.fileSize` alto] → Configurar `limits.fileSize` al máximo (10 MB) y evaluar storage en disco si el volumen crece; el traffic actual del admin es bajo.
- [Mock de `firebase-admin/storage` no existe] → Crear `__mocks__/firebase-admin/storage.ts` y registrarlo en `jest` `moduleNameMapper` (patrón idéntico a `app/auth/firestore`).
- [`firebase-admin` a futuro podría cambiar firma de `makePublic()`] → Encapsular la interacción con Storage en `MediaService` (un solo punto de contacto), testeado con mocks.
- [URL pública de `storage.googleapis.com` requiere objeto público] → Test E2E/unit de la construcción de URL + escenario del spec cubre "lectura pública".
- [Objetos huérfanos si falla Firestore tras subir a Storage] → Orden decide: subir a Storage primero, crear documento después; en caso de fallo del segundo paso, se intenta eliminar el objeto subido (compensación) antes de responder 500.

## Migration Plan

- Sin datos previos: la colección `media` y el prefijo `media/` del bucket se crean en el primer uso. No hay migración.
- Rollback: revertir el commit elimina el módulo del `app.module.ts`; los media subidos quedan como datos inertes en bucket/Firestore (sin referencias rotas: `articles.cover_media_id` aún no consume media hasta el change del editor).
- Despliegue: variables de entorno existentes bastan (`FIREBASE_SERVICE_ACCOUNT`, opcional `FIREBASE_STORAGE_BUCKET`).

## Open Questions

- Ninguna que afecte specs, enfoque o tareas. (La resolución del bucket default se resuelve en runtime por Firebase; el escenario "Bucket opcional por entorno" ya lo cubre.)
