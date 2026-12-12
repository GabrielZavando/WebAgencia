# Proposal

## Why

La auditoría del 2026-12-08 confirmó que varias specs OpenSpec y `docs/api-spec.yml` **describen una implementación que no existe**: afirman Prisma + `DATABASE_URL`, sesión vía cookie `httpOnly`, `JWT_SECRET` obligatorio, endpoints fantasma y un YAML de contrato inválido (clave `components` duplicada). En un proyecto SDD donde la documentación es la fuente de verdad y los agentes IA la cargan en cada sesión, estas mentidas se propagan al planning y al código. Hoy el código es correcto; los artefactos que lo describen no.

## What Changes

- **Corregir `docs/api-spec.yml`**: fusionar la clave `components` duplicada (líneas 14 y 957) en un solo bloque, eliminar el endpoint fantasma `GET /api/v1/leads` (no existe handler en `LeadsController`), y agregar los endpoints reales omitidos: `DELETE /api/v1/users/{id}` (solo admin) y `GET /api/v1/categories/{id}` (público). Resultado: YAML estrictamente válido y espejo exacto de los endpoints implementados.
- **Eliminar mentiras de auth/env en specs**: `api-env-setup` (Prisma/`PrismaModule`/`DATABASE_URL` → realidad: `SupabaseModule` + credenciales `SUPABASE_*` + Firebase Admin), `client-portal-auth` (cookie `httpOnly` → realidad: Firebase ID Token vía header `Authorization: Bearer` por petición), `security-hardening` (`JWT_SECRET` → realidad: verificación de Firebase ID tokens con `verifyIdToken(..., true)`, sin JWT local).
- **Corregir drifts menores**: `lead-capture` (clave de cooldown `lead_form_cooldown` → real: `lastFormSubmit`; redacción sin comparativa con Prisma; contrato DTO whitelist), `firestore-indexes` (`__name__` ASC → real: `DESCENDING`; escenarios legacy duplicados), `category-management` (agregar `GET /api/v1/categories/:id` público, existente en código), `landing-public` (Hostinger → VPS con Coolify; path `docs/DESIGN.md` → `docs/design/DESIGN.md`).
- **Corregir drifts descubiertos en la verificación** (mismá clase que los listados por la auditoría): `swagger-ui` documenta endpoints fantasma `/leads/subscribe` y `/leads` que contradicen a `newsletter-double-optin` y al código; se ancla aquí el requisito de que `api-spec.yml` sea YAML válido y espejo exacto de la API.
- **Corregir menciones httpOnly descubiertas por el grep sweep de aceptación (tarea 4.3)**: `docs/design/design-components.md` ("Token en cookie httpOnly") y el bloque `AuthSession` de `docs/data-model.md` (afirma cookie httpOnly y un campo `token` que el login real no retorna). Misma clase de mentira que `client-portal-auth`; docs-only, cubierto por el criterio "cero cookies httpOnly en specs/docs".
- **Eliminar `docs/deploy-standards.md`**: tóxico (`alwaysApply: true`, Cloud Run, Hostinger FTP, `release-please` — todo falso). `docs/deployment.md` ya es la única fuente de verdad de despliegue y no hay referencias vivas al archivo eliminado.
- **Cero cambios en código de aplicación**: solo docs, specs y `api-spec.yml`. `pnpm -r build` y `pnpm -r lint` deben permanecer verdes.

### Hallazgos fuera de alcance (documentados, NO implementados aquí)

- El formulario de contacto (`Contact.astro`) envía un objeto `meta` que el `ValidationPipe` (`forbidNonWhitelisted: true`) del backend rechazaría con 400 — discrepancia funcional real que requiere cambio de código (cliente o DTO) y merece su propio change OpenSpec.
- Comentarios obsoletos en `apps/admin/src/components/admin/CategoriesTable.tsx` y `CategoryForm.tsx` mencionan "cookie httpOnly"; el código real envía Bearer. Limpieza de comentarios = cambio de código, fuera de alcance.

## Capabilities

### New Capabilities

(ninguna — todos los deltas modifican capabilities existentes)

### Modified Capabilities

- `api-env-setup`: eliminar requisitos de Prisma/`DATABASE_URL`; reflejar credenciales reales (Firebase Admin + `SUPABASE_*` + webhook Coolify) y el ciclo de vida de `SupabaseModule`.
- `client-portal-auth`: eliminar afirmaciones de sesión vía cookie `httpOnly`; reflejar gestión real del token (Firebase Auth client SDK → `getIdToken()` → header `Authorization: Bearer`).
- `security-hardening`: eliminar requisito `JWT_SECRET`; establecer verificación de Firebase ID tokens como único mecanismo de autenticación de la API.
- `lead-capture`: corregir clave de cooldown a `lastFormSubmit`; documentar contrato whitelist del DTO (campos desconocidos → 400); redacción sin Prisma.
- `firestore-indexes`: corregir orden `__name__` a `DESCENDING` (coincide con `firestore.indexes.json` real) y consolidar escenarios duplicados.
- `category-management`: agregar requisito del endpoint público `GET /api/v1/categories/:id` (existe en el controlador, ausente en spec y en `api-spec.yml`).
- `landing-public`: corregir escenario de deploy estático (VPS con Coolify, no Hostinger) y path del design system (`docs/design/DESIGN.md`).
- `swagger-ui`: eliminar mención de endpoints fantasma `/leads/subscribe` y `/leads`; anclar requisito de validez YAML y exactitud de `docs/api-spec.yml` respecto de la API implementada.
- `sdd-project-context`: agregar requisito de fuente única de documentación de despliegue (`docs/deployment.md`) y no existencia de `deploy-standards.md`.

## Impact

- **Artefactos**: `docs/api-spec.yml` (reparado), `docs/deploy-standards.md` (eliminado), `docs/design/design-components.md` y `docs/data-model.md` (mentiras httpOnly corregidas por el sweep de aceptación), 9 delta specs bajo `openspec/changes/align-specs-and-api-contract/specs/` (se sincronizan a `openspec/specs/` al archivar).
- **Código**: cero cambios en `apps/*`. `pnpm -r build` y `pnpm -r lint` sin cambios de comportamiento.
- **Validación**: `pnpm exec openspec validate --all --strict` → 0 fallos (hoy ya está en verde; debe seguir así con los deltas).
- **Riesgo**: bajo — cambios solo documentales. La eliminación de `deploy-standards.md` no rompe referencias vivas (verificado: solo menciones históricas en `openspec/changes/archive/`).
