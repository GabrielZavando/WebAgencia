# Design

## Context

Estado actual relevante (verificado en el código; la motivación está en `proposal.md`):

- **API**: `UsersController` es admin-only a nivel de clase (`@UseGuards(AuthGuard, RolesGuard)` + `@SetRoles('admin')`), por lo que `GET /users/:id` y `PATCH /users/:id` no sirven para un perfil self-service. `UpdateUserDto` solo declara `full_name`, `role`, `is_active`; el `ValidationPipe` global usa `whitelist: true` + `forbidNonWhitelisted: true`, así que un `avatar_url` en el body devuelve 400. `UsersRepository.update()` solo aplica esos tres campos, por lo que `avatar_url` nunca se persiste (siempre `null` en todas las escrituras actuales).
- `GET /api/v1/auth/me` ya existe, está protegido solo por `AuthGuard` (sin `RolesGuard`) y devuelve el perfil completo desde `users/{uid}` vía `UsersService.findById` (404 si no existe). `AuthGuard` resuelve el rol desde custom claims o Firestore con fallback deny-by-default `'user'`.
- `POST /api/v1/auth/logout` es público y solo emite `Set-Cookie` para cookies `session`/`token` que el backend nunca setea: es un no-op. `FirebaseService` no expone `revokeRefreshTokens`; `verifyIdToken` ya usa `checkRevoked: true`.
- **Admin**: no existe ningún `signOut`. `AuthGuard.tsx` solo redirige según haya usuario o no, no valida rol, no expone estado de "sesión resuelta", y su contenido está restringido por tests de validación (`authguard-layout.test.ts`, `authguard-overlay.test.ts`). El patrón de gate "auth-ready" existe solo dentro de `MediaManagerPage.tsx`. `Sidebar.astro` es markup estático con una lista `links` y constantes en `sidebarClassNames`; `tests/components/sidebar-render.test.ts` verifica la lista exacta de links y tokens de clase, y `tailwind-class-soup.test.ts` limita las clases inline de `Sidebar.astro`.
- `MediaLibrary` ya tiene modo selección (`onSelect`), filtros `Todos`/`Imágenes`/`PDFs` aplicados client-side sobre la página cargada y subida vía `POST /api/v1/media` (permitida a `admin` y `editor`, con objetos públicos en Storage). La prop `mode` solo cambia el texto de ayuda: no restringe ni preselecciona el filtro.
- `packages/shared-types` no exporta el tipo `User`.

## Goals / Non-Goals

**Goals:**

- Ciclo de sesión completo en el panel: entrar, cerrar sesión y volver a entrar.
- Perfil self-service para cualquier usuario autenticado (admin o editor) sin tocar el contrato admin de `/users`.
- Cero superficie de escalada de privilegios: el endpoint de perfil no puede escribir `role`, `is_active` ni `email`.
- Reutilizar la infraestructura existente de medios y de navegación del panel, sin dependencias nuevas.

**Non-Goals:**

- Revocación server-side de refresh tokens y endurecimiento de `POST /api/v1/auth/logout`.
- Cambio de email o password; edición de `role`/`is_active` desde el perfil propio.
- Relación formal entre `users` y `media` (no se agrega `avatar_media_id`): `avatar_url` sigue siendo una URL pública suelta.
- Rediseño del shell del panel (dropdown de usuario, header con avatar).
- Refactor de `AuthGuard.tsx` (restringido por tests de validación existentes).

## Decisions

### D1 — Endpoint self-service `PATCH /api/v1/auth/me` en `AuthController`

El perfil propio se actualiza con un endpoint nuevo en `auth.controller.ts`, protegido solo por `AuthGuard` y con `@CurrentUser()` para resolver el uid. `UsersController` queda intacto (admin-only, con su umbral de cobertura del 100%).

- **Alternativas consideradas**: (a) extender `PATCH /users/:id` con una regla "self" (`param.id === request.user.userId`) — mezcla concerns admin/self y obligaría a un DTO distinto para no exponer `role`/`is_active` al self-edit; (b) limitar v1 a admins — incumple el criterio de self-profile y deja a los editores sin perfil editable.
- **Por qué**: superficie mínima, contrato explícito y sin riesgo de escalada: el DTO no declara campos de privilegios y el `ValidationPipe` global rechaza cualquier campo extra con 400.

### D2 — `UpdateProfileDto` con whitelist estricta y semántica `null` vs `undefined`

