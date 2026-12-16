# Proposal

## Why

El panel de administración no tiene forma de cerrar sesión: una vez autenticado, el usuario queda dentro del panel hasta que expira la sesión del SDK de Firebase o borra el storage del navegador. Tampoco existe una página donde el usuario vea y mantenga su propio perfil (`full_name`, `avatar_url`), aunque el documento `users/{uid}` ya define esos campos y `GET /api/v1/auth/me` ya los expone. Sin logout ni perfil, el panel no cumple el ciclo básico de sesión de un CMS y el campo `avatar_url` permanece muerto en el modelo de datos.

## What Changes

- **Logout client-side en el panel**: ítem "Cerrar sesión" en el sidebar de `apps/admin` que ejecuta `signOut(auth)` del Firebase client SDK (limpia la sesión persistida en IndexedDB) y redirige a `/login`.
- **Página de perfil `/admin/profile`**: nueva ruta servida por `apps/admin` con gate de sesión resuelta (`onAuthStateChanged`), que muestra `email` y `role` en solo lectura y permite editar `full_name` y `avatar_url`.
- **Nuevo endpoint self-service `PATCH /api/v1/auth/me`**: protegido solo por `AuthGuard` (cualquier usuario autenticado, admin o editor), acepta únicamente `full_name` y `avatar_url`. No acepta `role`, `is_active` ni `email`, por lo que no habilita escalada de privilegios.
- **Persistencia de `avatar_url`**: la capa de persistencia de usuarios deja de descartar `avatar_url` (hoy `UsersRepository.update` solo aplica `full_name`, `role` e `is_active`) para que el perfil guardado sobreviva al logout/login.
- **Avatar reutilizando la biblioteca de medios**: la página de perfil abre `MediaLibrary` en modo selección restringido a imágenes (subida incluida vía `POST /api/v1/media`, ya permitido para admin y editor) y persiste la URL pública del medio en `users.avatar_url`.
- **Ítem "Perfil" en el sidebar** apuntando a `/admin/profile`, con estado activo como el resto de secciones.

Fuera de alcance (v1): revocación server-side de refresh tokens, cambio de email, cambio de password, edición de `role`/`is_active` desde el perfil propio, y cualquier cambio al endpoint público `POST /api/v1/auth/logout` existente (hoy es un no-op que solo limpia cookies que el backend nunca emite).

## Capabilities

### New Capabilities

<!-- Ninguna: todo el comportamiento se expresa como delta sobre capabilities existentes. -->

### Modified Capabilities

- `user-profiles`: se agrega el requisito de actualización del perfil propio vía `PATCH /api/v1/auth/me` (solo `full_name` y `avatar_url`, sin campos de privilegios) y la persistencia de `avatar_url` en Firestore.
- `client-portal-auth`: se agrega el requisito de cierre de sesión desde el panel (`signOut` del client SDK + redirección a `/login`), explícitamente sin cookies ni revocación server-side.
- `cms-admin-panel`: se agregan los requisitos de la página `/admin/profile` (render en servidor, gate de sesión, formulario de perfil) y de los ítems "Perfil" y "Cerrar sesión" en el sidebar.
- `media-library`: se agrega el requisito de selección restringida a imágenes para consumidores que solo aceptan imágenes (avatar), preservando intacto el comportamiento del modo modal actual.

## Impact

- **API (`apps/api`)**: `auth.controller.ts` (nuevo `PATCH /me`), nuevo `UpdateProfileDto`, `users.service.ts` / `users.repository.ts` (persistencia de `avatar_url`), y tests Jest asociados. `users.controller.ts` no cambia (sigue admin-only, sin tocar `PATCH /users/:id`).
- **Admin (`apps/admin`)**: `Sidebar.astro` (dos ítems nuevos), nueva isla React de logout, nueva página `src/pages/admin/profile/index.astro` con su isla de formulario, `MediaLibrary` (prop opcional para restringir a imágenes), y actualización de los tests de validación estructural que verifican la lista exacta de links del sidebar y el presupuesto de clases inline.
- **Shared types (`packages/shared-types`)**: exportar el tipo `User` para tipar el perfil en el admin sin duplicar definiciones.
- **Docs**: `docs/api-spec.yml` (nuevo `PATCH /api/v1/auth/me` y su body) y `docs/data-model.md` (semántica de `avatar_url` como URL pública de un medio).
- **Dependencias**: ninguna nueva (`firebase`, `lucide-react` y los componentes shadcn/ui existentes bastan); la whitelist de `dependency-audit.test.ts` no requiere cambios.
- **Riesgos**: `users.controller.ts` exige 100% de cobertura y `src/lib/auth-headers.ts` también; los tests de validación de `AuthGuard.tsx` restringen su contenido, por lo que el gate de sesión del perfil se implementa en la isla de la página y no modificando `AuthGuard`.
