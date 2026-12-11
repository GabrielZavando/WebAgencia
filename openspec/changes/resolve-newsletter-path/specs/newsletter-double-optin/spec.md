# Spec Delta — newsletter-double-optin

## REMOVED Requirements

### Requirement: Endpoint de suscripción
**Reason**: El endpoint jamás existió en la API (solo hay `POST /leads/contact`); el footer consume `/api/v1/leads/subscribe`, un contrato fantasma.
**Migration**: Cuando el newsletter sea prioridad de negocio, crear un change que restaure este requisito e implemente el endpoint real (junto a proveedor de email y persistencia de suscriptores).

### Requirement: Confirmación por email
**Reason**: No existe servicio de email, ni generación ni validación de tokens; la página actual solo lee `?status=ok` sin verificar nada.
**Migration**: Restaurar este requisito al implementar el doble opt-in completo: generación de token, envío de email y validación server-side en la página de confirmación.

### Requirement: Unsubscribe con un click
**Reason**: La ruta `/forms/unsubscribe` no existe y la página actual usa `?email=` en claro en lugar de token.
**Migration**: Restaurar este requisito al implementar la baja real con token firmado emitido por la API.

### Requirement: Validación cliente
**Reason**: El formulario del footer que ejercía estas validaciones se remueve junto con el descope de la UI.
**Migration**: Restaurar junto con el formulario cuando el newsletter vuelva a implementarse.

### Requirement: Mensajes claros
**Reason**: Sin flujo de suscripción no existen mensajes de suscripción que mostrar.
**Migration**: Restaurar junto con la UI de suscripción cuando el newsletter vuelva a implementarse.

## ADDED Requirements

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
