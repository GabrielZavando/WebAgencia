# testing-standards Specification

## Purpose

Establece los pisos de cobertura exigibles por los runners de tests (Jest en la API, Vitest en admin/web) y la obligación de que los módulos críticos del sistema mantengan tests que cubran sus comportamientos esenciales al 100%.

## Requirements

### Requirement: Floors de cobertura global por app

Cada app SHALL enforcear floors mínimos de cobertura global en su runner: statements y lines al 80% o más, y branches y functions en floors no menores a 65% (calibrados en design.md por encima de ese mínimo).

#### Scenario: Brecha de floor global falla localmente

- **WHEN** un desarrollador corre la suite de cobertura de cualquier app y la cobertura global de statements o lines queda bajo 80%
- **THEN** el runner termina non-zero reportando la violación del threshold global

#### Scenario: Floors verificados por app independiente

- **WHEN** corren las suites de cobertura de api, admin y web
- **THEN** cada app evalúa su propia cobertura global contra sus floors configurados de forma independiente

### Requirement: Módulos críticos con cobertura total

Los módulos críticos declarados en este change SHALL mantener 100% de cobertura en statements, branches, functions y lines: el guard de roles, el filtro global de excepciones, el interceptor de respuestas y el controller de usuarios (apps/api), y el helper de auth headers y la tabla de artículos (apps/admin).

#### Scenario: Módulo crítico bajo 100% falla el runner

- **WHEN** cualquier módulo crítico reporta cobertura bajo 100% en cualquier métrica
- **THEN** el runner termina non-zero con la violación de threshold per-file para ese módulo

### Requirement: Guard de roles bajo test

La suite de la API SHALL assertar que el guard de roles concede acceso cuando el usuario tiene el rol requerido, lo niega con 403 y cuerpo de error estándar cuando el rol no coincide, lo niega cuando no hay usuario autenticado en el request, y concede acceso en handlers sin roles requeridos.

#### Scenario: Comportamientos del guard assertados por la suite

- **WHEN** la suite de la API corre el spec del guard de roles
- **THEN** asserta acceso concedido con rol admin, denegación con usuario de rol insuficiente, denegación sin usuario y concesión en handler sin decorador de roles

### Requirement: Mapeo excepción-a-respuesta bajo test

La suite de la API SHALL assertar que el filtro global de excepciones mapea `HttpException`, `Error` genérico y objetos no-Error al cuerpo de error estándar `{error, message, statusCode}` con el HTTP status correspondiente, sin exponer stack traces.

#### Scenario: Comportamientos del filtro assertados por la suite

- **WHEN** la suite de la API corre el spec del filtro de excepciones
- **THEN** asserta status y cuerpo de respuesta para HttpException, Error genérico y objeto desconocido

### Requirement: Envelope de respuestas bajo test

La suite de la API SHALL assertar que el interceptor de respuestas envuelve payloads planos en `{ data }` y hace pass-through de respuestas que ya contienen la clave `data` (incluyendo `meta`) sin doble envoltura.

#### Scenario: Comportamientos del interceptor assertados por la suite

- **WHEN** la suite de la API corre el spec del interceptor de respuestas
- **THEN** asserta que un payload plano se envuelve en `data` y que `{ data, meta }` se devuelve sin cambios

### Requirement: Eliminación de usuarios bajo test

La suite de la API SHALL assertar que cada operación del controller de usuarios delega al servicio y devuelve el envelope documentado, incluyendo la eliminación vía `DELETE /users/{id}` que responde solo con `meta.message`.

#### Scenario: Operaciones del controller assertadas por la suite

- **WHEN** la suite de la API corre el spec del controller de usuarios
- **THEN** asserta que la eliminación delega el id al servicio y responde `{ meta: { message: 'Usuario eliminado exitosamente' } }`, junto con el resto de operaciones CRUD

### Requirement: Inyección de Bearer token bajo test

La suite de admin SHALL assertar que el helper de auth headers devuelve el header `Authorization: Bearer <token>` con sesión activa y un objeto vacío cuando no hay sesión.

#### Scenario: Comportamientos del helper assertados por la suite

- **WHEN** la suite de admin corre el spec de auth headers
- **THEN** asserta el header Bearer construido desde el token de sesión y el objeto vacío sin sesión

### Requirement: Estados de la tabla de artículos bajo test

La suite de admin SHALL assertar que la tabla de artículos renderiza sus estados de carga, error con reintento, vacío y datos, y que la eliminación usa el diálogo de confirmación y envía la petición con headers autenticados.

#### Scenario: Estados y eliminación assertados por la suite

- **WHEN** la suite de admin corre el spec de la tabla de artículos
- **THEN** asserta el estado de carga, el error con botón de reintento, el estado vacío, las filas de datos y la eliminación confirmada con Authorization Bearer

### Requirement: La cobertura excluye archivos de wiring

La medición de cobertura de la API SHALL excluir del pool de thresholds el wiring del framework: bootstrap (`main.ts`), registro de módulos DI (`*.module.ts`, `app.module.ts`), barrels de exportación (`index.ts`) y mocks de tests (`__mocks__/**`).

#### Scenario: Wiring ausente del pool medido

- **WHEN** se genera el reporte de cobertura de la API
- **THEN** bootstrap, módulos DI, barrels y mocks no forman parte del pool evaluado contra los thresholds
