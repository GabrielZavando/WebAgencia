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

### Requirement: Gestión de medios en página completa

The system **SHALL** ofrecer una vista standalone de gestión de medios reutilizando la biblioteca de medios en modo página completa, que permita listar medios paginados con filtro Imágenes/PDFs, subir archivos nuevos y eliminar medios existentes consumiendo la API real. En modo página completa la biblioteca no selecciona portada ni adjunta PDFs: gestiona el catálogo.

#### Scenario: Listado en página completa
- **GIVEN** un usuario autenticado con rol admin o editor en `/admin/media`
- **WHEN** la página carga el catálogo
- **THEN** se muestran los medios devueltos por `GET /api/v1/media` (primera página) en una grilla, con paginación "Cargar más"
- **AND** la página no invoca `onSelect` ni marca un medio como seleccionado

#### Scenario: Filtro Imágenes/PDFs en página completa
- **WHEN** el usuario aplica el filtro "Imágenes" o "PDFs" en la página de medios
- **THEN** el listado muestra solo los medios cuyo `mime_type` corresponde al filtro activo

#### Scenario: Subida desde la página de medios
- **WHEN** el usuario sube un archivo permitido desde `/admin/media`
- **THEN** se envía `POST /api/v1/media` con el archivo en `multipart/form-data`
- **AND** al recibir `201 Created` el listado se actualiza y el nuevo medio aparece en la primera página

#### Scenario: Eliminación con confirmación desde la página de medios
- **GIVEN** un medio visible en la página de medios
- **WHEN** el usuario lo elimina y confirma la acción
- **THEN** se envía `DELETE /api/v1/media/{id}` y al recibir `200` el medio desaparece del listado

#### Scenario: Estados de la página de medios
- **WHEN** la página de medios consulta la API
- **THEN** implementa estado de carga, estado vacío y estado de error con "Reintentar", sin mostrar datos parciales

### Requirement: Gate de autenticación inicial en la página de medios

The system **SHALL** diferir el primer fetch de medios y el render de la biblioteca en modo página hasta la primera emisión de `onAuthStateChanged` (restauración de sesión de Firebase), evitando que el estado transitorio `currentUser === null` dispare un `401` espurio con redirección a `/login`.

#### Scenario: Sin fetch ni redirect antes de la primera emisión
- **GIVEN** la página `/admin/media` monta su isla con `auth.currentUser` inicialmente `null` y la primera emisión de `onAuthStateChanged` pendiente
- **WHEN** la isla se hidrata
- **THEN** no se dispara el fetch inicial de medios ni se renderiza la biblioteca
- **AND** no se redirige a `/login` durante el estado transitorio

#### Scenario: Render y fetch autenticado tras la primera emisión
- **GIVEN** la isla de la página de medios esperando la primera emisión
- **WHEN** `onAuthStateChanged` emite un usuario con sesión válida
- **THEN** la página renderiza la biblioteca en modo página y dispara el fetch inicial a `GET /api/v1/media` con el header `Authorization: Bearer <token>`

#### Scenario: El comportamiento 401 del modo modal permanece intacto
- **GIVEN** la biblioteca en modo modal de selección (editor de artículos)
- **WHEN** la API responde `401` durante el listado o la subida
- **THEN** se mantiene el comportamiento spec'd existente: error de sesión y redirección a `/login` (sin gate adicional)

#### Scenario: Sin sesión tras la emisión
- **GIVEN** la primera emisión de `onAuthStateChanged` llega sin usuario autenticado
- **WHEN** la página renderiza la biblioteca y consulta la API
- **THEN** el `401` resultante activa el comportamiento spec'd de la biblioteca (error de sesión y redirección a `/login`)

### Requirement: Placeholder de edición y preservación del modo modal

The system **SHALL** mostrar un placeholder explícito para la edición de medios (fuera de alcance) y SHALL preservar el comportamiento actual del modo modal de selección usado por el editor de artículos. La página de medios SHALL incluir el header `Authorization: Bearer <Firebase ID token>` en todas sus llamadas y manejar `401` redirigiendo al login igual que el resto del panel.

#### Scenario: Placeholder de edición de medios
- **GIVEN** la página de medios muestra un medio
- **WHEN** el usuario intenta editarlo
- **THEN** la UI indica que la edición de medios está disponible próximamente y no invoca ningún endpoint de edición

#### Scenario: El modo modal del editor no cambia
- **GIVEN** el editor de artículos usa la biblioteca en modo modal para portada y PDFs
- **WHEN** se ejecutan los tests de caracterización existentes del modal
- **THEN** pasan sin cambios de comportamiento (selección de portada, inserción de PDF, cierre con Escape)

#### Scenario: Autenticación en la página de medios
- **WHEN** la página de medios realiza `GET`, `POST` o `DELETE` a `/api/v1/media`
- **THEN** incluye el header `Authorization: Bearer <Firebase ID token>`
- **AND** ante `401` muestra el error de sesión y redirige al login igual que el resto del panel

### Requirement: Selección restringida a imágenes

The system **SHALL** ofrecer en la biblioteca de medios un modo de selección restringido a imágenes, en el que el filtro de imágenes esté activo desde la apertura y ningún medio cuyo `mime_type` no comience por `image/` sea seleccionable. El resto del comportamiento de la biblioteca (listado paginado, subida, estados de carga/vacío/error, header `Authorization: Bearer` y manejo de `401`) MUST preservarse en ese modo.

#### Scenario: Solo las imágenes son seleccionables

- **GIVEN** la biblioteca abierta en modo selección restringido a imágenes con medios de imagen y PDF cargados
- **WHEN** el usuario revisa el listado
- **THEN** solo los medios con `mime_type` de imagen (`image/*`) se muestran como seleccionables
- **AND** los medios que no son imágenes no pueden elegirse

#### Scenario: El filtro de imágenes está activo al abrir

- **WHEN** la biblioteca se abre en modo selección restringido a imágenes
- **THEN** el filtro de imágenes está activo por defecto sin requerir interacción del usuario

#### Scenario: Subida dentro del modo restringido

- **WHEN** el usuario sube un archivo desde la biblioteca en modo selección restringido a imágenes
- **THEN** se envía `POST /api/v1/media` con el header `Authorization: Bearer <token>`
- **AND** el archivo queda disponible para seleccionarse si la API lo acepta como imagen

#### Scenario: Errores y sesión en el modo restringido

- **WHEN** la API responde `401 Unauthorized` durante el listado o la subida en modo selección restringido a imágenes
- **THEN** se muestra el error de sesión y se redirige a `/login`, igual que en el resto de modos

#### Scenario: El modo modal existente no cambia

- **GIVEN** el editor de artículos usando la biblioteca en modo modal para portada y PDFs
- **WHEN** se ejecutan los tests de caracterización existentes del modal
- **THEN** pasan sin cambios de comportamiento (selección de portada, inserción de PDF, cierre con Escape)
