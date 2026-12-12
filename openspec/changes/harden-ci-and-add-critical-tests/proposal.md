# Proposal

## Why

La auditoría del 2026-12-08 detectó que la cobertura del 80% prometida en los estándares no tiene instrumentación ni enforcement real: el workflow de CI ejecuta los tests sin medir cobertura, y 6 áreas críticas del sistema (control de acceso por roles, manejo de errores, formato de respuestas y flujos del panel admin) carecen de tests. Este change convierte el 80% en una regla inquebrantable del pipeline (red→green) y cierra los huecos de test más peligrosos.

## What Changes

- **Tests críticos (TDD)** para las 6 áreas identificadas:
  - API: `RolesGuard` (permisos admin/user, acceso denegado), `GlobalExceptionFilter` (mapeo de errores al formato estándar `{error, message, statusCode}`), `ResponseInterceptor` (envelope `{data, meta}`), `UsersController` (incluye `DELETE /users/{id}`).
  - Admin: `auth-headers.ts` (inyección de Bearer token y objeto vacío sin sesión), `ArticlesTable` (renderizado, estados de carga/error/vacío, eliminación con confirmación).
- **Tests de soporte de floor** (bajo costo, funciones puras o triviales): `HealthController` (API) y `lib/tiptap.ts` (admin) para sostener el 80% global de statements/lines.
- **Thresholds de cobertura enforced por el runner**:
  - API (Jest) y Admin/Web (Vitest): global mínimo 80% en statements y lines por app; floors honestos (≥65%) en branches y functions documentados como deuda técnica; 100% en las 4 métricas para cada módulo crítico del change.
  - Exclusión de archivos de wiring (bootstrap, módulos DI, barrels) de la medición de cobertura.
- **Hardening del CI** (`.github/workflows/ci.yml`): la fase de tests pasa a ejecutar la variante con cobertura (`test:coverage`) que falla explícitamente si la cobertura cae bajo los thresholds; lint y build ya fallan el pipeline y se mantiene su orden (validate → build → lint → test con cobertura).
- Normalización del script `test:coverage` en las tres apps (la API usa hoy `test:cov`) para que el runner recursivo del CI las ejecute con un solo comando.

No cambia lógica de aplicación ni contratos HTTP: solo se agregan archivos de test y configuración de tooling.

## Capabilities

### New Capabilities

- `ci-pipeline`: Comportamiento del pipeline de integración continua: qué debe ejecutar en cada push/PR, en qué orden, y las condiciones que deben fallar el pipeline (lint, build, cobertura bajo threshold, validación de specs).
- `testing-standards`: Pisos de cobertura exigibles por el runner de tests y la obligación de que los módulos críticos (guard de roles, filtro de excepciones, interceptor de respuestas, controller de usuarios, headers de auth y tabla de artículos) tengan tests que cubran sus comportamientos especificados.

### Modified Capabilities

(ninguna — no existen hoy `ci-pipeline` ni `testing-standards` en `openspec/specs/`)

## Impact

- **Código de aplicación**: sin cambios de lógica. Solo nuevos archivos `*.spec.ts` / `*.test.ts(x)` y ajustes de configuración (`jest` en `apps/api/package.json`, `coverage.thresholds` en `apps/{admin,web}/vitest.config.ts`). No se requieren tweaks de DI (ver design.md).
- **CI**: `.github/workflows/ci.yml` — la fase "Test" se reemplaza por una fase con cobertura enforceable; nuevo script raíz `test:coverage`.
- **Dependencias**: ninguna nueva (`@vitest/coverage-v8` ya instalado en admin y web; Jest ya soporta `--coverage` en la API).
- **Docs**: sin cambios en `docs/api-spec.yml` ni `docs/data-model.md` (no hay cambios de contratos ni de modelo). Los thresholds viven en las specs `ci-pipeline` y `testing-standards` como fuente de verdad.
- **Working tree**: se deja listo sin commits (restricción del ticket).
