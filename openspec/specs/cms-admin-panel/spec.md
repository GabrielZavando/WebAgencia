# cms-admin-panel Specification

## Purpose
Definir el esqueleto del panel de administración del CMS: el shell en `/admin` (sidebar, header, área de contenido), la base de componentes shadcn/ui integrada a los tokens del design system, y la página de prueba del editor Tiptap con extensión de imágenes preparada para URLs de Firebase Storage.

## Requirements

### Requirement: Layout base del panel de administración
The system **SHALL** renderizar `/admin` como shell administrativo (sidebar + header + área de contenido) construido con Tailwind utility-first, tokens del design system y componentes shadcn/ui, servido por `apps/admin`, sin llamadas a la API ni datos de ejemplo en el shell.

#### Scenario: /admin renderiza el shell
- **WHEN** un usuario accede a `/admin`
- **THEN** ve un sidebar con navegación, un header y un área de contenido principal
- **AND** no se realiza ninguna llamada a la API desde el shell

#### Scenario: Sidebar colapsable en mobile
- **GIVEN** un viewport menor a 1024px
- **WHEN** el usuario activa el botón del menú (con `aria-label`)
- **THEN** el sidebar se muestra/oculta sin recargar la página

#### Scenario: El shell sigue el tema del sitio
- **GIVEN** el sitio en modo claro u oscuro
- **WHEN** se renderiza el shell
- **THEN** usa tokens del sistema (`bg-surface`, `text-text`, `border-border`) y cambia con el tema

### Requirement: Base de shadcn/ui configurada
The system **SHALL** tener shadcn/ui configurado en `apps/admin`: `components.json`, utilidad `cn()` en `src/lib/utils.ts`, y variables CSS de shadcn mapeadas a los tokens del design system (temas claro y oscuro).

#### Scenario: cn combina y deduplica clases
- **WHEN** se invoca `cn("px-2", cond && "py-1", "px-4")`
- **THEN** retorna las clases combinadas con tailwind-merge (el `px` conflictivo queda resuelto)

#### Scenario: Componentes shadcn usan los colores del sitio
- **WHEN** se renderiza un componente shadcn/ui
- **THEN** sus colores provienen de las variables puente mapeadas a los tokens del design system

#### Scenario: shadcn no vive en el sitio público
- **WHEN** se inspecciona `apps/web`
- **THEN** no contiene `components.json` ni `src/components/ui/`

### Requirement: Guardarraíles de validación actualizados
The system **SHALL** mantener en verde la suite de validación estructural de `apps/web` y `apps/admin` con el código del panel en su aplicación y las dependencias aprobadas por aplicación.

#### Scenario: Allowlist de dependencias incluye las nuevas deps
- **GIVEN** las dependencias de shadcn/ui y Tiptap instaladas en el package.json correspondiente
- **WHEN** corre `tests/validation/dependency-audit.test.ts`
- **THEN** la aserción de dependencias aprobadas pasa (deps agregadas a `ALLOWED_NEW_DEPS`)

#### Scenario: admin-cleanup refleja el nuevo shell
- **WHEN** corre `tests/validation/admin-cleanup.test.ts` en cada aplicación
- **THEN** en `apps/web` exige la ausencia de páginas/componentes de administración
- **AND** en `apps/admin` exige la presencia de `AdminLayout.astro`, `components/admin/` y `components/ui/`

#### Scenario: La suite web verifica la ausencia del panel
- **WHEN** corre la validación estructural de `apps/web`
- **THEN** verifica que no existan `src/pages/admin/`, `src/pages/login/`, `src/components/admin/`, `src/components/auth/`, `src/components/ui/` ni `AdminLayout.astro`
- **AND** verifica que `apps/web` no declare `@astrojs/node` ni adaptadores

#### Scenario: La suite admin verifica el panel
- **WHEN** corre la validación estructural de `apps/admin`
- **THEN** verifica la existencia de `src/pages/admin/`, `src/pages/login/`, `AdminLayout.astro`, `components/admin/` y `components/ui/`
- **AND** verifica que `astro.config.mjs` declare `output: 'server'` y `@astrojs/node`

### Requirement: Interfaz de administración de categorías (cms-admin-panel)

The system **SHALL** proporcionar una interfaz de administración para gestionar categorías en el panel del CMS, incluyendo listado, creación, edición y eliminación.

#### Categoria-UI-1: Vista de listado de categorías
- **WHEN** un usuario autenticado accede a `/admin/categories`
- **THEN** ve una tabla con todas las categorías (nombre, slug, descripción, fechas)
- **AND** cada fila tiene botones de editar y eliminar

#### Categoria-UI-2: Formulario de creación de categoría
- **WHEN** un usuario admin/editor hace clic en "Nueva categoría"
- **THEN** ve un formulario con campos: nombre, slug, descripción
- **AND** al enviar con datos válidos se crea la categoría y se redirige al listado

