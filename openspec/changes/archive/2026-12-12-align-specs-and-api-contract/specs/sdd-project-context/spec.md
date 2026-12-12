# Spec Delta

## ADDED Requirements

### Requirement: Deployment documentation has a single source of truth
The system **SHALL** mantener a `docs/deployment.md` como único documento de referencia del flujo de despliegue (VPS con Coolify, contenedores Docker de `apps/web`, `apps/admin` y `apps/api`). The system **SHALL NOT** mantener documentos de despliegue alternativos con objetivos de infraestructura falsos.

#### Scenario: Toxic legacy deploy doc does not exist
- **WHEN** se lista `docs/`
- **THEN** no existe `deploy-standards.md`
- **AND** ningún documento vivo referenciaba su contenido (solo historia en `openspec/changes/archive/`)

#### Scenario: No false infrastructure claims in deploy docs
- **WHEN** se revisa la documentación de despliegue vigente (`docs/deployment.md`)
- **THEN** describe VPS con Coolify y no menciona Cloud Run, deploy FTP a Hostinger ni `release-please` como mecanismos vigentes

#### Scenario: Agent-facing docs reference the single source
- **WHEN** un agente o desarrollador busca cómo desplegar el monorepo
- **THEN** `docs/deployment.md` contiene la tabla de aplicaciones, comandos de build y smoke tests
- **AND** no existe un documento competidor con `alwaysApply: true` que contradiga ese flujo
