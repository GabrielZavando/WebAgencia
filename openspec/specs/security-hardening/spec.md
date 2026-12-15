## Purpose

Definir los controles de seguridad de la API NestJS: verificación de Firebase ID tokens como único mecanismo de autenticación, CORS explícito, cabeceras de seguridad, rate limiting, verificación de revocación de tokens Firebase y autenticación opcional en el listado de artículos.

## Requirements

### Requirement: CORS is explicitly configured
The system SHALL respond with `Access-Control-Allow-Origin` header matching the configured `CORS_ORIGIN` environment variable. The default value SHALL be `http://localhost:4321`.

#### Scenario: CORS headers present in response
- **WHEN** a client makes a request with `Origin: http://localhost:4321`
- **THEN** the response includes `Access-Control-Allow-Origin: http://localhost:4321`

#### Scenario: Preflight OPTIONS request is handled
- **WHEN** a client sends an OPTIONS request with `Access-Control-Request-Method: POST`
- **THEN** the response includes appropriate CORS headers and status 204

### Requirement: Security headers are present via Helmet
The system SHALL include security headers in all responses via Helmet middleware.

#### Scenario: X-Content-Type-Options header is present
- **WHEN** a client makes any request
- **THEN** the response includes `X-Content-Type-Options: nosniff`

#### Scenario: X-Frame-Options header is present
- **WHEN** a client makes any request
- **THEN** the response includes `X-Frame-Options: SAMEORIGIN`

### Requirement: Rate limiting is enforced
The system SHALL limit requests to 100 per minute by default. The system SHALL return `429 Too Many Requests` when the limit is exceeded.

#### Scenario: Request within rate limit succeeds
- **WHEN** a client makes fewer than 100 requests in one minute
- **THEN** all requests succeed with appropriate status codes

#### Scenario: Request exceeding rate limit is rejected
- **WHEN** a client makes more than 100 requests in one minute
- **THEN** subsequent requests return `429 Too Many Requests` with error message in Spanish

### Requirement: Firebase token revocation is checked
The system SHALL verify token revocation when validating Firebase ID tokens. Revoked tokens SHALL be rejected with `401 Unauthorized`.

#### Scenario: Valid non-revoked token is accepted
- **WHEN** a client sends a valid, non-revoked Firebase ID token
- **THEN** the token is accepted and the user is authenticated

#### Scenario: Revoked token is rejected
- **WHEN** a client sends a revoked Firebase ID token
- **THEN** the API returns `401 Unauthorized` with error message `"Token inválido"`

### Requirement: Optional authentication for article listing
The system SHALL allow unauthenticated requests to `GET /api/v1/articles` but only return published articles. Authenticated requests MAY include draft articles based on query parameters.

#### Scenario: Unauthenticated request returns only published articles
- **WHEN** a client GETs `/api/v1/articles` without an Authorization header
- **THEN** the response contains only articles with `status: "published"`

#### Scenario: Authenticated request can filter by status
- **WHEN** an authenticated client GETs `/api/v1/articles?status=draft`
- **THEN** the response contains articles with `status: "draft"`

#### Scenario: Invalid token in authenticated request returns 401
- **WHEN** a client GETs `/api/v1/articles` with an invalid Authorization header `Bearer invalid-token`
- **THEN** the API returns `401 Unauthorized`

### Requirement: Firebase ID token verification is the only authentication mechanism
The system **SHALL** autenticar las peticiones exclusivamente verificando Firebase ID tokens enviados en el header `Authorization: Bearer`, con verificación de revocación activada. The system **SHALL NOT** emitir ni validar JWT locales ni requerir la variable `JWT_SECRET`.

#### Scenario: Application starts without JWT_SECRET
- **WHEN** the application starts without `JWT_SECRET` environment variable defined
- **THEN** the application initializes successfully (no local JWT validation exists)

#### Scenario: Valid Firebase ID token authenticates a protected endpoint
- **WHEN** a client sends a request to a protected endpoint with `Authorization: Bearer <firebase-id-token>`
- **THEN** the API verifies the token against Firebase Auth and processes the request

#### Scenario: Login accepts a Firebase ID token
- **WHEN** a client POSTs `/api/v1/auth/login` with `{ id_token }` where `id_token` is a valid Firebase ID token
- **THEN** the API verifies the token via Firebase Admin SDK and returns `200` with the user data

### Requirement: Resolución de rol del usuario autenticado
El sistema MUST resolver el rol del usuario autenticado en cada request con token válido en este orden: (1) el custom claim `role` del ID token, si es un string no vacío; (2) el campo `role` del perfil en Firestore `users/{uid}`; (3) el default `'user'` (deny-by-default). Un claim `role` vacío o no-string MUST tratarse como ausente. Un error al leer Firestore en el fallback MUST loguearse y degradar a `'user'` sin elevar privilegios.

#### Scenario: Claim presente tiene precedencia
- **WHEN** un request llega con ID token válido cuyo claim `role` es `'admin'` y existe perfil Firestore con `role: 'editor'`
- **THEN** el rol efectivo del request es `'admin'` (el claim prevalece y no se lee Firestore)

#### Scenario: Claim ausente resuelve por Firestore
- **WHEN** un request llega con ID token válido sin claim `role` y existe `users/{uid}` con `role: 'admin'`
- **THEN** el rol efectivo del request es `'admin'` y un endpoint protegido por `@SetRoles('admin', 'editor')` responde distinto de 403

#### Scenario: Claim vacío se trata como ausente
- **WHEN** un request llega con ID token válido cuyo claim `role` es `''` (string vacío)
- **THEN** el sistema resuelve el rol por Firestore (el claim vacío no bloquea el fallback)

#### Scenario: Perfil ausente degrada a deny-by-default
- **WHEN** un request llega con ID token válido sin claim `role` y sin perfil en Firestore
- **THEN** el rol efectivo es `'user'` y un endpoint protegido por `@SetRoles('admin', 'editor')` responde 403 "Acceso denegado"

#### Scenario: Error de Firestore en el fallback se loguea y deniega
- **WHEN** durante el fallback la lectura de Firestore falla (indisponibilidad u otro error)
- **THEN** el sistema registra el error en el log estructurado con contexto (uid) y el rol efectivo degrada a `'user'` (403 en endpoints protegidos, nunca elevación de privilegios)