#### Categoria-UI-3: Formulario de edición de categoría
- **WHEN** un usuario admin/editor hace clic en "Editar" en una categoría
- **THEN** ve el formulario precargado con los datos de la categoría
- **AND** al enviar se actualizan los datos y se redirige al listado

#### Categoria-UI-4: Eliminación con confirmación
- **WHEN** un usuario admin hace clic en "Eliminar" en una categoría
- **THEN** se muestra un diálogo de confirmación
- **AND** si confirma, se envía `DELETE` al backend y la categoría desaparece del listado

#### Categoria-UI-5: Autenticación en llamadas al API
- **WHEN** el frontend hace llamadas mutantes (POST, PATCH, DELETE) a `/api/v1/categories`
- **THEN** incluye el header `Authorization: Bearer <token>` con el Firebase ID token
- **AND** si el token es inválido o expirado, se redirige al login

#### Categoria-UI-6: Manejo de errores
- **WHEN** el backend retorna 400 (slug duplicado, categoría con artículos)
- **THEN** se muestra el mensaje de error al usuario
- **AND** si el backend retorna 404, se muestra "Categoría no encontrada"

#### Categoria-UI-7: Navegación en el Sidebar
- **WHEN** el usuario está autenticado y tiene rol admin o editor
- **THEN** el enlace "Categorías" en el Sidebar está habilitado y apunta a `/admin/categories`

### Requirement: Componente Table de shadcn/ui

The system **SHALL** tener un componente `Table` de shadcn/ui en `apps/web/src/components/ui/table.tsx` para usar en la vista de listado de categorías.

#### Scenario: Table component exists
- **WHEN** se importa `Table` desde `@/components/ui/table`
- **THEN** el componente está disponible y usa los tokens del design system

### Requirement: Vista de listado de artículos

The system **SHALL** renderizar `/admin/articles` con una tabla de artículos usando componentes shadcn/ui (`Table`, `Badge`, `Button`) que muestre título, categoría, estado, fecha y acciones.

#### Scenario: Listado con artículos
- **WHEN** un usuario autenticado accede a `/admin/articles`
- **THEN** ve una tabla con los artículos devueltos por `GET /api/v1/articles`
- **AND** cada fila muestra título, categoría, badge de estado (`draft` o `published`), fecha y acciones de editar/eliminar

#### Scenario: Estado de carga
- **WHEN** la tabla solicita los artículos por primera vez
- **THEN** muestra un estado de carga visible antes de renderizar los datos

#### Scenario: Listado vacío
- **WHEN** la API devuelve una lista vacía
- **THEN** la vista muestra el mensaje "No hay artículos aún" y un botón para crear el primero

#### Scenario: Error al cargar
- **WHEN** la API responde con error
- **THEN** la vista muestra un mensaje de error amigable y un botón "Reintentar"

### Requirement: Editor de artículos con Tiptap

The system **SHALL** renderizar `/admin/articles/form?id=<id>` para crear (`?id=new`) y editar artículos, con título, slug auto-generado, extracto derivado del contenido, categoría, estado, imagen de portada seleccionada desde la biblioteca de medios y contenido Tiptap como isla React.

#### Scenario: Crear artículo
- **WHEN** un usuario autenticado completa los campos obligatorios y guarda en modo creación
- **THEN** el frontend envía `POST /api/v1/articles` con el contenido Tiptap JSON
- **AND** al finalizar redirige al listado `/admin/articles`

#### Scenario: Editar artículo existente
- **WHEN** un usuario autenticado accede a `/admin/articles/form?id=art123`
- **THEN** el formulario se precarga con los datos del artículo obtenidos de `GET /api/v1/articles/art123`
- **AND** al guardar envía `PATCH /api/v1/articles/art123`

#### Scenario: Slug auto-generado
- **WHEN** el usuario escribe el título en modo creación
- **THEN** el slug se genera automáticamente en minúsculas, sin acentos y separado por guiones
- **AND** el usuario puede editarlo manualmente antes de guardar

#### Scenario: Publicar y despublicar
- **WHEN** el usuario cambia el estado entre `draft` y `published` y guarda
- **THEN** el cambio se envía en el campo `status` al backend

#### Scenario: Contenido Tiptap serializado
- **GIVEN** el usuario escribe contenido en el editor
- **WHEN** guarda el artículo
- **THEN** el body incluye `content` como documento Tiptap JSON (`{ type: 'doc', content: [...] }`)

#### Scenario: Extracto derivado del contenido
- **GIVEN** el modelo `Article` no tiene campo `excerpt`
- **WHEN** el usuario edita el contenido
- **THEN** el formulario muestra una vista previa del extracto generado a partir del texto plano de Tiptap
- **AND** el extracto no se envía como campo independiente al backend

