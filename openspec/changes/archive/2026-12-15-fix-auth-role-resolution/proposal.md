# Proposal

## Why

`GET /api/v1/media` responde `403 "Acceso denegado"` en runtime con sesión real de admin, pese a tests verdes. Causa raíz confirmada con evidencia (file:line):

1. `AuthGuard` (main, `auth.guard.ts:47`) resuelve el rol solo desde el custom claim `decoded.role`; **ningún código llama `setCustomUserClaims`** → rol efectivo siempre `'user'` → `RolesGuard` lo rechaza (`'user' ∉ @SetRoles('admin','editor')`).
2. El fallback a Firestore de la rama parqueada (`fix-media-route-and-add-media-page`, D9) consulta `users/{uid}`, pero el perfil se escribe con **doc ID auto-generado**: `scripts/create-admin-user.ts:60` y `auth.service.ts:69` usan `usersRef.add()` (vínculo real por campo `email`) → `snapshot.exists === false` → el 403 persistiría incluso con el fallback desplegado.

Bugs colaterales del mismo keying: `GET /auth/me` hace 404 garantizado (`users.repository.ts:53-58` busca `doc(uid)`); `PATCH /users/:id` es inoperante; `docs/data-model.md` documenta `data.user.id` como Firebase UID cuando es un auto-ID.

Se resuelve ahora porque media (y próximamente logout/perfil) dependen de un rol y una identidad servibles.

## What Changes

- **Keying unificado del perfil**: `users/{uid}` (doc ID = Firebase Auth uid), escritura idempotente vía `.set()` en `scripts/create-admin-user.ts` y `auth.service.ts` (provisión en login). El campo `email` permanece en el doc para queries existentes (`existsByEmail`).
- **Provisión en login con auto-migración**: `findOrCreateUser` busca primero `users/{uid}`; si no existe pero hay doc legacy por email, lo migra (copia a uid y elimina el legacy); si no hay nada, crea con keying uid.
- **Seed idempotente corregido** que re-ejecutado garantiza `users/{uid}` para el admin (migración one-shot: la re-ejecución del seed es la migración; single-admin).
- **Fallback de rol en `AuthGuard`** (aterrizado desde la rama parqueada) con hardening: claim `''`/no-string tratado como ausente; errores del fallback **logueados** (hoy silencio total, lo que ocultó la Causa B).
- **`GET /auth/me` funcional sin cambios de código** (uid = doc ID); corrección de `docs/data-model.md` (id = uid real).
- **Tests de integración** que repliquen el bootstrap real (prefijo global) y el keying real de Firestore: los mocks actuales inyectan `role: 'admin'` artificial y no habrían detectado nada.
- **Ruta real de media alineada a la spec existente**: `MediaController` pasa de `@Controller('api/v1/media')` a `@Controller('media')` (el prefijo global compone `/api/v1/media`; hoy main sirve `/api/v1/api/v1/media` → 404). La spec `firebase-storage` ya exige la ruta correcta — este fix alinea implementación, no cambia comportamiento spec'd. (Aprobado en apply; el change parqueado conserva su fix idéntico sin conflicto.)
- Fuera de alcance (hardening posterior): `setCustomUserClaims` (requiere backfill + `getIdToken(true)`), logout real, página de perfil.
- Coordina con el change parqueado `fix-media-route-and-add-media-page`: este change **supera** su tarea D9 (fallback simple); el D9 hardening se implementará aquí.

## Capabilities

### New Capabilities

- `user-profiles`: ciclo de vida del perfil de usuario en Firestore — provisionamiento con keying `users/{uid}`, idempotencia del seed, auto-migración de docs legacy (auto-ID → uid) en login, y recuperación del propio perfil vía `GET /api/v1/auth/me`.

### Modified Capabilities

- `security-hardening`: nueva requirement de resolución de rol en `AuthGuard` (orden claim → Firestore `users/{uid}.role` → `'user'` deny-by-default; claim vacío tratado como ausente; errores del fallback logueados y deny-by-default).

## Impact

- Código: `apps/api/src/auth/auth.service.ts`, `apps/api/scripts/create-admin-user.ts`, `apps/api/src/common/guards/auth.guard.ts`, `apps/api/src/media/media.controller.ts` (una línea de ruta), tests unit/E2E de auth y media.
- Datos: migración de documentos existentes de `users` (auto-ID → uid) vía re-seed del admin; Firestore Admin SDK bypasea security rules (no hay cambio de rules).
- Docs: `docs/data-model.md` (entidad User: id = uid, keying, campos).
- Specs: deltas de `user-profiles` (nueva) y `security-hardening` (modificada).
- Frontend: sin cambios (el panel ya consume `role` de la respuesta de login; el guard de la API pasa a servirlo correctamente).
- Despliegue: Coolify corre `node dist/main.js` desde imagen — cualquier fix requiere rebuild de imagen, no basta restart.
