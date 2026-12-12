# Tasks

## 1. Estado rojo: demostrar los drifts con verificación ejecutable

- [x] 1.1 Confirmar el YAML inválido: parsear `docs/api-spec.yml` con un loader YAML estricto (duplicate-key rejection) y capturar el error `duplicate key: components`. Verificación: el comando reporta el error antes de cualquier edición.
- [x] 1.2 Confirmar las 3 discrepancias de contrato con el cruce doc↔controladores: `GET /api/v1/leads` documentado sin handler (`apps/api/src/leads/leads.controller.ts` solo expone `POST contact`); `DELETE /api/v1/users/{id}` y `GET /api/v1/categories/{id}` implementados (`users.controller.ts` L244, `categories.controller.ts` L35) sin documentar. Verificación: el cruce reporta exactamente 1 fantasma y 2 omisiones.
- [x] 1.3 Confirmar las mentiras de specs/docs con grep dirigido: `Prisma|DATABASE_URL` en `openspec/specs/api-env-setup/spec.md`; `cookie httpOnly` en `openspec/specs/client-portal-auth/spec.md`; `JWT_SECRET` en `openspec/specs/security-hardening/spec.md`; `lead_form_cooldown` en `openspec/specs/lead-capture/spec.md`; `__name__\` ASC` en `openspec/specs/firestore-indexes/spec.md`; `Hostinger` en `openspec/specs/landing-public/spec.md`; `leads/subscribe` en `openspec/specs/swagger-ui/spec.md`; existencia de `docs/deploy-standards.md`. Verificación: cada grep retorna ≥1 match (estado rojo documentado).

## 2. Reparar `docs/api-spec.yml`

- [x] 2.1 Fusionar la clave `components` duplicada: mover los schemas del segundo bloque (`User`, `Category`, `Article`, `Lead`) al primer bloque (junto a `bearerAuth`, `Error`, `Pagination`, `HealthResponse`, `TiptapJSON`) y eliminar la segunda clave de nivel superior. Verificación: `grep -c "^components:" docs/api-spec.yml` retorna `1` y el parseo estricto de la 1.1 pasa sin errores.
- [x] 2.2 Eliminar la path `GET /api/v1/leads` del documento (endpoint fantasma: no existe handler). Verificación: el listado de paths/methods del YAML ya no contiene `/api/v1/leads get` y el cruce de la 1.2 no reporta fantasma.
- [x] 2.3 Agregar `DELETE /api/v1/users/{id}` copiando el contrato real del controlador: `security: [bearerAuth]`, roles `admin`, respuesta `200` con `{ meta: { message: "Usuario eliminado exitosamente" } }` y `404` con `{ error: "Not Found", message: "Usuario no encontrado" }`. Verificación: parseo estricto OK y el cruce doc↔controladores no reporta la omisión.
- [x] 2.4 Agregar `GET /api/v1/categories/{id}` copiando el contrato real del controlador: endpoint público (sin `security`), respuesta `200` con `{ data: Category }` y `404` con `{ error: "Not Found", message: "Categoría no encontrada" }`. Verificación: ídem 2.3.
- [x] 2.5 Verificación integrada del contrato: parseo YAML estricto completo + cruce bidireccional paths/methods doc↔controladores (incluye `GET /health` sin prefijo por el `exclude` de `main.ts`). Verificación: 0 errores de parseo y 0 discrepancias en ambas direcciones.

## 3. Eliminar `docs/deploy-standards.md`

- [x] 3.1 Eliminar el archivo `docs/deploy-standards.md` (tóxico: `alwaysApply: true`, Cloud Run, FTP a Hostinger, `release-please`; `docs/deployment.md` es la fuente de verdad). Verificación: `ls docs/deploy-standards.md` falla y `grep -rn "deploy-standards" .` (excluyendo `openspec/changes/archive/` y `.git/`) retorna 0 referencias vivas.

## 4. Estado verde: aceptación del change

- [x] 4.1 Validar OpenSpec: `pnpm exec openspec validate --all --strict` retorna 0 fallos (los deltas del change y las 23 specs existentes en verde).
- [x] 4.2 Confirmar cero impacto en código: `git status --porcelain` solo muestra cambios bajo `docs/` y `openspec/` (nada en `apps/*`), y `pnpm -r build` + `pnpm -r lint` terminan en verde sin cambios de comportamiento.
- [x] 4.3 Grep sweep de afirmaciones falsas con revisión de cada match (interpretación D8 del design): buscar `Prisma`, `JWT_SECRET`, `httpOnly` y `lead_form_cooldown` en `docs/` y `openspec/specs/`; cada match restante debe ser una negación exacta (p. ej. `docs/deployment.md` "no existe Prisma") o un requisito normativo de exclusión — cero afirmaciones de USO. Verificación: lista de matches revisada y clasificada, sin afirmaciones falsas.

## Workflow follow-up

- Archivar el change: `pnpm exec openspec archive align-specs-and-api-contract --yes` — el CLI sincroniza los 9 deltas a `openspec/specs/` (api-env-setup, client-portal-auth, security-hardening, lead-capture, firestore-indexes, category-management, landing-public, swagger-ui, sdd-project-context).
- Post-archive: re-ejecutar el grep sweep de la 4.3 sobre las specs principales sincronizadas y `pnpm exec openspec validate --all --strict` → 0 fallos.
- Change futuro (fuera de alcance aquí): resolver el bug del payload `meta` de `Contact.astro` vs `CreateLeadDto` (quitar `meta` del cliente o agregarlo al DTO) y la limpieza de comentarios obsoletos de cookie en `CategoriesTable.tsx`/`CategoryForm.tsx`.
