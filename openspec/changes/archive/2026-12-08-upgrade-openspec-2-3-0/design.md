# Design

## Context

Ver proposal.md - Why y What Changes.

Estado actual: OpenSpec `@fission-ai/openspec` está declarado como devDependency local en `^1.15.0` (resuelto a `1.15.0` en `pnpm-lock.yaml`) solo en el `package.json` raíz. La CLI global instalada en la máquina es `2.3.0` (`openspec --version → 2.3.0`). CI (`.github/workflows/ci.yml:26`) y Makefile (`Makefile:26`) invocan `pnpm exec openspec validate --all --strict`, que usa la versión local `1.15.0`. La validación previa se ejecutó con la CLI global `2.3.0` (23/23 specs), pero CI nunca ha probado contra `2.3.0` local.

Restricciones del proyecto:
- OpenSpec es root devDependency único, single source. No hay declaración en `apps/*/package.json`.
- `openspec validate --all --strict` debe pasar en verde (gate de CI).
- No hardcodear credenciales ni configuración sensible.
- No duplicar `openspec/` dentro de `apps/*`.

## Goals / Non-Goals

**Goals:**
- Alinear `package.json` (y lockfile) a `@fission-ai/openspec: ^2.3.0` para que `pnpm exec openspec` use la versión ya validada con la CLI global.
- Actualizar todas las referencias de versión de OpenSpec en documentación y configuración agentica a `2.3.0` / `^2.3.0`.
- Confirmar `pnpm exec openspec validate --all --strict` → 0 fallos (23/23 specs) con la versión local.

**Non-Goals:**
- No migrar de local a global (ni viceversa): mantener local devDependency para reproducibilidad de CI con `pnpm install --frozen-lockfile`.
- No cambiar artefactos de especificación de dominio (no hay requisitos de comportamiento que cambien).
- No hacer commits (working tree listo sin staging obligatorio).
- No cambiar `docs/api-spec.yml` ni `docs/data-model.md` (no hay cambio de contratos API ni modelo de datos).

## Decisions

### 1. Mantener OpenSpec como root devDependency local (no global)

**Por qué:** CI usa `pnpm exec openspec`, que resuelve desde `node_modules` local. Una instalación global no es reproducible en CI con `pnpm install --frozen-lockfile`. Mantenerlo como devDependency local asegura que local y CI prueben la misma versión.

**Alternativa considerada:** Instalación global solamente (`npm install -g @fission-ai/openspec@2.3.0`). Rechazada porque rompe la reproducibilidad de CI y `frozen-lockfile`.

### 2. Rango de versión `^2.3.0` (no exacto `2.3.0`)

**Por qué:** Coherente con el rango actual `^1.15.0`. Permite parches menores de v2.x sin romper el rango semver, mientras se ancla a la major 2.

**Alternativa considerada:** Versión exacta `2.3.0`. Rechazada porque el proyecto ya usa rangos caret para devDependencies y `^2.3.0` es más consistente.

### 3. `skip_specs: true` en `.openspec.yaml`

**Por qué:** Este cambio no modifica requisitos de ninguna especificación de dominio (es tooling/docs puro). `openspec validate` rechaza un cambio con cero deltas a menos que este marcador esté presente.

**Alternativa considerada:** Inventar una capacidad de dominio para justificar specs. Rechazada porque no hay requisito de comportamiento que cambiar — inventar uno violaría "do not invent a requirement just to satisfy validation".

## Risks / Trade-offs

| Riesgo | Mitigación |
|--------|------------|
| v2.3.0 puede tener breaking changes en formato de artefactos (`.openspec.yaml`, `proposal.md`, `design.md`, `tasks.md`) o flags CLI deprecados | Ejecutar `pnpm exec openspec validate --all --strict` tras la actualización. Si falla, detener y reportar errores exactos antes de continuar. |
| `pnpm install` puede actualizar otras dependencias indirectas | Revisar diff de `pnpm-lock.yaml` antes de considerar el cambio completo. |
| Referencias de versión olvidadas en algún archivo | Búsqueda de "1.15", "1.14", "^1.15.0" en todo el repo tras la actualización. |

## Migration Plan

1. Editar `package.json`: `"@fission-ai/openspec": "^1.15.0"` → `"^2.3.0"`.
2. Ejecutar `pnpm install` (regenera `pnpm-lock.yaml`).
3. Reemplazar referencias de versión en los archivos listados en What Changes.
4. Ejecutar `pnpm exec openspec validate --all --strict` y confirmar 0 fallos.
5. Si la validación falla, detener y reportar errores exactos (no continuar).

**Rollback:** Revertir `package.json` y `pnpm-lock.yaml` a `^1.15.0`, restaurar referencias de versión en documentación.

## Open Questions

Ninguna. Todos los pasos están definidos por el request del usuario.