Nuevo DTO con exactamente dos campos opcionales: `full_name` (string no vacío, trim) y `avatar_url` (string con formato de URL, o `null` explícito para remover el avatar). La persistencia distingue `undefined` (no tocar el campo) de `null` (limpiar avatar), de forma consistente con los checks `!== undefined` que ya usa el repositorio.

- **Alternativas consideradas**: reutilizar `UpdateUserDto` — rechazado, arrastra `role`/`is_active` al endpoint self-service.

### D3 — Persistencia dedicada `updateProfile` en service y repository

Se agrega `UsersService.updateProfile(uid, dto)` (con `findById` previo → 404 "Usuario no encontrado") y `UsersRepository.updateProfile(uid, dto)` que aplica solo `full_name`, `avatar_url` y `updated_at`. El método `update` admin existente no se modifica, para no alterar el contrato de `PATCH /users/:id` ni sus tests.

- **Alternativas consideradas**: ampliar `UsersRepository.update` para aceptar `avatar_url` — más pequeño, pero acopla el camino admin y el self-service en un mismo método con tipos más laxos.

### D4 — Logout como ítem del Sidebar con isla React dedicada

`Sidebar.astro` gana un enlace "Perfil" en la lista `links` y un control "Cerrar sesión" renderizado por una isla React nueva (`LogoutButton`, `client:load`) que ejecuta `signOut(auth)` de `firebase/auth` y luego `navigate('/login')` (helper ya existente y mockeable en tests). No llama a la API. Si `auth` es `null` (entorno sin config), redirige a `/login` sin error. Si `signOut` rechaza, no redirige, rehabilita el control y muestra un mensaje de error.

- **Alternativas consideradas**: dropdown de usuario en `Header.astro` — mejor UX futura, pero exige componente nuevo, fetch de perfil en el shell y más tests; fuera del alcance mínimo v1.
- **Restricciones a respetar**: el control reutiliza `sidebarClassNames`; si se requieren clases nuevas, se agregan como constantes en `styles/class-names.ts` y se actualizan los tokens esperados de `sidebar-render.test.ts`. El presupuesto de `tailwind-class-soup.test.ts` para `Sidebar.astro` no debe crecer por literales inline nuevos.

### D5 — Gate de sesión con hook compartido, sin tocar `AuthGuard`

Se extrae un hook `useAuthReady()` en `src/lib/` que resuelve la primera emisión de `onAuthStateChanged` (y considera `auth === null` como listo), y la isla de perfil lo usa para diferir el fetch a `GET /api/v1/auth/me` y el render del formulario. `MediaManagerPage` se migra al mismo hook para no duplicar el patrón, con sus tests existentes como red de seguridad.

- **Alternativas consideradas**: modificar `AuthGuard.tsx` para exponer contexto de sesión — rechazado: sus tests de validación restringen el contenido del archivo y el guard no envuelve el contenido del layout (es hermano del slot).

### D6 — Avatar reutilizando `MediaLibrary` con prop `imageOnly`

`MediaLibrary` recibe una prop opcional `imageOnly?: boolean` (default `false`) que activa el filtro de imágenes al abrir, oculta los medios cuyo `mime_type` no empieza por `image/` y restringe el `accept`/validación de subida a imágenes. La página de perfil abre la biblioteca con `imageOnly` + `onSelect`, guarda `media.url` (URL pública de Storage) en el estado del formulario y muestra la vista previa desde `avatar_url`. El guardado persiste esa URL vía `PATCH /api/v1/auth/me`; no se crea ningún endpoint de avatar ni storage privado.

Detalle de UI: la prop `mode` (que solo cambia el texto de ayuda) gana el valor `'avatar'` con el hint "Selecciona una imagen para usarla como avatar.", para que el modal no muestre el texto de portada de artículo cuando se abre desde el perfil.

- **Alternativas consideradas**: (a) upload directo a un endpoint dedicado de avatar — duplica validación de MIME/tamaño/magic bytes ya implementada en `MediaService`; (b) campo de texto para pegar URL — sin validación ni trazabilidad del medio.
- **Trade-off aceptado**: el filtro de la biblioteca es client-side sobre la página cargada, por lo que en modo `imageOnly` una página puede mostrar menos de 10 medios.

### D7 — Lectura del perfil vía `GET /api/v1/auth/me`

La página de perfil consume `GET /api/v1/auth/me` (ya existente, solo `AuthGuard`, envelope `{ data: User }`) en lugar de `GET /users/:id` (admin-only). No se agrega ningún endpoint de lectura.

