# Spec Delta: media-library

## ADDED Requirements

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
