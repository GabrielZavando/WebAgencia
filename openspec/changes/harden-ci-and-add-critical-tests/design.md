# Design

## Context

La auditoría 2026-12-08 midió (coverage-final.json de cada runner, 2026-12-12):

| App | Runner | Baseline stmts | Baseline branches | Archivos críticos sin instrumentar |
|---|---|---|---|---|
| api | Jest 30 | 67.46% (645/956) | 63.89% | `roles.guard.ts` 38.9%, `global-exception.filter.ts` 0%, `response.interceptor.ts` 0%, `users.controller.ts` 63%, `health.controller.ts` 0% |
| admin | Vitest 5 (v8) | 72.43% (389/537) | 65.51% | `ArticlesTable.tsx` y `auth-headers.ts` no aparecen en el reporte (nunca instrumentados); `lib/tiptap.ts` 25% |
| web | Vitest 5 (v8) | 99.39% | 90.72% | — |

CI actual (`.github/workflows/ci.yml`): install → validate OpenSpec → build → lint (`--if-present`) → `pnpm -r test` sin cobertura. La promesa de "cobertura mínima 80%" de los estándares no está enforceada en ningún punto.

Simulación con datos reales (excluyendo wiring + críticos al 100%): api queda en ~81.7% stmts (+15 stmts de `health.controller` → ~83.6%); admin queda en ~75.0% stmts solo con los críticos, y en ~83.6% añadiendo el test de funciones puras de `lib/tiptap.ts` (+51 stmts).

Decisión del usuario (2026-12-12): **Option A — 80% en statements y lines por app; branches/functions con floors honestos (≥65%) documentados como deuda; 100% en las 4 métricas para los 6 módulos críticos; tests de soporte baratos incluidos** (`health.controller` en api, `lib/tiptap.ts` en admin).

## Goals / Non-Goals

**Goals**

- Los 6 módulos críticos con specs que caracterizan su comportamiento actual al 100% de cobertura.
- Thresholds de cobertura enforceables localmente y en CI (fallan el runner, no una promesa en docs).
- CI que rompe el pipeline ante caída de cobertura, errores de lint o build.

**Non-Goals**

- No cambiar lógica de aplicación ni contratos HTTP (`docs/api-spec.yml` y `docs/data-model.md` sin cambios).
- No llevar branches/functions al 80% global: queda como deuda técnica documentada (floors ≥65%).
- No cubrir `users.repository` (18%), `categories.repository` (62%), `supabase.service` (43%), media DTOs (0%), `EditorTest.tsx` (demo del editor), `Toolbar.tsx`, `TailAdminLogin.tsx` (gaps parciales): fuera del alcance de este change.
- No añadir dependencias nuevas (`@vitest/coverage-v8` ya está instalado en admin/web).

## Decisions

### D1 — Protocolo TDD para tests de caracterización

Los 6 targets testean **comportamiento existente** (no hay código nuevo que implementar), por lo que el ciclo red→green se adapta así:

1. **RED**: escribir el spec y demostrar que puede fallar — sea porque el archivo no existe (import rompe), sea por **mutación temporal** del comportamiento bajo test (p. ej. invertir una condición del guard) que debe hacer fallar el spec; luego revertir la mutación.
2. **GREEN**: el spec pasa contra el comportamiento real y el reporte de cobertura del archivo marca 100% en las 4 métricas.
3. **Thresholds (config)**: RED = configurar temporalmente un threshold imposible (p. ej. 100% global) y observar el fallo del runner; GREEN = calibrar floors reales y observar verde.

Alternativa considerada: aceptar specs verdes sin prueba de fallo — rechazada: violaría el espíritu TDD del proyecto.

### D2 — No se requieren tweaks de DI

Verificado por inspección (restricción del ticket: documentar si hiciera falta):

- `RolesGuard`: usa `Reflector` de `@nestjs/core`. Se provee la instancia **real** de `Reflector` en el `TestingModule` y se decoran stub handlers con el `@SetRoles` real; solo se mockea el `ExecutionContext` (capa de transporte). Esto además valida la integración decorator↔guard vía `ROLES_KEY`.
- `GlobalExceptionFilter` y `ResponseInterceptor`: sin dependencias inyectables → instanciación directa y mocks de `ArgumentsHost` / `CallHandler`.
- `UsersController`: patrón existente de `categories.controller.spec.ts` — `TestingModule` con `UsersService` mockeado; se invocan los métodos del controller directamente (los guards no participan en unit tests de controller).
- `auth-headers.ts`: se mockea `@/lib/firebase` con un `auth.currentUser` controlable y `getIdToken` como `vi.fn()`.

### D3 — Thresholds por métrica y por archivo

| Runner | global | per-file (críticos del change) |
|---|---|---|
| Jest (api) | `statements: 80, lines: 80, functions: <calibrado ≥65>, branches: <calibrado ≥65>` | 100/100/100/100 en `roles.guard.ts`, `global-exception.filter.ts`, `response.interceptor.ts`, `users.controller.ts`, `health.controller.ts` |
| Vitest (admin) | ídem calibrado | 100 en `src/lib/auth-headers.ts`, `src/components/admin/ArticlesTable.tsx` |
| Vitest (web) | `80/80/80/80` (hoy 99.4/90.7/100/99.4 — margen holgado) | — |

