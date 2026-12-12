# swagger-ui Specification

## Purpose
Provides interactive Swagger UI documentation for the API, versioned under `/api/v1/docs` in development environments.

## Requirements

### Requirement: Swagger UI Documentation Access
The system SHALL provide an interactive Swagger UI interface for API documentation in development environments at the versioned path `/api/v1/docs`.

#### Scenario: Access Swagger UI in development
- **WHEN** developer navigates to `/api/v1/docs` in a browser during development
- **THEN** Swagger UI displays all API endpoints with versioned paths (`/api/v1/auth`, `/api/v1/users`, etc.)

#### Scenario: Access Swagger JSON spec
- **WHEN** developer or tool requests `/api/v1/docs-json`
- **THEN** system returns OpenAPI specification in JSON format with versioned paths

#### Scenario: Swagger UI not available in production
- **WHEN** application runs with `NODE_ENV=production`
- **THEN** Swagger UI endpoints are not accessible

### Requirement: API Versioning
The system SHALL prefix all API endpoints with `/api/v1/` to enable future versioning without breaking changes.

#### Scenario: Access versioned auth endpoints
- **WHEN** client makes requests to `/api/v1/auth/login` or `/api/v1/auth/me`
- **THEN** system processes authentication requests correctly

#### Scenario: Access versioned user endpoints
- **WHEN** client makes requests to `/api/v1/users` endpoints
- **THEN** system processes user CRUD operations correctly

#### Scenario: Access versioned article endpoints
- **WHEN** client makes requests to `/api/v1/articles` endpoints
- **THEN** system processes article CRUD operations correctly

#### Scenario: Access versioned category endpoints
- **WHEN** client makes requests to `/api/v1/categories` endpoints
- **THEN** system processes category CRUD operations correctly

#### Scenario: Health check without versioning
- **WHEN** client makes request to `/health`
- **THEN** system returns health status (health check is NOT versioned)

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

### Requirement: Security Scheme Documentation
The system SHALL document Firebase Auth bearer token security scheme in Swagger UI.

#### Scenario: Authenticate via Swagger UI
- **WHEN** developer clicks "Authorize" button in Swagger UI
- **THEN** Swagger UI provides input field for Firebase ID token (Bearer authentication)

#### Scenario: Protected endpoints show authentication requirement
- **WHEN** viewing protected endpoints in Swagger UI
- **THEN** endpoints display lock icon indicating authentication is required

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
