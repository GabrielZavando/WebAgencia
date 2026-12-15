# Design

## Context

Ver `proposal.md` — Why. Estado observado (leído del código, evidencia file:line):

- **AuthGuard (main)** `apps/api/src/common/guards/auth.guard.ts:47`: `role: (decoded.role as string) ?? 'user'`. Grep `setCustomUserClaims` en todo el repo → 0 resultados.
- **Fallback parqueado** (rama `fix-media-route-and-add-media-page`, commit 4337307, `auth.guard.ts`): `claimRole ?? resolveRoleFromFirestore(uid) ?? 'user'`, lee `.collection('users').doc(uid)`; catch interno silencioso (`return undefined`).
- **Keying real del perfil**: `scripts/create-admin-user.ts:60` usa `usersRef.add({... role: 'admin' ...})` → doc ID auto-generado (el uid solo va al log `:100`); `auth.service.ts:69` (`findOrCreateUser`) usa `usersRef.add(newUserData)`. El vínculo real es el campo `email` (queries en `create-admin-user.ts:57` y `auth.service.ts:42-45`).
- **Consumidores del keying erróneo**: `users.repository.ts:53-68` (`findById` → `doc(id)`) consumido por `GET /auth/me` (`auth.controller.ts:128` pasa `user.userId` = uid) y por `users.service` (findById/update/delete por id).
- **RolesGuard** `roles.guard.ts:43-48`: 403 "Acceso denegado" si `user.role ∉ requiredRoles`. Media: `@SetRoles('admin', 'editor')` (`media.controller.ts:62`).
- **Runtime**: Coolify/docker (`apps/api/Dockerfile:82`) corre `node dist/main.js` compilado en build de imagen; `start:dev` también compila a dist. Un restart sin rebuild no carga cambios.
- **Tests actuales**: los mocks de `verifyIdToken` inyectan `role: 'admin'` artificial y los E2E montan módulos sin `setGlobalPrefix` (documentado en el design del change parqueado, D2) — por eso nada detectó el 403 ni el keying.
- **Docs**: `docs/data-model.md` (~línea 295) documenta `data.user.id` como "Firebase UID" (es auto-ID hoy). `firestore.rules` no restringen `users` vía Admin SDK (bypass by design).

## Goals / Non-Goals

**Goals:**

- Keying canónico `users/{uid}` en toda escritura de perfil (seed + provisión en login), idempotente.
- Fallback de rol en `AuthGuard` aterrizado con hardening (claim vacío como ausente; errores logueados).
- Auto-migración de perfiles legacy en login; re-ejecución del seed corregido como migración del admin.
- `GET /auth/me` operativo sin cambios en su controller.
- Test de integración que ejerza keying real + bootstrap de producción (prefijo global).
- Corregir `docs/data-model.md`.

**Non-Goals:**

- `setCustomUserClaims` (hardening futuro: requiere backfill + re-login `getIdToken(true)`).
- Logout real (`signOut` client-side, `revokeRefreshTokens` server-side) y página de perfil: changes separados.
- Cambiar `users.controller`/`users.repository` para creación de usuarios por endpoint admin (flujo aparte, sin uid asociado hoy).
- Cambiar `firestore.rules`.
- Modificar el change parqueado: este change le es posterior; al aterrizar aquí, su tarea D9 se considera superada (nota para `/opsx-archive` de ese change).

## Decisions

### D1 — Keying canónico: `usersRef.doc(uid).set()` en seed y provisión

Toda escritura de perfil usa el uid como doc ID. `.set()` sin merge, escribiendo el documento completo (email, full_name, role, avatar_url, is_active, created_at, updated_at): idempotente por construcción, sin upsert parcial que deje campos stale.

- Seed (`create-admin-user.ts`): elimina la rama `add()`; si `users/{uid}` existe (o doc legacy por email), actualiza `role: 'admin'`, `is_active: true`, `updated_at`; si no, crea con keying uid. El script imprime el doc real (`users/{uid}`) para verificación.
- Provisión (`auth.service.ts`): ver D2 (uid-first + migración).