#### Scenario: Portada seleccionada desde la biblioteca de medios
- **GIVEN** la biblioteca de medios está implementada
- **WHEN** el usuario selecciona una imagen de portada desde la biblioteca de medios
- **THEN** el formulario envía en `cover_media_id` el identificador real del medio seleccionado
- **AND** el formulario muestra la vista previa de la portada usando la URL del medio

#### Scenario: Portada por URL temporal
- **GIVEN** artículos creados antes de la biblioteca de medios que tienen una URL en `cover_media_id`
- **WHEN** el usuario edita el artículo sin seleccionar una portada nueva
- **THEN** el formulario preserva el valor temporal y no lo corrompe
- **AND** solo al seleccionar una portada desde la biblioteca se reemplaza por el `id` real del medio

### Requirement: Autenticación Bearer en acciones de artículos

The system **SHALL** incluir el header `Authorization: Bearer <Firebase ID token>` en las llamadas a la API del panel de artículos.

#### Scenario: Llamada autenticada
- **WHEN** la isla de artículos realiza `GET`, `POST`, `PATCH` o `DELETE`
- **THEN** obtiene el Firebase ID token del usuario actual y lo envía en `Authorization`

#### Scenario: Token inválido o expirado
- **WHEN** la API responde `401 Unauthorized`
- **THEN** la vista muestra el error de sesión y redirige al login

### Requirement: Navegación de artículos en el Sidebar

The system **SHALL** habilitar el enlace "Artículos" del Sidebar apuntando a `/admin/articles`.

#### Scenario: Enlace habilitado
- **WHEN** el usuario autenticado ve el Sidebar del admin
- **THEN** el enlace "Artículos" no está deshabilitado y navega a `/admin/articles`

#### Scenario: Estado activo
- **WHEN** el usuario está en `/admin/articles` o en `/admin/articles/form`
- **THEN** el enlace "Artículos" se muestra como activo

### Requirement: Panel de administración como aplicación independiente
The system **SHALL** servir el panel de administración desde `apps/admin` como aplicación Astro en modo servidor, incluyendo las rutas `/login` y `/admin/*`, sin depender del build del sitio público.

#### Scenario: Login servido por la aplicación admin
- **WHEN** un usuario accede a `/login` en el dominio del panel
- **THEN** la aplicación `apps/admin` renderiza el formulario de autenticación en servidor
- **AND** el sitio público no sirve esa ruta

#### Scenario: Rutas del panel renderizadas en servidor
- **WHEN** un usuario accede a `/admin`, `/admin/articles` o `/admin/categories`
- **THEN** la aplicación `apps/admin` responde con HTML generado en servidor
- **AND** las islas React se hidratan en el cliente

#### Scenario: Independencia del despliegue del panel
- **WHEN** se despliega una nueva versión de `apps/admin`
- **THEN** no es necesario reconstruir ni redesplegar el sitio público
- **AND** el login y el panel comparten el mismo dominio de administración

### Requirement: Autenticación del panel en su propia aplicación
The system **SHALL** inicializar Firebase Auth y resolver el token Bearer dentro de `apps/admin`, sin incluir esa configuración en el bundle del sitio público.

#### Scenario: Token resuelto en el panel
- **WHEN** una isla del panel necesita llamar a la API
- **THEN** obtiene el Firebase ID token desde la sesión activa en `apps/admin`

#### Scenario: Sitio público sin Firebase Auth
- **WHEN** se inspecciona el bundle del sitio público
- **THEN** no contiene el SDK de Firebase Auth ni el helper de cabeceras de autenticación

### Requirement: Pruebas unitarias Vitest para CategoriesTable
The system **SHALL** tener pruebas unitarias Vitest para el componente `CategoriesTable` que verifiquen el renderizado de la tabla y el envío del header `Authorization: Bearer <token>` en las llamadas a la API.

#### Scenario: CategoriesTable renderiza listado de categorías
- **WHEN** se renderiza `CategoriesTable` con categorías iniciales
- **THEN** se muestra una tabla con Nombre, Slug, Descripción y acciones (Editar, Eliminar)

#### Scenario: CategoriesTable envía token Bearer en DELETE
- **WHEN** se dispara la eliminación de una categoría
- **THEN** la llamada `fetch` a `DELETE /api/v1/categories/:id` incluye el header `Authorization: Bearer <token>` obtenido de `getAuthHeaders()`

#### Scenario: CategoriesTable muestra estado de carga y error
- **WHEN** la API de listado responde con error o está cargando
- **THEN** se muestra el estado correspondiente (carga o mensaje de error)

