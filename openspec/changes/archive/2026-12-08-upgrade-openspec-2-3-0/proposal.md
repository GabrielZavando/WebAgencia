# Proposal

## Why

El proyecto usa OpenSpec como devDependency local en `^1.15.0`, pero la CLI global instalada es `2.3.0`. La validación `openspec validate --all --strict` ya pasa con 23/23 specs usando la CLI global, mientras que CI (`pnpm exec openspec validate --all --strict`) prueba contra la local `1.15.0`. Alinear la versión local a `2.3.0` elimina el desfasaje entre desarrollo local y CI, y asegura que `pnpm exec openspec` use la misma versión ya validada.

## What Changes

- Actualizar `"@fission-ai/openspec": "^1.15.0"` a `"^2.3.0"` en el `devDependencies` del `package.json` raíz.
- Regenerar `pnpm-lock.yaml` con `pnpm install` para que `pnpm exec openspec` resuelva a `2.3.0`.
- Actualizar referencias de versión de OpenSpec ("1.14", "1.15", "1.15.0", "^1.15.0") a "2.3.0" o "^2.3.0" en:
  - `AGENTS.md`
  - `README.md`
  - `docs/base-standards.md`
  - `opencode.json`
  - `openspec/project.md`
  - `openspec/specs/sdd-project-context/spec.md`
  - `.opencode/skills/openspec-explore/SKILL.md`
  - `CHANGELOG.md` (si aplica)
- Ejecutar `pnpm exec openspec validate --all --strict` para confirmar 23/23 specs sin errores con la versión local.

## Capabilities

### New Capabilities

Ninguna. Este cambio no introduce comportamiento de dominio nuevo.

### Modified Capabilities

Ninguna. No cambia requisitos de ninguna especificación de dominio existente. Es un cambio de tooling y documentación únicamente.

> Nota: este cambio está marcado con `skip_specs: true` en `.openspec.yaml` porque no modifica requisitos de especificación (es tooling/docs puro). `openspec validate` rechaza un cambio con cero deltas a menos que este marcador esté presente.

## Impact

- `package.json` raíz y `pnpm-lock.yaml`: versión de la devDependency de OpenSpec.
- Documentación y configuración agentica: referencias de versión de OpenSpec en `AGENTS.md`, `README.md`, `docs/base-standards.md`, `opencode.json`, `openspec/project.md`, `openspec/specs/sdd-project-context/spec.md`, `.opencode/skills/openspec-explore/SKILL.md`, `CHANGELOG.md`.
- CI (`.github/workflows/ci.yml`) y Makefile: invocan `pnpm exec openspec validate --all --strict`, que ahora usará la versión local `2.3.0`.
