# Design

## Context

Código real (verificado en esta fase de planning, no asumido):

- **Auth**: el admin usa Firebase Auth client SDK (`signInWithEmailAndPassword` → `user.getIdToken()`) y envía el ID token por petición en `Authorization: Bearer` (`apps/admin/src/lib/auth-headers.ts`). La API verifica con `firebase-admin` `verifyIdToken(idToken, true)` (revocación activada). No hay `JWT_SECRET`, ni emisión de JWT local, ni cookies de sesión; `POST /api/v1/auth/logout` limpia cookies legacy de forma defensiva (`Set-Cookie` con `Max-Age=0`), no como mecanismo de sesión.
- **Persistencia**: Firestore (users, roles, articles, categories) + Supabase vía `@supabase/supabase-js` (leads). Cero Prisma, cero `DATABASE_URL` (`.env.example` real solo tiene `SUPABASE_*`, credenciales Firebase y webhook Coolify).
- **API surface** (controladores): `DELETE /api/v1/users/{id}` (Bearer + admin, 200 `{ meta }`, 404) y `GET /api/v1/categories/{id}` (público, 200 `{ data }`, 404) existen en código y faltan en `docs/api-spec.yml`; `GET /api/v1/leads` está documentado pero no tiene handler (fantasma).
- **`docs/api-spec.yml`**: clave `components` duplicada (líneas 14 y 957). Bloque 1: `bearerAuth` + `Error`, `Pagination`, `HealthResponse`, `TiptapJSON`. Bloque 2: `User`, `Category`, `Article`, `Lead`. Sin colisiones de nombres (fusión trivial).
- **Throttler**: 100 req/60s; Helmet y CORS `CORS_ORIGIN` (default `http://localhost:4321`) coinciden con la spec `security-hardening` vigente.
- **Referencias a `deploy-standards.md`**: solo historia en `openspec/changes/archive/`; cero referencias vivas.

## Goals / Non-Goals

**Goals:**
- `docs/api-spec.yml` estrictamente válido y espejo exacto de la API implementada.
- Specs que describan los mecanismos reales (Firebase ID Token + Bearer, Supabase, Coolify, índices DESC).
- Cada mentira eliminada queda reemplazada por su contraparte real (sin vacíos normativos).
- Cero cambios en `apps/*`.

**Non-Goals:**
- Implementar `GET /api/v1/leads` u otro endpoint nuevo (el doc se alinea al código, no al revés).
- Corregir el bug funcional descubierto del payload `meta` del formulario de contacto (requiere cambio de código).
- Limpiar comentarios obsoletos de `CategoriesTable.tsx`/`CategoryForm.tsx` (código).
- Renombrar el test de validación `hostinger-compat` de `apps/web` (el nombre del archivo es real y exacto; cambiarlo es código).

## Decisions

### D1 — Fusión de `components`, no reescritura del documento
Se fusionan los dos bloques en uno (securitySchemes + los 8 schemas) conservando el contenido textual de cada schema tal cual. Alternativa rechazada: regenerar el spec completo desde Swagger — reescritura innecesaria con más riesgo de introducir nuevos drifts.

### D2 — Endpoint fantasma `GET /api/v1/leads`: eliminar del documento
El documento debe espejar el código. Alternativa rechazada: implementar el endpoint para "cumplir" el doc — inventaría una feature no pedida, con decisiones de auth/roles no especificadas, y violaría el alcance docs-only.

### D3 — Endpoints omitidos: documentar según los controladores
`DELETE /api/v1/users/{id}` con `security: bearerAuth`, roles admin, respuestas 200/404; `GET /api/v1/categories/{id}` público con 200/404. Copiadas de los decorators reales (`@ApiResponse`, `@SetRoles`), no inventadas.

### D4 — Auth en specs: describir el mecanismo vigente, no el relato histórico
`client-portal-auth` pasa a describir: sesión gestionada por Firebase Auth client SDK + header `Authorization: Bearer` por petición; sin `localStorage`, sin cookies. La limpieza defensiva de cookies del logout se documenta como legacy cleanup, nunca como mecanismo de sesión.