**Alternativa descartada:** mantener auto-ID y resolver rol por query de email en el guard — una query extra por request, no arregla `/auth/me` (que recibe uid), perpetúa dos identificadores para la misma entidad.

**Alternativa descartada:** usar el doc ID auto-ID como `user.id` en todas partes y no migrar — contradice lo ya documentado en D9 del change parqueado y en `data-model.md` (id = uid), y sigue rompiendo `/auth/me`.

### D2 — Provisión en login: uid-first + auto-migración legacy

`findOrCreateUser` pasa a:

```
1. get users/{uid}          → existe? retornar (touch updated_at)
2. query email == E         → legacy auto-ID existe? copiar a users/{uid} (conservando role/timestamps), delete legacy, retornar
3. crear users/{uid}        → role 'editor'
```

**Alternativa descartada:** script one-shot genérico de migración para todos los usuarios — single-admin + el resto son editores reprovisionables en login; un script adicional duplica lo que la re-ejecución del seed y el paso 2 de login ya cubren. Se documenta el comando (`pnpm --filter @webastro/api create:admin --email=... --password=...`) como paso de despliegue.

**Alternativa descartada:** migración lazy-only (sin paso 2) — dejaría editores legacy con rol `'user'` (403) hasta re-crearlos; el paso 2 es ~10 líneas y elimina la deuda en el primer login.

### D3 — Fallback en `AuthGuard` con hardening

Se aterriza el fallback de la rama parqueada con dos correcciones:

```ts
const claimRole = typeof decoded.role === 'string' && decoded.role.length > 0
  ? decoded.role
  : undefined;                       // '' y no-string = ausente (hardening)
const role = claimRole
  ?? (await this.resolveRoleFromFirestore(decoded.uid))
  ?? 'user';
```

- `resolveRoleFromFirestore`: catch **loguea** (`Logger`, nivel `warn`, contexto: uid y mensaje de error) y retorna `undefined` → deny-by-default. Doc inexistente retorna `undefined` sin log (caso legítimo pre-provisión).
- El claim presente corta la lectura de Firestore (1 lectura solo cuando no hay claim — hoy, siempre).
- El guard conoce `FirebaseService` (ya inyectado); `getFirestore()` se inicializa en `onModuleInit`, antes de cualquier request.

**Alternativa descartada (Opción A del change parqueado):** setear claims en escrituras — propagación requiere re-login y backfill; queda como hardening posterior (proposal, fuera de alcance).

**Alternativa descartada:** fallback en `RolesGuard` — rompe separación de responsabilidades (roles no debe conocer Firestore).

### D4 — Estrategia de tests: integración con Firestore emulador + bootstrap real

La brecha que dejó pasar el bug es doble: (a) mocks de `verifyIdToken` inyectan `role: 'admin'` sin pasar por el guard real con token sin claims; (b) los E2E no aplican `setGlobalPrefix`. Se añade:

1. **Unit del guard** (extendiendo el spec de la rama parqueada): casos claim presente/ausente/vacío, doc presente/ausente, error de Firestore (assert de log warn + rol `'user'`), keying `doc(uid)` verificado sobre el mock de Firestore.
2. **Unit de `auth.service`**: uid-first, migración legacy, creación con keying uid.
3. **Integración (E2E) contra emulador de Firestore**: `firebase-tools` (ya en devDeps) con `firebase emulators:exec` o `FIRESTORE_EMULATOR_HOST`; el E2E aplica el bootstrap real (`setGlobalPrefix('api/v1', ...)`, igual que `main.ts:43`) y ejercita: seed → login → `GET /api/v1/media` con token de emulador → 200; y `/auth/me` → 200 con `data.id === uid`. El emulador emite tokens de prueba que el Admin SDK (apuntado al emulador vía `projectId`) verifica sin claims — exactamente el escenario que los mocks enmascaraban.

**Alternativa descartada:** solo mocks más fieles — no habría detectado el keying (doc ID) ni la composición de rutas; es el gap estructural que este change cierra.

