# Spec Delta: client-portal-auth

## ADDED Requirements

### Requirement: Cierre de sesión desde el panel

The system **SHALL** ofrecer en el panel de administración un control "Cerrar sesión" que cierre la sesión de Firebase Auth del navegador (`signOut` del client SDK), elimine la sesión persistida localmente por el SDK y redirija a `/login`.

#### Scenario: Cierre de sesión con sesión activa

- **GIVEN** un usuario autenticado en el panel de administración
- **WHEN** activa el control "Cerrar sesión"
- **THEN** se ejecuta el cierre de sesión del client SDK de Firebase Auth
- **AND** el navegador redirige a `/login`
- **AND** ya no existe sesión autenticada disponible para obtener un ID token en el navegador

#### Scenario: Tras cerrar sesión las rutas protegidas redirigen al login

- **GIVEN** un usuario que acaba de cerrar sesión
- **WHEN** intenta acceder a `/admin` o a cualquier ruta bajo `/admin/`
- **THEN** el navegador redirige a `/login`

#### Scenario: Cerrar sesión sin sesión activa

- **GIVEN** un navegador sin sesión de Firebase Auth
- **WHEN** se activa el control "Cerrar sesión"
- **THEN** el navegador redirige a `/login` sin mostrar un error

#### Scenario: Fallo del cierre de sesión

- **GIVEN** un usuario autenticado en el panel
- **WHEN** activa el control "Cerrar sesión" y el client SDK de Firebase Auth rechaza el cierre de sesión
- **THEN** el usuario permanece en el panel, el control queda disponible de nuevo y se muestra un mensaje de error
- **AND** no se redirige a `/login`

#### Scenario: La sesión no se almacena en localStorage

- **GIVEN** un usuario autenticado que cierra sesión
- **WHEN** se inspecciona `localStorage`
- **THEN** no existe ninguna clave con el ID token de Firebase antes ni después del cierre de sesión

### Requirement: Cierre de sesión sin revocación server-side

El cierre de sesión MUST completarse sin invocar ningún endpoint del backend y MUST NOT alterar el contrato del endpoint público existente `POST /api/v1/auth/logout`. Los ID tokens emitidos antes del cierre de sesión siguen siendo válidos hasta su expiración natural.

#### Scenario: El logout no llama al backend

- **GIVEN** un usuario autenticado en el panel
- **WHEN** activa el control "Cerrar sesión"
- **THEN** no se envía ninguna petición a la API como parte del cierre de sesión
- **AND** el cierre de sesión se considera completo con la redirección a `/login`

#### Scenario: El endpoint público de logout no cambia

- **WHEN** se inspecciona `POST /api/v1/auth/logout`
- **THEN** permanece público, sin requerir autenticación, y su respuesta sigue siendo la documentada actualmente

#### Scenario: Un ID token previo sigue siendo aceptado hasta expirar

- **GIVEN** un ID token obtenido antes del cierre de sesión
- **WHEN** se usa ese token contra un endpoint protegido antes de su expiración
- **THEN** la API lo acepta, porque v1 no revoca refresh tokens
