# Tasks

## 1. Fallback de rol en AuthGuard (hardening) — RED primero

- [x] 1.1 RED: extender `apps/api/src/common/guards/auth.guard.spec.ts` con casos que fallan contra el guard actual de main: claim ausente → rol resuelto por Firestore `users/{uid}`; claim `''`/no-string → tratado como ausente (fallback); claim presente `'admin'` → no lee Firestore; doc ausente → `'user'`; error de Firestore → log warn con uid + rol `'user'`; keying verificado (se llama `doc(uid)`, no query por email). Verificar: `pnpm --filter @webastro/api test -- auth.guard` en RED.
- [x] 1.2 GREEN: implementar en `apps/api/src/common/guards/auth.guard.ts` el orden claim → `resolveRoleFromFirestore(uid)` → `'user'`, con claim vacío/no-string como ausente y catch del fallback logueando warn con uid (Logger). Verificar: los tests de 1.1 pasan (GREEN) y la suite unit existente sigue verde.

## 2. Keying `users/{uid}` en auth.service (provisión + migración) — RED primero

- [x] 2.1 RED: extender `apps/api/src/auth/auth.service.spec.ts`: login sin `users/{uid}` ni legacy → crea `users/{uid}` con `role: 'editor'` (assert `doc(uid)` con el uid del token, no `add()`); login con legacy auto-ID por email → copia contenido a `users/{uid}` conservando `role`/timestamps, elimina el legacy, retorna `id === uid`; login con `users/{uid}` existente → no re-crea ni toca `role`, solo touch `updated_at`. Verificar: `pnpm --filter @webastro/api test -- auth.service` en RED.
- [x] 2.2 GREEN: reescribir `findOrCreateUser` en `apps/api/src/auth/auth.service.ts` con el flujo uid-first + migración legacy + creación (`.set()` completo idempotente). Verificar: tests de 2.1 en GREEN y suite unit verde.

## 3. Seed de admin con keying uid — RED primero

- [x] 3.1 RED: extender `apps/api/scripts/create-admin-user.spec.ts`: seed sin perfil → escribe `users/{uid}` con `role: 'admin'` (assert doc ID = uid del UserRecord); seed re-ejecutado → no duplica, actualiza `role: 'admin'` + `is_active: true`; seed con legacy auto-ID por email → normaliza a `users/{uid}` y elimina el legacy (consistente con la migración de auth.service). Verificar: `pnpm --filter @webastro/api test -- create-admin-user` en RED. (Nota: el spec de scripts estaba fuera de los roots de Jest y no se ejecutaba; se agregó `<rootDir>/../scripts` a `roots` en el config de Jest para que corra con `pnpm test`.)
- [x] 3.2 GREEN: reescribir `ensureAdminProfile` en `apps/api/scripts/create-admin-user.ts` con keying uid idempotente; el log final imprime `users/{uid}` real. Verificar: tests de 3.1 en GREEN.

## 4. Integración E2E contra emulador de Firestore con bootstrap real

