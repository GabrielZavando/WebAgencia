# Spec Delta

## MODIFIED Requirements

### Requirement: Base visual del login con TailAdmin

The system **SHALL** renderizar el formulario de login usando la isla de login de TailAdmin (versión React) como base visual (tarjeta, inputs de email y contraseña, botón submit), manteniendo inalterado el flujo de autenticación (Firebase Auth + `POST /api/v1/auth/login`, redirección a `/admin`, ID token enviado como header `Authorization: Bearer` en cada petición autenticada, sin registro, sin recuperación de contraseña).

#### Scenario: Login renderizado con componente de TailAdmin
- **WHEN** el usuario abre `/login`
- **THEN** el formulario es renderizado por la isla de login de TailAdmin hidratada con `client:load`
- **AND** la isla muestra tarjeta de login, campo email, campo contraseña y botón submit
- **AND** el foco va automáticamente al primer campo (email)
- **AND** Tab navega ordenadamente entre campos y botón submit
- **AND** el form se puede enviar presionando Enter

#### Scenario: Envío exitoso redirige a /admin
- **WHEN** el usuario introduce email y password válidos y hace submit
- **AND** la autenticación de Firebase (`signInWithEmailAndPassword`) tiene éxito
- **AND** el backend responde 200 a `POST /api/v1/auth/login` con `{ data: { user }, meta: { message } }`
- **THEN** el navegador redirige a `/admin`
- **AND** no se guarda el token en `localStorage` (la sesión la gestiona el client SDK de Firebase Auth; cada petición autenticada envía el ID token vigente vía header `Authorization: Bearer`)

#### Scenario: Credenciales inválidas muestran mensaje genérico
- **WHEN** el usuario introduce email o password incorrectos
- **AND** Firebase responde `auth/invalid-credential` o el backend responde 401
- **THEN** aparece un mensaje genérico "Credenciales inválidas"
- **AND** no se revela si el email existe

#### Scenario: Rate limit deshabilita el botón temporalmente
- **WHEN** el backend responde 429 tras múltiples intentos
- **THEN** aparece "Demasiados intentos, espera unos minutos"
- **AND** el botón submit se deshabilita por 60 segundos

#### Scenario: Error de red muestra mensaje inline
- **WHEN** el backend no responde y el timeout expira
- **THEN** aparece "Error de conexión, intenta más tarde" mostrado inline dentro del formulario
- **AND** no se muestra botón "Reintentar"

### Requirement: Endpoint consumido
The system **SHALL** POST a `${PUBLIC_API_URL}/api/v1/auth/login` con `{ id_token }`, donde `id_token` es el token de ID emitido por Firebase Auth para el usuario autenticado.

#### Scenario: Login con credenciales válidas
- **Given** el usuario introduce email válido y password de 8+ caracteres
- **And** Firebase Auth autentica al usuario con `signInWithEmailAndPassword`
- **When** hace click en "Iniciar sesión"
- **Then** el cliente obtiene el `id_token` de Firebase y lo envía en el body
- **And** la API responde 200 con `{ data: { user }, meta: { message } }`
- **And** el navegador redirige a `/admin`
- **And** no se guarda el token en localStorage; la sesión la gestiona el client SDK de Firebase Auth y las peticiones autenticadas envían el ID token vigente vía header `Authorization: Bearer`.

### Requirement: Sin persistencia cliente del token
The system **SHALL NOT** persistir el token de Firebase en `localStorage` ni gestionar la sesión vía cookies. La sesión la mantiene el client SDK de Firebase Auth y cada petición autenticada incluye el ID token vigente en el header `Authorization: Bearer`.

#### Scenario: Token no en localStorage
- **Given** el usuario se autentica exitosamente
- **When** se inspecciona `localStorage`
- **Then** no existe clave con el ID token de Firebase

#### Scenario: Peticiones autenticadas usan header Bearer
- **Given** el usuario tiene sesión activa de Firebase Auth en el panel admin
- **When** una isla de React del admin llama a un endpoint protegido de la API
- **Then** la petición incluye `Authorization: Bearer <id_token>` obtenido vía `user.getIdToken()`
- **AND** no se envía ni se requiere ninguna cookie de sesión

#### Scenario: El backend no emite cookies de sesión en el login
- **Given** el usuario hace login con credenciales válidas
- **WHEN** la API responde 200 a `POST /api/v1/auth/login`
- **THEN** la respuesta no establece ninguna cookie de sesión
- **AND** la autenticación de endpoints protegidos depende exclusivamente del header `Authorization: Bearer`
