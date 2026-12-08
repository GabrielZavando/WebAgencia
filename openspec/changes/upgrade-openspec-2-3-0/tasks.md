# Tasks

## 1. Actualizar versión de OpenSpec en package.json

- [x] 1.1 Cambiar `"@fission-ai/openspec": "^1.15.0"` a `"^2.3.0"` en el `devDependencies` del `package.json` raíz. Verificar que la línea queda exactamente con el nuevo rango y que no hay otras declaraciones de `@fission-ai/openspec` en apps/*/package.json.

## 2. Regenerar lockfile

- [x] 2.1 Ejecutar `pnpm install` para que `pnpm-lock.yaml` resuelva `@fission-ai/openspec@2.3.0`. Verificar que `pnpm exec openspec --version` devuelve `2.3.0`.

## 3. Actualizar referencias de versión en documentación y configuración

- [x] 3.1 Reemplazar "1.14", "1.15", "1.15.0" y "^1.15.0" por "2.3.0" o "^2.3.0" según corresponda en `AGENTS.md`, `README.md`, `docs/base-standards.md`, `opencode.json`, `openspec/project.md`, `openspec/specs/sdd-project-context/spec.md`, `.opencode/skills/openspec-explore/SKILL.md` y `CHANGELOG.md` (si aplica). Verificar con `grep -rn "1\.15\|1\.14\|\^1\.15\.0" --include="*.md" --include="*.json" .` que no queden referencias antiguas (excluyendo `pnpm-lock.yaml` y `node_modules`).

## 4. Validar specs con OpenSpec local

- [x] 4.1 Ejecutar `pnpm exec openspec validate --all --strict` y confirmar 0 fallos (23/23 specs verdes). Si falla, detener y reportar los errores exactos; no continuar con pasos posteriores.

## Workflow follow-up

- No hacer commits (working tree listo sin staging obligatorio).
- Si se detectan breaking changes en el formato de los artefactos al migrar, detener y reportar antes de continuar.