**Nota de costo:** el E2E de emulador se limita a este módulo de auth; generalizar el bootstrap a todos los E2E queda como follow-up (ya documentado en el change parqueado, D2).

### D5 — `data-model.md`: entidad User con id = uid

Se corrige la sección AuthSession/`data.user.id` y se documenta el keying `users/{uid}` con los campos reales (`email`, `full_name`, `role: 'admin'|'editor'`, `avatar_url`, `is_active`, `created_at`, `updated_at`) y la regla de vínculo (uid = doc ID; `email` indexado para queries). Conforme a documentation-standards (docs junto con el código, antes del commit).

### D6 — Fix de ruta de MediaController: `@Controller('media')` (aprobado en apply)

La E2E de integración (D4) ejercita el bootstrap real y espera `GET /api/v1/media → 200`, pero main todavía declara `@Controller('api/v1/media')` → ruta compuesta `/api/v1/api/v1/media` (404). La spec existente `firebase-storage` ("Endpoints de la librería de medios") ya exige la ruta `/api/v1/media`, así que el fix de una línea (`@Controller('media')`) **alinea la implementación a la spec vigente sin delta nuevo**. El change parqueado `fix-media-route-and-add-media-page` contiene el mismo fix (su D1); aterrizarlo aquí evita que la E2E de este change dependa de la merge del otro, y el fix idéntico no genera conflicto — al archivar el change parqueado, su delta de `cms-admin-panel`/`firebase-storage` no introduce cambios nuevos para esta ruta (la implementación ya estará alineada).

**Alternativa descartada:** apuntar la E2E a `/api/v1/api/v1/media` (la ruta real actual) — validaría roles pero consagraría la ruta rota en test y obligaría a retocar la E2E cuando el change parqueado se archive.

## Risks / Trade-offs

- [Docs legacy con doc-ID ≠ uid generan duplicado si el paso 2 de migración corre antes que la lectura uid] → el orden uid-first evita re-crear si ya migró; la escritura es `.set()` completo (idempotente), no merge parcial.
- [El claim `''`-como-ausente cambia el contrato del claim] → hoy ningún código setea claims; el contrato queda spec'd en `security-hardening` (escenario dedicado).
- [Lectura Firestore extra por request mientras no haya claims] → 1 lectura puntual sobre doc directo; el perfil admin es un doc único; optimización (caché TTL o claims) queda como hardening futuro (ya documentado en D9 del change parqueado).
- [El E2E de emulador agrega infra a CI] → `firebase-tools` ya es devDependency; el job se limita a este spec; si el emulador no está disponible en el entorno, el task lo marca con skip explícito y razonado en el run (no silencio).
- [Race de migración si dos logins concurrentes migran el mismo legacy] → `.set()` y `delete()` son idempotentes y el resultado final es único (`users/{uid}`); worst case una delete de doc ya eliminado se trata como no-op (check exists antes de delete).
- [Rebuild de imagen requerido en Coolify] → el deployment topología ya es trigger-based; nota en Migration Plan para no repetir el "restart no cargó el fix".

## Migration Plan

1. RED: tests unit del guard y de `auth.service` (keying/migración/hardening) + E2E de integración (fallan).
2. GREEN: keying uid en seed + `auth.service`, fallback hardening en guard.
3. Docs: `data-model.md`.
4. Despliegue: rebuild de imagen en Coolify (no basta restart) → ejecutar seed corregido (`pnpm --filter @webastro/api create:admin --email=<admin> --password=<nueva>`) → verificar `users/{uid}` en consola de Firestore.
5. Verificación post-despliegue: login real → `GET /api/v1/auth/me` 200 (`id === uid`) → `GET /api/v1/media` 200.
6. Rollback: revert del commit (sin migraciones de esquema); los docs ya migrados a `users/{uid}` son válidos para el código anterior salvo el rol vía claim (el código anterior nunca leyó Firestore → los editores migrados quedan `'user'` para él: rollback degradante, aceptable en staging).

## Open Questions

- *(ninguna)*
