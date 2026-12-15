# media-library — Delta

## ADDED Requirements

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
