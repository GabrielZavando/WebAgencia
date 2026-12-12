# ci-pipeline Specification

## Purpose

Define el comportamiento del pipeline de integración continua del monorepo: qué pasos ejecuta en cada push y pull request, en qué orden, y qué condiciones deben romper el build de forma inquebrantable.

## Requirements

### Requirement: Pipeline completo en push y pull request

El pipeline de CI SHALL ejecutarse en cada push a `main` y en cada pull request hacia `main`, corriendo validación de specs, build del workspace, lint y suites de tests con cobertura enforceable, en ese orden.

#### Scenario: Pull request dispara el pipeline completo

- **WHEN** se abre un pull request contra `main`
- **THEN** el pipeline ejecuta validación de OpenSpec, build de todas las apps, lint y tests con cobertura antes de reportar éxito

#### Scenario: Push a main dispara el pipeline completo

- **WHEN** se hace push de un commit a `main`
- **THEN** el pipeline ejecuta la misma secuencia de pasos que un pull request

### Requirement: El pipeline falla con errores de build o lint

El pipeline de CI SHALL fallar (exit non-zero) cuando cualquier paso de build o lint del workspace termine con error.

#### Scenario: Fallo de build rompe el pipeline

- **WHEN** cualquier app del workspace falla al construir
- **THEN** el job de CI termina con código non-zero y el pipeline no reporta éxito

#### Scenario: Fallo de lint rompe el pipeline

- **WHEN** lint reporta errores en cualquier app que define script de lint
- **THEN** el job de CI termina con código non-zero y el pipeline no reporta éxito

### Requirement: La fase de tests enforcea thresholds de cobertura

El pipeline de CI SHALL ejecutar las suites de tests con instrumentación de cobertura y SHALL fallar cuando la cobertura reportada por cualquier app caiga bajo los thresholds configurados.

#### Scenario: Cobertura bajo threshold falla el pipeline

- **WHEN** el reporte de cobertura de una app queda bajo sus floors configurados
- **THEN** el paso de tests termina non-zero y el pipeline falla con la violación de threshold

#### Scenario: Cobertura verde pasa el pipeline

- **WHEN** todas las apps reportan cobertura en o sobre sus floors y los tests pasan
- **THEN** el paso de tests finaliza exitosamente y el pipeline completa

### Requirement: La validación de specs gatea el pipeline

El pipeline de CI SHALL validar estrictamente todos los artefactos de OpenSpec antes de construir y SHALL fallar el pipeline ante cualquier error de validación.

#### Scenario: Spec inválida bloquea el pipeline

- **WHEN** cualquier artefacto OpenSpec falla la validación estricta
- **THEN** el pipeline falla antes de ejecutar build, lint o tests
