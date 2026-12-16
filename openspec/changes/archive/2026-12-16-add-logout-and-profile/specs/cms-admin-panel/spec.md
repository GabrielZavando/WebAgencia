# Spec Delta: cms-admin-panel

## ADDED Requirements

### Requirement: Página de perfil servida por el panel

The system **SHALL** servir la página de perfil en la ruta `/admin/profile` desde `apps/admin` (Astro SSR), renderizada en servidor con la isla React del formulario de perfil hidratada en el cliente, siguiendo el mismo mecanismo de protección del resto de rutas `/admin/*`.

#### Scenario: Ruta renderizada en servidor

- **WHEN** un usuario autenticado accede a `/admin/profile`
- **THEN** la aplicación `apps/admin` responde con HTML generado en servidor
- **AND** la isla del formulario de perfil se hidrata en el cliente

#### Scenario: Acceso sin sesión redirige al login

- **GIVEN** un usuario sin sesión activa
- **WHEN** accede a `/admin/profile`
- **THEN** es redirigido a `/login` siguiendo el mismo mecanismo del resto de rutas `/admin/*`

### Requirement: Gate de sesión resuelta en la página de perfil

The system **SHALL** diferir la primera consulta a `GET /api/v1/auth/me` y el render del formulario de perfil hasta la primera emisión de `onAuthStateChanged`, evitando que el estado transitorio sin sesión dispare un `401` espurio con redirección a `/login`.

#### Scenario: Sin fetch ni render antes de la primera emisión

- **GIVEN** la isla de perfil hidratada con `auth.currentUser` inicialmente `null` y la primera emisión de `onAuthStateChanged` pendiente
- **WHEN** la isla se hidrata
- **THEN** no se dispara la consulta a `GET /api/v1/auth/me` ni se renderiza el formulario
- **AND** no se redirige a `/login` durante el estado transitorio

#### Scenario: Carga autenticada tras la primera emisión

- **WHEN** `onAuthStateChanged` emite un usuario con sesión válida
- **THEN** la isla consulta `GET /api/v1/auth/me` con el header `Authorization: Bearer <ID token>` y renderiza el formulario con los datos del perfil

#### Scenario: Sin sesión tras la primera emisión

- **WHEN** la primera emisión de `onAuthStateChanged` llega sin usuario autenticado
- **THEN** la isla no muestra datos parciales del perfil y el usuario termina en `/login`

### Requirement: Formulario de perfil

The system **SHALL** mostrar en `/admin/profile` los datos del usuario autenticado con `email` y `role` en solo lectura y los campos `full_name` y `avatar_url` editables, con validación cliente, estados de carga, error y éxito, y sin mostrar datos parciales.

#### Scenario: Carga inicial del perfil

- **WHEN** la isla obtiene el perfil desde `GET /api/v1/auth/me`
- **THEN** muestra `email` y `role` como campos no editables
- **AND** precarga `full_name` y el avatar actual (o un placeholder si `avatar_url` es `null`)

#### Scenario: Guardado exitoso

- **WHEN** el usuario edita `full_name` o el avatar y envía el formulario con datos válidos
- **THEN** se envía `PATCH /api/v1/auth/me` con el header `Authorization: Bearer <ID token>`
- **AND** al recibir `200` el formulario muestra la confirmación y refleja los datos actualizados devueltos por la API

#### Scenario: Validación cliente de full_name

- **WHEN** el usuario envía el formulario con `full_name` vacío o solo espacios
- **THEN** se muestra un error de validación inline y no se envía la petición

#### Scenario: Error al guardar

- **WHEN** la API responde con un error distinto de `401`
- **THEN** el formulario muestra el mensaje de error de la API y conserva los valores ingresados

#### Scenario: Sesión expirada al guardar

- **WHEN** la API responde `401 Unauthorized`
- **THEN** se muestra el error de sesión y se redirige a `/login`

### Requirement: Navegación de perfil y cierre de sesión en el Sidebar

The system **SHALL** habilitar en el Sidebar del panel el enlace "Perfil" apuntando a `/admin/profile` con estado activo, y un control "Cerrar sesión" que ejecuta el cierre de sesión del panel.

#### Scenario: Enlace Perfil habilitado y activo

- **WHEN** el usuario autenticado ve el Sidebar del panel
- **THEN** el enlace "Perfil" no está deshabilitado y navega a `/admin/profile`
- **AND** cuando la ruta actual es `/admin/profile` el enlace se muestra como activo

#### Scenario: Control Cerrar sesión visible

- **WHEN** el usuario autenticado ve el Sidebar del panel
- **THEN** el control "Cerrar sesión" está disponible en la navegación del panel

#### Scenario: El control Cerrar sesión cierra la sesión

- **WHEN** el usuario autenticado activa el control "Cerrar sesión" del Sidebar
- **THEN** se ejecuta el cierre de sesión del client SDK de Firebase Auth y el navegador redirige a `/login`

### Requirement: Pruebas unitarias Vitest para el perfil y el cierre de sesión

The system **SHALL** tener pruebas unitarias Vitest para la isla del formulario de perfil y para el control de cierre de sesión, que verifiquen el renderizado, el gate de sesión, el envío del header `Authorization: Bearer <token>` y la redirección a `/login`.

#### Scenario: ProfileForm renderiza y envía el token

- **WHEN** se renderiza la isla de perfil con un perfil cargado y se envía el formulario
- **THEN** se muestran `email` y `role` en solo lectura y los campos editables
- **AND** la llamada `PATCH /api/v1/auth/me` incluye el header `Authorization: Bearer <token>` obtenido del helper de autenticación del panel

#### Scenario: LogoutButton cierra sesión y redirige

- **WHEN** se activa el control de cierre de sesión con una sesión activa
- **THEN** se invoca el cierre de sesión del client SDK de Firebase Auth y se navega a `/login`

#### Scenario: La validación estructural del panel sigue en verde

- **WHEN** corre la suite de validación de `apps/admin`
- **THEN** los tests de navegación del Sidebar reflejan los ítems "Perfil" y "Cerrar sesión" y los presupuestos de clases inline se mantienen dentro de los límites existentes
