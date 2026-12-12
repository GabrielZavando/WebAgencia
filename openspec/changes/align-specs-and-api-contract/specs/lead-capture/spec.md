# Spec Delta

## ADDED Requirements

### Requirement: DTO whitelist contract
The system **SHALL** aceptar en `POST /api/v1/leads/contact` únicamente los campos declarados en el DTO: `name`, `email`, `message`, `phone` (opcional) y `subject` (opcional). Payloads con campos no declarados **SHALL** ser rechazados con `400 Bad Request`.

#### Scenario: Payload con campo desconocido es rechazado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con un payload que incluye un campo no declarado en el DTO
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API responde `400` indicando que la propiedad no debe existir
- **AND** no se persiste ningún dato

## MODIFIED Requirements

### Requirement: Cooldown localStorage
The system **SHALL** impedir reenvíos durante 2 minutos (cooldown en `localStorage` con clave `lastFormSubmit`, timestamp del último envío exitoso).

#### Scenario: Reenvío en less than 2 minutos
- **Given** el usuario ya envió un lead
- **When** intenta enviar otro en menos de 2 minutos
- **Then** el botón se deshabilita (o aparece banner "Espera un momento antes de enviar otro mensaje").

### Requirement: Leads module architecture
The system **SHALL** implementar el módulo `LeadsModule` siguiendo el patrón de arquitectura existente (Controller → Service → Repository), con persistencia en PostgreSQL vía `SupabaseService` (cliente `@supabase/supabase-js`).

#### Scenario: Estructura del módulo
- **GIVEN** se inspecciona `apps/api/src/leads/`
- **WHEN** se listan los archivos
- **THEN** existen: `leads.module.ts`, `leads.controller.ts`, `leads.service.ts`, `leads.repository.ts`, `dto/create-lead.dto.ts`

#### Scenario: LeadsRepository usa SupabaseService
- **GIVEN** `LeadsRepository` necesita acceder a la base de datos
- **WHEN** se revisa la inyección de dependencias
- **THEN** inyecta `SupabaseService` (cliente `@supabase/supabase-js`)
