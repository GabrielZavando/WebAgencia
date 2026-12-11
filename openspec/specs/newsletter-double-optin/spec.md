# Capability: newsletter-double-optin

## Purpose

Suscribir usuarios a la newsletter con flujo de doble opt-in (suscripción → email confirmación → activación), cumpliendo buenas prácticas anti-spam y permitiendo unsubscribe con un click.

## Requirements

### Requirement: Newsletter diferido
The system **SHALL NOT** exponer UI de suscripción al newsletter ni consumir endpoints de suscripción mientras el doble opt-in no esté implementado.

#### Scenario: Footer sin formulario de suscripción
- **Given** el usuario visita cualquier página del sitio público
- **Then** el footer no renderiza ningún formulario de newsletter
- **And** ningún script cliente del sitio envía peticiones a endpoints de suscripción

#### Scenario: Cero referencias a endpoints fantasma
- **When** se busca en `apps/web` cualquier referencia a `/leads/subscribe` o `/forms/unsubscribe`
- **Then** no hay resultados (código fuente ni tests)

### Requirement: Páginas de newsletter removidas
The system **SHALL NOT** publicar páginas de confirmación o baja de newsletter mientras el flujo no exista.

#### Scenario: Rutas de newsletter retornan 404
- **When** el usuario navega a `/suscripcion-confirmada` o `/unsubscribe`
- **Then** el sitio muestra su página 404 estándar

### Requirement: Documentación sin contratos fantasma
La documentación de la API **SHALL** reflejar únicamente endpoints implementados.

#### Scenario: API spec no documenta suscripción
- **When** se revisa `docs/api-spec.yml` y `apps/api/README.md`
- **Then** no aparece la ruta `/api/v1/leads/subscribe`
