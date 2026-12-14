# Delta: firebase-storage

## REMOVED Requirements

### Requirement: Sin endpoints de Storage en este change

**Reason:** La subida de archivos y la biblioteca de medios son este change: los endpoints `/api/v1/media` reemplazan el bloqueo previo.

**Migration:** Los endpoints de media se introducen como requisitos ADDED en este delta; ningún consumidor externo dependía del comportamiento "sin endpoints".

## ADDED Requirements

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

## ADDED Requirements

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
