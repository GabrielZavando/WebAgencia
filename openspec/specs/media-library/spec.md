# media-library Specification

## Purpose

Proveer la interfaz de la biblioteca de medios del panel de administración: listar, filtrar y subir archivos (imágenes y PDFs) consumiendo la API de medios, y permitir seleccionar un medio para usarlo como portada de un artículo o para insertarlo como enlace en el contenido del editor.

## Requirements

### Requirement: Vista de biblioteca de medios

The system **SHALL** mostrar una biblioteca de medios en un modal con vista de grilla que liste los medios retornados por `GET /api/v1/media`, mostrando para cada medio su miniatura (imagen) o ícono de documento (PDF), nombre de archivo, tipo y fecha de subida.

#### Scenario: Listado inicial de medios
- **GIVEN** un usuario autenticado con rol admin o editor
- **WHEN** abre la biblioteca de medios
- **THEN** se muestra una grilla con los medios devueltos por `GET /api/v1/media` (primera página)
- **AND** cada medio muestra su miniatura si es imagen o un ícono de documento si es PDF, junto con su nombre de archivo

#### Scenario: Filtro por tipo de medio
- **WHEN** el usuario aplica el filtro "Imágenes"
- **THEN** el listado solicita a `GET /api/v1/media` solo medios con `mime_type` de imagen (`image/*`)
- **AND** al aplicar el filtro "PDFs" se solicitan solo medios con `mime_type` `application/pdf`

#### Scenario: Paginación del listado
- **GIVEN** la API reporta más medios que el tamaño de página
- **WHEN** el usuario solicita cargar más resultados
- **THEN** se solicita la siguiente página a `GET /api/v1/media` y los medios se agregan al listado

#### Scenario: Estado de carga
- **WHEN** el listado de medios está siendo cargado
- **THEN** se muestra un estado de carga visible (skeleton) en lugar de datos parciales

#### Scenario: Listado vacío
- **GIVEN** la biblioteca abierta sin medios cargados para el filtro activo
- **WHEN** la API responde con una lista vacía
- **THEN** se muestra el mensaje "Aún no hay archivos. Sube el primero." y un botón para subir un archivo

#### Scenario: Error al cargar
- **WHEN** `GET /api/v1/media` responde con error
- **THEN** se muestra un mensaje de error amigable en español latinoamericano neutro y un botón "Reintentar"

### Requirement: Subida de archivos desde la biblioteca

The system **SHALL** permitir subir archivos nuevos desde la biblioteca de medios vía `POST /api/v1/media` (`multipart/form-data`, campo `file`), aceptando imágenes (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) y PDFs (`application/pdf`), y actualizar el listado tras la subida.

#### Scenario: Subida exitosa
- **WHEN** el usuario selecciona un archivo permitido y confirma la subida
- **THEN** se envía `POST /api/v1/media` con el archivo en `multipart/form-data`
- **AND** al recibir `201 Created` el nuevo medio aparece en el listado con sus datos (id, filename, url, mime_type, size)

#### Scenario: Estado de subida
- **GIVEN** una subida en curso
- **WHEN** el archivo se está enviando
- **THEN** la UI muestra un estado de carga y bloquea iniciar otra subida simultánea

#### Scenario: Error por tipo o tamaño no permitido
- **WHEN** la API responde `400` por tipo o tamaño de archivo no permitido
- **THEN** se muestra al usuario el mensaje de error devuelto por la API (español latinoamericano neutro)

#### Scenario: Error de sesión
- **WHEN** la API responde `401 Unauthorized` durante la subida o el listado
- **THEN** la biblioteca muestra el error de sesión y redirige al login

### Requirement: Selección de imagen de portada desde la biblioteca

The system **SHALL** permitir seleccionar un medio de tipo imagen desde la biblioteca para usarlo como portada del artículo, enviando `cover_media_id` con el identificador real del medio y mostrando una vista previa desde `media.url`.