### Requirement: Pruebas unitarias Vitest para CategoryForm
The system **SHALL** tener pruebas unitarias Vitest para el componente `CategoryForm` que verifiquen el renderizado del formulario, la validación del slug y el envío del header `Authorization: Bearer <token>` en POST/PATCH.

#### Scenario: CategoryForm renderiza en modo creación
- **WHEN** se renderiza `CategoryForm` con `categoryId="new"`
- **THEN** se muestra el formulario con campos Nombre, Slug, Descripción y botón "Crear categoría"

#### Scenario: CategoryForm valida slug URL-friendly
- **WHEN** el usuario ingresa un slug con mayúsculas o caracteres especiales
- **THEN** se muestra un error de validación y no se envía la petición

#### Scenario: CategoryForm envía token Bearer en POST
- **WHEN** se envía el formulario en modo creación con datos válidos
- **THEN** la llamada `fetch` a `POST /api/v1/categories` incluye el header `Authorization: Bearer <token>`

### Requirement: Prueba E2E opcional en Playwright para creación de categoría
The system **SHALL** (opcional) tener una prueba E2E en Playwright que simule la creación completa de una categoría desde la UI.

#### Scenario: E2E crear categoría desde el panel
- **WHEN** un usuario autenticado navega a `/admin/categories/form?id=new`, completa nombre y slug, y envía el formulario
- **THEN** se crea la categoría y se redirige al listado `/admin/categories`

### Requirement: Comportamiento del overlay y toggle del sidebar en desktop y móvil
The system **SHALL** mostrar el sidebar fijo y siempre visible en pantallas `lg` (1024px) o mayores, sin backdrop ni botón de cierre, y en pantallas menores a 1024px el sidebar inicia cerrado, se abre al clic en el botón del menú y muestra un backdrop oscuro (`bg-black/40`) que se cierra al hacer clic sobre él.

#### Scenario: Desktop no muestra backdrop ni bloquea el contenido
- **GIVEN** un viewport de 1024px o mayor (`lg` en adelante)
- **WHEN** se carga el panel de administración en `/admin`
- **THEN** el sidebar está visible por defecto (`translate-x-0`)
- **AND** no existe un elemento de backdrop/overlay en el DOM
- **AND** el contenido principal no está opacado ni bloqueado

#### Scenario: Móvil inicia con sidebar cerrado y sin backdrop
- **GIVEN** un viewport menor a 1024px
- **WHEN** se carga el panel de administración en `/admin`
- **THEN** el sidebar está oculto (`-translate-x-full`)
- **AND** no existe un elemento de backdrop/overlay en el DOM

#### Scenario: Móvil abre sidebar y muestra backdrop al clic en el botón
- **GIVEN** un viewport menor a 1024px y el sidebar cerrado
- **WHEN** el usuario hace clic en el botón de alternancia del menú (`aria-label="Abrir menú de navegación"`)
- **THEN** el sidebar se muestra (`translate-x-0`)
- **AND** aparece un backdrop oscuro (`fixed inset-0 bg-black/40`)
- **AND** el botón tiene `aria-expanded="true"`

#### Scenario: Móvil cierra sidebar y oculta backdrop al clic en el backdrop
- **GIVEN** un viewport menor a 1024px, el sidebar abierto y el backdrop visible
- **WHEN** el usuario hace clic en el backdrop oscuro
- **THEN** el sidebar se oculta (`-translate-x-full`)
- **AND** el backdrop deja de estar visible
- **AND** el botón tiene `aria-expanded="false"`

### Requirement: Navegación de medios en el Sidebar

The system **SHALL** habilitar el enlace "Medios" del Sidebar apuntando a `/admin/media`.

#### Scenario: Enlace habilitado
- **WHEN** el usuario autenticado ve el Sidebar del admin
- **THEN** el enlace "Medios" no está deshabilitado y navega a `/admin/media`

#### Scenario: Estado activo
- **WHEN** el usuario está en `/admin/media`
- **THEN** el enlace "Medios" se muestra como activo

### Requirement: Página de gestión de medios servida por el panel

The system **SHALL** servir la página de gestión de medios en la ruta `/admin/media` desde `apps/admin` (Astro SSR), renderizada en servidor con la isla React de la biblioteca de medios en modo página completa hidratada en el cliente.

#### Scenario: Ruta renderizada en servidor
- **WHEN** un usuario accede a `/admin/media`
- **THEN** la aplicación `apps/admin` responde con HTML generado en servidor
- **AND** la isla de la biblioteca de medios en modo página se hidrata en el cliente

#### Scenario: Acceso restringido al panel
- **GIVEN** la página `/admin/media` está protegida por la autenticación del panel
- **WHEN** un usuario no autenticado accede a la página
- **THEN** es redirigido al login siguiendo el mismo mecanismo del resto de rutas `/admin/*`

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