- [x] 4.1 Configurar ejecución del emulador: script npm en `apps/api/package.json` (p. ej. `test:e2e:emulator`) que levante `firebase emulators:exec` (o `FIRESTORE_EMULATOR_HOST` wiring) con projectId de prueba; el entorno debe apuntar el Admin SDK al emulador. Verificar: el emulador arranca y un test humo se conecta y lee una colección vacía. (Nota: firestore emulator requiere JDK 21; se instaló JDK portable en `~/tools/jdk-21*` y el script lo promueve vía `scripts/emulator-env.sh` cuando existe, fallback al java del sistema. Humo: emuladores auth+firestore arrancan y exponen `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` y `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`.)
- [x] 4.2 RED: nuevo E2E `apps/api/test/auth-role.e2e-spec.ts` con bootstrap idéntico a producción (`setGlobalPrefix('api/v1', { exclude: [{ path: 'health' }] })`, igual que `main.ts:43`) que ejecute: seed de admin (doc ID = uid) → login con token de emulador (sin claims) → `GET /api/v1/auth/me` espera 200 con `data.id === uid` → `GET /api/v1/media` espera 200 (no 403/404). Verificar: corre en RED (403 y/o 404 hoy). (RED observado: 4/6 verdes — seed uid, token sin claims, login con rol seedeado, /auth/me — y 2 fallos de media por 404 de ruta duplicada, exactamente el bug de main.)
- [x] 4.3 GREEN (ruta, aprobado en apply): cambiar `@Controller('api/v1/media')` por `@Controller('media')` en `apps/api/src/media/media.controller.ts` — alinea la implementación a la spec existente `firebase-storage` (ruta `/api/v1/media`). Verificar: el smoke `GET /api/v1/media` del E2E deja de responder 404; suite unit y E2E de media siguen verdes. (Nota: `test/media.e2e-spec.ts` montaba MediaModule sin prefijo global y pegaba a la ruta literal — mismo gap del change parqueado D2; se le aplicó `setGlobalPrefix('api/v1')` para paridad de producción.)
- [x] 4.4 GREEN: con 1.x–3.x y 4.3 implementados, el E2E de 4.2 pasa completo. Verificar: `pnpm --filter @webastro/api test:e2e:emulator` verde; documentar en el spec cómo correrlo (comando exacto). (E2E 6/6 en verde contra emuladores auth+firestore reales: seed uid, token sin claims, login → role 'admin', /auth/me 200 con id=uid, media 200, 401 sin token. La E2E corre aislada del run E2E bare vía `test/jest-e2e-emulator.json` — el bare la excluye por `testPathIgnorePatterns`.)

## 5. Documentación

- [x] 5.1 Actualizar `docs/data-model.md`: entidad User con id = uid (corregir `data.user.id` "Firebase UID"), keying `users/{uid}`, campos reales y regla de vínculo (uid = doc ID; `email` para queries). Verificar: la sección AuthSession refleja `data.user.id` = uid y el keying documentado coincide con el código.
- [x] 5.2 Confirmar que `docs/api-spec.yml` no requiere deltas (contratos de `/auth/login`, `/auth/me`, `/media` ya documentados; semántica de `id` no cambia el schema). Verificar: `npx @redocly/cli lint docs/api-spec.yml` (o validación equivalente) sin nuevos errores, y que ninguna ruta cambió. (Validación equivalente: parseo YAML + asserts — rutas de auth/media presentes, `User.id` = "Firebase UID" ya consistente; `Media.id`/`Lead.id` uuid corresponden a auto-IDs de otras entidades, sin cambio.)

## 6. Verificación final de integración

- [x] 6.1 Suite completa: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint` (api: `pnpm --filter @webastro/api lint`) en verde. Verificar: 0 fallos en los tres comandos. (unit: api 296 ✓ / web 157 ✓ / admin 175 ✓; build: api+admin+web ✓ — el "Error fetching published articles" del sitemap de web es fallback conocido sin API en build SSG; lint api: 0 errores, 8 warnings pre-existentes en specs de webhooks; web/admin no tienen script lint — pre-existente.)
- [x] 6.2 Validación OpenSpec: `npx openspec validate fix-auth-role-resolution --strict` → 0 fallos (y `--all --strict` sin regresiones de otros changes). Verificar: salida sin errores. (27/27 passed.)
- [x] 6.3 Dejar el working tree listo sin commits (restricción del change): `git status` muestra solo archivos del change y del código tocado, nada commiteado. Verificar: `git status` limpio de commits pendientes propios. (11 modificados + 4 nuevos del change, HEAD intacto en 7712082.)

## Workflow follow-up

- Al aterrizar este change, la tarea D9 (fallback simple) del change parqueado `fix-media-route-and-add-media-page` queda superada por 1.x; actualizar ese change antes de su `/opsx-archive` si sigue activo.
- Después de merge y rebuild de imagen en Coolify: ejecutar seed corregido (`pnpm --filter @webastro/api create:admin --email=... --password=...`), verificar `users/{uid}` en Firestore y login real → `/auth/me` 200 → `/api/v1/media` 200.
- Hardening futuro (fuera de este change): `setCustomUserClaims` en escrituras de rol + backfill; logout real (`signOut` + `revokeRefreshTokens`); página de perfil.
