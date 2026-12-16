# Tasks

## 1. API — perfil self-service (`PATCH /api/v1/auth/me`)

- [x] 1.1 Actualizar `docs/api-spec.yml` con el path `PATCH /api/v1/auth/me` (body `full_name`, `avatar_url`; respuestas 200/400/401/404) y `docs/data-model.md` con la semántica de `avatar_url` (URL pública de un medio o `null`); verificar que ambos archivos documentan el contrato antes de escribir código (`pnpm exec openspec validate add-logout-and-profile --strict` en verde y revisión del diff).
- [x] 1.2 RED: crear `apps/api/src/auth/dto/update-profile.dto.spec.ts` que valide que el DTO acepta `full_name` y `avatar_url` (incluido `null`), y rechaza `role`, `is_active`, `email` y un body vacío; verificar que la suite falla (`pnpm --filter @webastro/api test -- update-profile.dto` en rojo).
- [x] 1.3 GREEN: crear `apps/api/src/auth/dto/update-profile.dto.ts` con whitelist estricta (`full_name` no vacío, `avatar_url` string URL o `null`); verificar que el spec de 1.2 pasa en verde.
- [x] 1.4 RED: agregar casos en `apps/api/src/users/users.repository.spec.ts` (nuevo) y `users.service.spec.ts` para `updateProfile`: persiste `full_name` y `avatar_url`, `null` limpia el avatar, `undefined` no toca el campo, refresca `updated_at` y lanza 404 si no existe el perfil; verificar rojo.
- [x] 1.5 GREEN: implementar `UsersRepository.updateProfile` y `UsersService.updateProfile` sin modificar el camino admin (`update`); verificar que los specs de 1.4 pasan en verde y que `users.service.spec.ts` / `users.controller.spec.ts` previos siguen verdes.
- [x] 1.6 RED: extender `apps/api/src/auth/auth.controller.spec.ts` con `PATCH /me`: 200 con envelope `{ data }`, uid tomado del token (nunca del body), 400 ante campos de privilegios, 401 sin token y 404 sin perfil; verificar rojo.
- [x] 1.7 GREEN: implementar el handler `PATCH /me` en `auth.controller.ts` con `AuthGuard` + `@CurrentUser()` y `UpdateProfileDto`; verificar que los specs de 1.6 pasan en verde y que `users.controller.ts` no fue modificado.

## 2. Shared types — tipo `User`

- [x] 2.1 Exportar el tipo `User` desde `packages/shared-types/src/index.ts` (id, email, full_name, role, avatar_url, is_active, created_at, updated_at) y verificar que el paquete compila (`pnpm --filter @webastro/shared-types build` en verde) y que el tipo es importable desde `apps/admin`.

## 3. Admin — cierre de sesión

- [x] 3.1 RED: crear `apps/admin/src/components/admin/LogoutButton.test.tsx` cubriendo `signOut` + redirección a `/login`, `auth === null` (redirección sin error), fallo de `signOut` (sin redirección, control rehabilitado, mensaje de error) y ausencia de llamadas a la API; verificar rojo (`pnpm --filter @webastro/admin test -- LogoutButton`).
- [x] 3.2 GREEN: crear `apps/admin/src/components/admin/LogoutButton.tsx` usando `signOut` de `firebase/auth` y `navigate` de `src/lib/navigate.ts`; verificar que el test de 3.1 pasa en verde.
- [x] 3.3 RED: actualizar `apps/admin/tests/components/sidebar-render.test.ts` para exigir el enlace "Perfil" → `/admin/profile` y el control "Cerrar sesión" (más los tokens de clase nuevos si se agregan constantes); verificar rojo.
- [x] 3.4 GREEN: modificar `apps/admin/src/components/admin/Sidebar.astro` (enlace "Perfil" en `links`, control de logout con la isla `client:load`) y `src/styles/class-names.ts` (constante `logoutButton` como cadena literal completa); subir `MAX_TOTAL_LINES` en `tests/validation/tailwind-class-soup.test.ts` por el delta exacto de líneas del sidebar (D11) sin tocar los presupuestos de tokens/caracteres inline; verificar que `sidebar-render.test.ts` y `tailwind-class-soup.test.ts` quedan en verde.

## 4. Admin — página de perfil