### D5 — `security-hardening`: reemplazo con ADDED, no solo REMOVED
Eliminar `JWT_SECRET` sin reemplazo dejaría la seguridad de auth sin requisito positivo. Se REMUEVE el requisito mentiroso y se ADD "Firebase ID token verification is the only authentication mechanism". Los requisitos ya correctos (CORS, Helmet, throttler, revocación, auth opcional de articles) no se tocan.

### D6 — Patrón REMOVED→ADDED con Migration en `api-env-setup`
Cada requisito eliminado (`Prisma client dependency`, `PrismaModule lifecycle`) declara su reemplazo (`Supabase SDK dependency`, `SupabaseModule lifecycle`). Ninguna eliminación deja hueco normativo.

### D7 — `deploy-standards.md`: eliminar, no neutralizar
Cero referencias vivas (verificado); un stub de deprecación dejaría peso muerto y su frontmatter `alwaysApply: true` ya demostró ser tóxico para agentes. `docs/deployment.md` cubre el flujo completo. Alternativa (stub neutralizado) rechazada.

### D8 — Interpretación del criterio "cero menciones"
"Cero menciones a Prisma, JWT_SECRET local o cookies httpOnly" se interpreta como **cero afirmaciones de uso**. Negaciones exactas (p. ej. `docs/deployment.md` "no existe Prisma") y requisitos normativos de exclusión (p. ej. el nuevo "SHALL NOT declarar dependencias de Prisma") son afirmaciones verdaderas y permanecen. La verificación es grep + revisión de cada match, no un grep a ciegas.

### D9 — Validez/exactitud de `api-spec.yml` anclada en `swagger-ui`
La capability `swagger-ui` ya es dueña del dominio "documentación de la API" (su requisito existente vincula los decorators con el archivo). Se MODIFICA ese requisito (escenario leads sin fantasma) y se ADD el requisito de validez YAML y exactitud. Alternativa rechazada: capability nueva `api-contract-docs` — duplicaría el dominio.

### D10 — "TDD" para artefactos documentales: verificación ejecutable, sin código nuevo
El estado rojo se demuestra con comandos que fallan hoy (parseo YAML estricto falla; cruce doc↔controladores reporta fantasma + 2 omisiones; grep de mentiras retorna matches). Estado verde: los mismos comandos pasan tras editar docs. Prohibido crear tests nuevos en `apps/*` (sería código); los comandos quedan documentados en `tasks.md` para re-ejecución.

## Risks / Trade-offs

- [El validador exige conservar escenarios en MODIFIED] → Los 3 escenarios legacy duplicados de `firestore-indexes` se conservan (no afirman el orden de `__name__`, así que no perpetúan la mentira). Trade-off aceptado.
- [Recurrencia de drift en `api-spec.yml`] → El nuevo requisito de `swagger-ui` lo hace verificable; `tasks.md` deja los comandos de cruce para re-ejecutarlos en cada change que toque la API.
- [Bug `meta` del formulario sin fix] → El nuevo requisito "DTO whitelist contract" documenta el contrato real del backend; la discrepancia client↔DTO queda registrada en `proposal.md` para un change futuro.
- [Eliminación de un doc es irreversible fuera de git] → Recuperable desde historial; las menciones en `openspec/changes/archive/` son historia y no se editan.

## Migration Plan

1. Editar `docs/api-spec.yml` (fusión + fantasma + omisiones) → verificación YAML estricta.
2. Eliminar `docs/deploy-standards.md`.
3. `pnpm exec openspec validate --all --strict` → 0 fallos.
4. `pnpm -r build` y `pnpm -r lint` → verdes (sin cambios de código, deben permanecer como hoy).
5. Archivar con `pnpm exec openspec archive align-specs-and-api-contract --yes` → el CLI sincroniza los 9 deltas a `openspec/specs/`.
6. Post-archive: grep sweep de afirmaciones falsas (D8) sobre specs sincronizadas.
7. Rollback: `git revert` de los commits de docs (sin datos ni código migrado).

## Open Questions

- **Bug `meta` del formulario** (fuera de alcance): ¿el fix futuro será quitar `meta` del payload del cliente o agregar `meta` al DTO? No afecta este change (el contrato whitelist ya documentado es el real hoy); se resuelve en su propio OpenSpec change.
