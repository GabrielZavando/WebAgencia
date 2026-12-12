# Spec Delta

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: JWT secret is mandatory at startup
**Reason**: La API nunca emitió ni validó JWT locales. La autenticación real delega la identidad a Firebase Auth: el client SDK emite el ID token y la API lo verifica con firebase-admin (`verifyIdToken` con chequeo de revocación). No existe ningún `JwtModule`, `JWT_SECRET` ni fallback hardcoded en el código.
**Migration**: El requisito "Firebase ID token verification is the only authentication mechanism" (ADDED en este delta) documenta el mecanismo real. La verificación de revocación ya está cubierta por el requisito existente "Firebase token revocation is checked", que permanece sin cambios.