- [x] 4.1 RED: crear `apps/admin/src/lib/use-auth-ready.test.ts` (primera emisión de `onAuthStateChanged`, `auth === null` como listo, cleanup del unsubscribe); verificar rojo.
- [x] 4.2 GREEN: implementar `apps/admin/src/lib/use-auth-ready.ts` y migrar `MediaManagerPage.tsx` al hook; verificar que el test de 4.1 y los tests existentes de `MediaManagerPage` quedan en verde.
- [x] 4.3 RED: crear `apps/admin/src/components/admin/ProfileForm.test.tsx` cubriendo: sin fetch ni render antes de la primera emisión, carga desde `GET /api/v1/auth/me` con `Authorization: Bearer`, `email`/`role` en solo lectura, validación de `full_name` vacío, `PATCH /api/v1/auth/me` con Bearer y confirmación de éxito, error de API conservando valores, y `401` con redirección a `/login`; verificar rojo.
- [x] 4.4 GREEN: crear `apps/admin/src/components/admin/ProfileForm.tsx` y `apps/admin/src/pages/admin/profile/index.astro` (AdminLayout + isla `client:load`); verificar que el test de 4.3 pasa en verde y que la ruta se sirve desde `apps/admin`.
- [x] 4.5 Actualizar la validación estructural de `apps/admin` que corresponda a la nueva ruta `/admin/profile` y verificar que `pnpm --filter @webastro/admin test` queda en verde (incluidos `admin-cleanup.test.ts` y los tests de validación de `AuthGuard`, que no debe modificarse).

## 5. Media — selección restringida a imágenes para el avatar

- [x] 5.1 RED: extender `apps/admin/src/components/admin/media/MediaLibrary.test.tsx` con los casos de selección restringida a imágenes: filtro de imágenes activo al abrir, medios no-imagen no seleccionables, `accept`/validación de subida restringidos a imágenes, `401` con redirección a `/login`, y caracterización del modo modal existente intacto; verificar rojo.
- [x] 5.2 GREEN: agregar la prop opcional `imageOnly` (default `false`) a `MediaLibrary`; verificar que los casos de 5.1 y todos los tests previos de `MediaLibrary` quedan en verde.
- [x] 5.3 RED + GREEN: extender `ProfileForm.test.tsx` con la selección de avatar (abrir biblioteca restringida, elegir imagen, vista previa desde `media.url`, `avatar_url` en el body del `PATCH`, placeholder cuando `avatar_url` es `null`) y conectar `MediaLibrary imageOnly` en `ProfileForm.tsx`; verificar que la suite del admin queda en verde.

## 6. Verificación de integración

- [x] 6.1 Ejecutar `pnpm -r test` y verificar que todas las suites quedan en verde.
- [x] 6.2 Ejecutar `pnpm -r build` y verificar que el build de api, admin y web termina sin errores.
- [x] 6.3 Ejecutar `pnpm -r --if-present lint` y verificar que no hay errores de lint.
- [x] 6.4 Ejecutar `pnpm exec openspec validate --all --strict` y verificar 0 fallos.
- [x] 6.5 Verificar manualmente los criterios de aceptación en el panel: "Cerrar sesión" redirige a `/login` y la sesión no persiste; `/admin/profile` carga con gate de sesión y muestra email, full_name, role y avatar; editar `full_name` y `avatar_url` persiste tras cerrar sesión y volver a entrar.

  Evidencia runtime confirmada por el usuario (2026-12-15):
  - El sidebar muestra los ítems "Perfil" y "Cerrar sesión".
  - "Cerrar sesión" redirige a `/login`; un login nuevo con credenciales lleva a `/admin` (la sesión no persiste tras el logout).
  - `/admin/profile` carga con el gate de sesión; `email` y `role` se muestran en solo lectura junto a `full_name` y el avatar.
  - Editar `full_name` y subir un avatar vía `MediaLibrary` en modo `imageOnly` guarda correctamente.
  - Tras cerrar sesión y volver a entrar, `full_name` y el avatar persisten.

## Workflow follow-up

- No crear commits: el working tree debe quedar listo para revisión.
- Archivar el change con `pnpm exec openspec archive add-logout-and-profile --yes` cuando la revisión esté aprobada.
