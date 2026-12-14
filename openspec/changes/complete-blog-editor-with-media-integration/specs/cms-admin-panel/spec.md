# Spec Delta

## MODIFIED Requirements

### Requirement: Editor de artículos con Tiptap

The system **SHALL** renderizar `/admin/articles/form?id=<id>` para crear (`?id=new`) y editar artículos, con título, slug auto-generado, extracto derivado del contenido, categoría, estado, imagen de portada seleccionada desde la biblioteca de medios y contenido Tiptap como isla React.

#### Scenario: Crear artículo
- **WHEN** un usuario autenticado completa los campos obligatorios y guarda en modo creación
- **THEN** el frontend envía `POST /api/v1/articles` con el contenido Tiptap JSON
- **AND** al finalizar redirige al listado `/admin/articles`

#### Scenario: Editar artículo existente
- **WHEN** un usuario autenticado accede a `/admin/articles/form?id=art123`
- **THEN** el formulario se precarga con los datos del artículo obtenidos de `GET /api/v1/articles/art123`
- **AND** al guardar envía `PATCH /api/v1/articles/art123`

#### Scenario: Slug auto-generado
- **WHEN** el usuario escribe el título en modo creación
- **THEN** el slug se genera automáticamente en minúsculas, sin acentos y separado por guiones
- **AND** el usuario puede editarlo manualmente antes de guardar

#### Scenario: Publicar y despublicar
- **WHEN** el usuario cambia el estado entre `draft` y `published` y guarda
- **THEN** el cambio se envía en el campo `status` al backend

#### Scenario: Contenido Tiptap serializado
- **GIVEN** el usuario escribe contenido en el editor
- **WHEN** guarda el artículo
- **THEN** el body incluye `content` como documento Tiptap JSON (`{ type: 'doc', content: [...] }`)

#### Scenario: Extracto derivado del contenido
- **GIVEN** el modelo `Article` no tiene campo `excerpt`
- **WHEN** el usuario edita el contenido
- **THEN** el formulario muestra una vista previa del extracto generado a partir del texto plano de Tiptap
- **AND** el extracto no se envía como campo independiente al backend

#### Scenario: Portada seleccionada desde la biblioteca de medios
- **GIVEN** la biblioteca de medios está implementada
- **WHEN** el usuario selecciona una imagen de portada desde la biblioteca de medios
- **THEN** el formulario envía en `cover_media_id` el identificador real del medio seleccionado
- **AND** el formulario muestra la vista previa de la portada usando la URL del medio

#### Scenario: Portada por URL temporal
- **GIVEN** artículos creados antes de la biblioteca de medios que tienen una URL en `cover_media_id`
- **WHEN** el usuario edita el artículo sin seleccionar una portada nueva
- **THEN** el formulario preserva el valor temporal y no lo corrompe
- **AND** solo al seleccionar una portada desde la biblioteca se reemplaza por el `id` real del medio

## REMOVED Requirements

### Requirement: Página de prueba del editor Tiptap
**Reason**: El editor real está implementado en `/admin/articles/form` y consume la API de artículos; la página `/admin/blog/editor-test` duplicaba esa funcionalidad solo con fines de prueba. El ítem "Editor (prueba)" del sidebar se elimina y el acceso al editor queda cubierto por el ítem "Artículos" (listado y botón "Nuevo artículo").
**Migration**: Usar `/admin/articles/form?id=new` para crear artículos. Las pruebas del editor se cubren con las pruebas unitarias y E2E del `ArticleForm`.

### Requirement: Extensión de imágenes preparada para Storage
**Reason**: Este change reemplaza la inserción manual de imágenes por URL sin subida: la biblioteca de medios (`media-library`) cubre la selección de portada y la inserción de PDFs por URL de Firebase Storage. El scenario "Sin subida de archivos" contradice el comportamiento nuevo.
**Migration**: La inserción de medios por URL de Storage se rige por la capability `media-library` (portada vía `cover_media_id`, PDFs como enlaces en el contenido).
