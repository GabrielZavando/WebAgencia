# Spec Delta

## ADDED Requirements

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
