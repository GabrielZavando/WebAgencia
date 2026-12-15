# firebase-storage Specification

## Purpose
Garantizar la disponibilidad del cliente de Firebase Storage en `FirebaseService` como infraestructura para el futuro change de subida de archivos y biblioteca de medios, sin exponer operaciones de Storage en este change.

## Requirements

### Requirement: Cliente de Storage en FirebaseService
The system **SHALL** exponer `FirebaseService.getStorage()` que retorna el cliente `Storage` de `firebase-admin/storage`, inicializado sobre la misma app de Firebase Admin, sin operaciones de lectura/escritura en este change.

#### Scenario: Retorna instancia de Storage
- **GIVEN** Firebase Admin inicializado correctamente
- **WHEN** se invoca `getStorage()`
- **THEN** retorna una instancia de `Storage` lista para usar

#### Scenario: Error sin inicialización
- **GIVEN** la app de Firebase no inicializada
- **WHEN** se invoca `getStorage()`
- **THEN** lanza `Error` con mensaje `"Firebase app not initialized"`

#### Scenario: Bucket opcional por entorno
- **GIVEN** `FIREBASE_STORAGE_BUCKET` definida en el entorno
- **WHEN** la app se inicializa
- **THEN** `initializeApp` recibe `storageBucket` con ese valor

#### Scenario: Bucket por defecto sin env
- **GIVEN** `FIREBASE_STORAGE_BUCKET` ausente
- **WHEN** la app se inicializa
- **THEN** se usa el bucket por defecto del proyecto (sin `storageBucket` en `initializeApp`)

### Requirement: Colección media para biblioteca de imágenes

The system SHALL persistir metadatos de archivos subidos en la colección `media` con los campos: `id`, `filename`, `url`, `mime_type`, `size`, `uploaded_by`, `created_at`, `updated_at`.

#### Scenario: Media document structure
- **WHEN** a file metadata document is created in `media`
- **THEN** the document contains `id`, `filename`, `url`, `mime_type`, `size`, `uploaded_by`, `created_at`, `updated_at`
- **AND** `url` es una URL de Firebase Storage pública
- **AND** `uploaded_by` referencia el UID del usuario autenticado que subió el archivo

### Requirement: Relación artículo-media mediante cover_media_id

The system SHALL permitir que un artículo referencie un documento de `media` como imagen de portada mediante el campo opcional `cover_media_id`.

#### Scenario: Article with cover_media_id references existing media
- **WHEN** an article is created with `cover_media_id` set to a valid `media.id`
- **THEN** the article is stored with the reference to the media document
- **AND** the referenced media document exists in the `media` collection

### Requirement: Endpoints de la librería de medios

The system SHALL exponer la librería de medios vía endpoints HTTP autenticados en `/api/v1/media`: subida multipart, listado paginado con filtros, detalle y eliminación.

#### Scenario: Upload de imagen autenticado
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** envía una solicitud `POST /api/v1/media` con `multipart/form-data` conteniendo un archivo `image/jpeg` válido
- **THEN** la API responde `201` con la metadata del medio creado (id, filename, url, mime_type, size, uploaded_by, created_at, updated_at)
- **AND** el objeto quedó guardado en Firebase Storage con lectura pública
- **AND** el documento de metadata quedó persistido en la colección `media` de Firestore

#### Scenario: Upload sin autenticación
- **GIVEN** una solicitud sin token de Firebase válido
- **WHEN** se envía `POST /api/v1/media`
- **THEN** la API responde `401`

#### Scenario: Upload con tipo no permitido
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** envía un archivo con tipo `text/plain` (no incluido en la lista permitida)
- **THEN** la API responde `400` con mensaje de tipo no permitido

#### Scenario: Upload excediendo límite de tamaño
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** envía un archivo cuyo tamaño excede el límite definido para su tipo (imágenes 5 MB, PDF 10 MB)
- **THEN** la API responde `400` con mensaje de tamaño excedido

#### Scenario: Upload con contenido que no coincide con el MIME declarado
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** envía un archivo cuyo contenido no corresponde a los magic bytes del MIME declarado
- **THEN** la API responde `400` con mensaje de tipo no permitido

#### Scenario: Listado de medios autenticado
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** solicita `GET /api/v1/media` con filtros opcionales `mime_type` y `uploaded_by`
- **THEN** la API responde `200` con listado paginado de medios y metadata de paginación

#### Scenario: Detalle de medio
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** solicita `GET /api/v1/media/{id}` de un medio existente
- **THEN** la API responde `200` con la metadata completa del medio

#### Scenario: Detalle de medio inexistente
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** solicita `GET /api/v1/media/{id}` con un id inexistente
- **THEN** la API responde `404`

#### Scenario: Eliminación de medio
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** solicita `DELETE /api/v1/media/{id}` de un medio existente
- **THEN** la API responde `200`
- **AND** el objeto fue eliminado de Firebase Storage
- **AND** el documento fue eliminado de Firestore

#### Scenario: Eliminación de medio inexistente
- **GIVEN** un usuario autenticado con rol `admin` o `editor`
- **WHEN** solicita `DELETE /api/v1/media/{id}` con un id inexistente
- **THEN** la API responde `404`

### Requirement: Reglas de seguridad de subida de media

The system SHALL derivar todos los metadatos del archivo desde el archivo recibido en servidor (filename saneado, MIME verificado contra la lista permitida, tamaño medido) y SHALL tomar `uploaded_by` del usuario autenticado, ignorando cualquier valor equivalente enviado por el cliente.

#### Scenario: uploaded_by proviene del token
- **GIVEN** un usuario autenticado con UID `uid_abc123`
- **WHEN** sube un archivo válido
- **THEN** el documento creado registra `uploaded_by: uid_abc123`
- **AND** cualquier valor `uploaded_by` enviado por el cliente es ignorado

#### Scenario: Filename sanitizado
- **GIVEN** un archivo con nombre `../../reporte final.jpg`
- **WHEN** se sube el archivo
- **THEN** el nombre almacenado es un nombre seguro (sin segmentos de ruta ni caracteres de control)

### Requirement: Registro de ruta de media sin prefijo duplicado

The system SHALL registrar el `MediaController` con la ruta de recurso `media` únicamente, de modo que el prefijo global `api/v1` se aplique exactamente una vez y la ruta efectiva en producción sea `/api/v1/media`. The system SHALL verificar esta ruta real mediante un E2E que aplique el mismo prefijo global que el bootstrap de producción.

#### Scenario: Registro de ruta sin prefijo duplicado
- **GIVEN** la API arranca con el prefijo global `api/v1` aplicado por el bootstrap de producción
- **WHEN** se registra el `MediaController`
- **THEN** la ruta efectiva del listado es exactamente `/api/v1/media` y los logs de arranque muestran `MediaController {/api/v1/media}` sin duplicación
- **AND** una solicitud `GET /api/v1/media` sin token responde `401` (auth requerida) y no `404` (ruta inexistente)

#### Scenario: E2E verifica la ruta real de producción
- **GIVEN** el E2E del módulo media monta la aplicación de test
- **WHEN** el bootstrap del E2E se ejecuta
- **THEN** aplica el mismo `setGlobalPrefix('api/v1')` que el bootstrap de producción
- **AND** las peticiones del E2E a `/api/v1/media` ejercen la ruta real registrada en producción