### D8 — Tipo `User` en `packages/shared-types`

Se exporta el tipo `User` (id, email, full_name, role, avatar_url, is_active, created_at, updated_at) desde `packages/shared-types` y la isla de perfil lo usa, evitando una definición local duplicada en `apps/admin`.

### D9 — Documentación como fuente de verdad

`docs/api-spec.yml` documenta `PATCH /api/v1/auth/me` (body con `full_name`/`avatar_url`, respuestas 200/400/401/404) antes de implementar, y `docs/data-model.md` precisa que `avatar_url` es la URL pública de un medio de la biblioteca (o `null`). `POST /api/v1/auth/logout` y `/users` no cambian.

### D10 — Hardening server-side fuera de alcance, documentado

No se agrega `revokeRefreshTokens` ni se modifica `POST /api/v1/auth/logout`. Queda como follow-up: `FirebaseService.verifyIdToken` ya valida revocación (`checkRevoked: true`), por lo que revocar refresh tokens en un futuro endpoint autenticado invalidaría los ID tokens existentes sin cambios en el guard.

### D11 — Presupuesto de LOC agregado del sidebar

`tests/validation/tailwind-class-soup.test.ts` mide el LOC físico agregado de cinco componentes (`TailAdminLogin`, `ArticleForm`, `ArticlesTable`, `CategoriesTable`, `Sidebar`) y el límite `MAX_TOTAL_LINES` está exactamente agotado (1290/1290). Cualquier línea nueva en `Sidebar.astro` rompe la aserción `no aumenta el LOC físico agregado de los componentes`.

Decisión: subir `MAX_TOTAL_LINES` por el **delta exacto** de líneas que agregue el sidebar (enlace "Perfil" + isla de logout), con un comentario que aclare que el crecimiento es markup semántico y no class soup. Los presupuestos de clases inline de `Sidebar.astro` (37 tokens / 387 caracteres) no se tocan: el cambio no introduce literales inline, solo constantes de `sidebarClassNames`.

- **Alternativas consideradas**: (a) extraer el `<nav>` a un nuevo `SidebarNav.astro` fuera de la lista de componentes medidos — mantiene el guardarraíl intacto pero implica un refactor mayor al alcance mínimo de la tarea; (b) renderizar la isla desde `AdminLayout.astro` — rompe la caracterización del sidebar.
- **Trade-off aceptado**: el guardarraíl de LOC queda relajado en un delta pequeño y explícito; el guardarraíl de tokens/caracteres inline sigue intacto.

## Risks / Trade-offs

- **[El ID token sigue vivo tras el logout hasta expirar (~1h)]** → Aceptado en v1 y declarado en la spec de `client-portal-auth`; mitigación futura vía `revokeRefreshTokens` (D10).
- **[Un editor ahora puede escribir en su propio `users/{uid}`]** → El DTO no declara `role`, `is_active` ni `email` y el `ValidationPipe` global rechaza campos extra con 400; se cubre con tests explícitos de rechazo.
- **[URL de avatar colgante si el medio se elimina desde `/admin/media`]** → Aceptado: no hay relación formal `avatar_media_id`; la vista previa del perfil debe degradar a placeholder si la imagen no carga.
- **[Romper la validación estructural del sidebar]** → Las tareas incluyen actualizar `sidebar-render.test.ts` (lista exacta de links y tokens) y verificar el presupuesto de `tailwind-class-soup.test.ts`.
- **[Regresión en la página de medios al migrar al hook `useAuthReady`]** → La migración se hace con los tests existentes de `MediaManagerPage` en verde como criterio de aceptación.
- **[Cobertura exigida]** → `users.controller.ts` no se toca (mantiene 100%); el nuevo handler de `auth.controller.ts` y los nuevos módulos del admin deben venir con tests para no degradar los umbrales globales.

## Migration Plan

1. API primero: `PATCH /api/v1/auth/me` es aditivo; el contrato admin y el login no cambian.
2. Admin después: el enlace "Perfil" y la página nueva solo aparecen tras el deploy del admin; el logout es puramente client-side.
3. Sin migración de datos: `avatar_url` ya existe en todos los documentos (hoy `null`).
4. Rollback: revertir ambos despliegues; al ser cambios aditivos, no hay estado que limpiar.

## Open Questions

- Si en el futuro el avatar debe ser un medio gestionado (borrado en cascada, ownership), se requerirá `avatar_media_id` y una regla en el borrado de medios; no afecta v1.
