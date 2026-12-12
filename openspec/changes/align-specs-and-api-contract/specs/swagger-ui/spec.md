# Spec Delta

## ADDED Requirements

### Requirement: OpenAPI contract file is valid and exact
The system **SHALL** mantener `docs/api-spec.yml` como un documento OpenAPI 3.0 estrictamente válido (una sola sección `components`, sin claves duplicadas) que documente exactamente la superficie de la API implementada: sin endpoints fantasma y sin omisiones.

#### Scenario: File parses as strict YAML
- **WHEN** `docs/api-spec.yml` se parsea con un validador YAML estricto
- **THEN** el documento parsea sin errores y existe una única clave `components` de nivel superior

#### Scenario: No phantom endpoints documented
- **WHEN** se cruza cada path+method documentado en `docs/api-spec.yml` contra los controladores de `apps/api`
- **THEN** todos existen en el código
- **AND** no se documenta ningún endpoint inexistente (por ejemplo, `GET /api/v1/leads`)

#### Scenario: No implemented endpoints omitted
- **WHEN** se cruza cada ruta de controlador de `apps/api` contra `docs/api-spec.yml`
- **THEN** `DELETE /api/v1/users/{id}` (solo admin) y `GET /api/v1/categories/{id}` (público) están documentados con sus códigos de respuesta
- **AND** ningún endpoint implementado queda sin documentar

## MODIFIED Requirements

### Requirement: API Endpoint Documentation
The system SHALL document all API endpoints using Swagger decorators that match the existing OpenAPI specification in `docs/api-spec.yml`.

#### Scenario: View authentication endpoints
- **WHEN** developer opens Swagger UI
- **THEN** authentication endpoints (`/auth/login`, `/auth/me`) are visible with correct request/response schemas

#### Scenario: View user management endpoints
- **WHEN** developer opens Swagger UI
- **THEN** user CRUD endpoints are visible with correct request/response schemas and role requirements

#### Scenario: View article and category endpoints
- **WHEN** developer opens Swagger UI
- **THEN** article and category endpoints are visible with Tiptap JSON content schema

#### Scenario: View leads endpoints
- **WHEN** developer opens Swagger UI
- **THEN** the leads endpoint (`/leads/contact`) is visible with correct schemas
- **AND** no phantom leads endpoints (`/leads/subscribe`, `/leads`) are documented or displayed