#### Scenario: Selección de portada
- **GIVEN** el formulario de artículo abierto y la biblioteca en modo selección de portada
- **WHEN** el usuario elige un medio de tipo imagen
- **THEN** el campo `cover_media_id` del payload se establece con el `id` real del medio
- **AND** el formulario muestra la vista previa de la portada usando `media.url`

#### Scenario: Portada precargada en modo edición
- **GIVEN** un artículo existente con `cover_media_id` que referencia un medio
- **WHEN** el usuario accede al formulario de edición
- **THEN** el formulario muestra la vista previa de la portada correspondiente a ese medio

#### Scenario: Portada reemplazada o removida
- **WHEN** el usuario selecciona otra imagen o remueve la portada actual
- **THEN** `cover_media_id` se actualiza al nuevo medio o se establece en `null`

### Requirement: Adjuntar PDFs como enlaces en el contenido

The system **SHALL** permitir insertar un PDF de la biblioteca como un enlace en el contenido del artículo (texto del enlace con el nombre del archivo, destino `media.url`), de modo que el enlace quede persistido como parte del documento Tiptap JSON válido.

#### Scenario: Inserción de enlace PDF
- **GIVEN** el editor de contenido del artículo activo
- **WHEN** el usuario selecciona un medio de tipo PDF desde la biblioteca
- **THEN** se inserta en el documento un enlace cuyo texto visible es el nombre del archivo y cuyo destino es `media.url`

#### Scenario: El enlace persiste en el contenido
- **GIVEN** un documento con un enlace PDF insertado
- **WHEN** el artículo se guarda
- **THEN** el campo `content` del payload contiene el enlace dentro del documento Tiptap JSON válido
- **AND** el enlace no se envía como campo independiente del artículo

### Requirement: Autenticación Bearer en la biblioteca de medios

The system **SHALL** incluir el header `Authorization: Bearer <Firebase ID token>` en todas las llamadas a la API de medios desde la biblioteca.

#### Scenario: Llamadas autenticadas
- **WHEN** la biblioteca realiza `GET` o `POST` a `/api/v1/media`
- **THEN** incluye el header `Authorization: Bearer <token>` obtenido del helper de autenticación del panel

### Requirement: Controles de acción sin submit implícito del formulario contenedor

Los controles de acción del modal de biblioteca de medios ("Subir archivo", "Reintentar", "Cargar más") **MUST** declarar `type="button"`, de modo que al montarse el modal dentro de un formulario (por ejemplo, el formulario de artículos) su click no dispare el submit del formulario contenedor. La acción propia de cada control **MUST** ejecutarse sin efectos colaterales sobre el formulario padre.

#### Scenario: Click en "Subir archivo" dentro del formulario del artículo no somete el formulario

- **WHEN** el modal de biblioteca de medios está montado dentro del formulario del artículo y el usuario hace click en "Subir archivo"
- **THEN** no se somete el formulario del artículo (el `onSubmit` no se ejecuta, no se envía `POST /api/v1/articles` y no hay navegación a `/admin/articles`)
- **AND** se dispara el click del input de archivos oculto para iniciar el flujo de subida (input file → `POST /api/v1/media`)

#### Scenario: Click en "Reintentar" no somete el formulario contenedor

- **WHEN** el listado de medios falló y el usuario hace click en "Reintentar" con el modal montado dentro del formulario del artículo
- **THEN** no se somete el formulario del artículo y no se envía ninguna petición de guardado de artículo
- **AND** se reintentar la carga del listado vía `GET /api/v1/media`

#### Scenario: Click en "Cargar más" no somete el formulario contenedor

- **WHEN** hay más páginas de medios y el usuario hace click en "Cargar más" con el modal montado dentro del formulario del artículo
- **THEN** no se somete el formulario del artículo y no se envía ninguna petición de guardado de artículo
- **AND** se solicita la página siguiente del listado vía `GET /api/v1/media` conservando los medios ya cargados