- **Calibración de floors** (functions/branches en api y admin): tras el GREEN de todos los specs, se mide el reporte y se fija el floor en el múltiplo de 5 inmediatamente inferior al valor medido, nunca por debajo de 65. La calibración es parte de la tarea de thresholds (no un número inventado aquí). Valores finales medidos el 2026-12-12: api `{statements: 80, lines: 80, branches: 70, functions: 75}` (Jest excluye del pool global los archivos con threshold per-file, por lo que los floors de branches/functions se calibraron sobre el pool post-exclusión: 73.75% y 78.76% medidos); admin `{statements: 80, lines: 80, branches: 80, functions: 75}` (83.67 / 85 / 80.29 / 77.77 medidos).
- **Sintaxis verificada empíricamente**: las claves per-file de `coverageThreshold` en Jest se resuelven **relativas a la raíz del proyecto** (prefijo `src/`, no `rootDir`), y Vitest 5.1.1 usa forma **plana** (`thresholds.statements`, `thresholds['<glob>']`) — un sub-objeto `thresholds.global` se ignora silenciosamente. Ambos detalles quedan documentados en los comentarios de las configs.
- **Exclusión de wiring en Jest**: `collectCoverageFrom` pasa a excluir `main.ts`, `app.module.ts`, `**/*.module.ts`, `**/index.ts` (barrels) y `__mocks__/**`. Razón: son registro de DI/bootstrap sin lógica de dominio; incluirlos penaliza el pool sin añadir valor de detección. El resto de archivos (incl. media DTOs y repositorios con gaps) **permanecen** en el pool — la exclusión no maquilla deuda existente.
- **Limitación conocida de Vitest v8**: los archivos sin test que los importe no entran al pool (por eso `ArticlesTable.tsx` no aparecía). Al añadir sus tests, el denominador crece. Se documenta; `coverage.all` se deja en su comportamiento actual (activarlo introduciría al pool páginas `.astro` no ejecutables en jsdom y hundiría los floors artificialmente).

Alternativas consideradas: 80% en las 4 métricas — rechazado por scope (requeriría tests extensivos de TailAdminLogin/Toolbar/EditorTest/repositorios); no usar per-file — rechazado: el criterio de aceptación exige 100% en críticos.

### D4 — ArticlesTable y auth-headers: estrategia de mocks

- `auth-headers.test.ts`: `vi.mock('@/lib/firebase')` exportando un objeto `auth` mutable ({`currentUser: null`} → caso vacío; `{ currentUser: { getIdToken: vi.fn().mockResolvedValue('tok') } }` → caso Bearer).
- `ArticlesTable.test.tsx`: patrón `vi.hoisted` de `CategoriesTable.test.tsx`, mockeando `apiClient.get` (published + draft), `apiClient.delete`, `getAuthHeaders` y `notifyPublicRebuild`. Escenarios para cubrir el 100%: carga inicial (con y sin `initialArticles`), fetch error con lista vacía (retry), error con lista cargada (banner), estado vacío, filas renderizadas (published/draft badges, fecha), confirmación de delete (cancelar por botón y por backdrop), delete exitivo (Bearer verificado + fila removida), delete fallido (banner de error), estado "Eliminando..." (botón disabled).
- Nota: `handleDelete` en `ArticlesTable.tsx` tiene indentación atípica (líneas 99-105) pero semántica correcta; **no se toca** (restricción: no cambiar lógica).

### D5 — Normalización de scripts y CI

- `apps/api/package.json`: renombrar `test:cov` → `test:coverage` (simetría con admin/web; verificar referencias con grep antes de cambiar — `deploy*.yml` podrían usarlo).
- Raíz: añadir `"test:coverage": "pnpm -r --if-present test:coverage"`.
- `.github/workflows/ci.yml`: el paso "Test" pasa de `pnpm -r test` a `pnpm -r --if-present test:coverage` — un solo run con instrumentación; los thresholds del runner fallan el paso. No se añade un paso paralelo de test sin cobertura (duplicaría ~2-3 min de runtime). El orden validate → build → lint → test se mantiene (los tests de validación de web/admin requieren `dist/` del paso Build).

Alternativa considerada: mantener `pnpm -r test` y añadir paso separado de coverage — rechazada por tiempo duplicado de ejecución en CI.

## Risks / Trade-offs

- [Branches/functions globales quedan bajo 80% (api ~70-80%, admin ~75%)] → Floors ≥65% enforceados; deuda documentada en este design para ratchet en un change futuro.
- [Per-file 100% es sensible a refactors de los críticos] → Aceptado: los 6 archivos son estables y el fallo del threshold es accionable inmediatamente.
- [La resolución de rutas de `coverageThreshold` per-file en Jest requiere prefijo `src/` (relativas a la raíz del proyecto, no a `rootDir`)] → Validado empíricamente en la tarea de thresholds con un valor imposible (RED) antes de fijar los valores finales.
- [El pool de Vitest crece cuando se instrumentan archivos nuevos] → Los floors se calibran con el reporte final del change, no con estimaciones.
- [Lint de api usa eslint-plugin-prettier; los specs nuevos deben estar formateados] → `pnpm -F @webastro/api lint` (con `--fix`) en la verificación final.
- [Runtime de CI aumenta por la instrumentación] → Aceptado: ~+30-60s sobre ~3-4 min de suite actual.

## Migration Plan

Todo es local y de tooling: los thresholds aplican en el runner local de inmediato y en CI desde el próximo push/PR. No hay migración de datos ni pasos de deploy. Rollback: revertir los cambios de config (jest/vitest/ci.yml) — no afecta runtime de ninguna app.

## Open Questions

Ninguna — la calibración exacta de floors se resuelve por medición dentro de la tarea de thresholds, con fórmula ya decidida (D3).
