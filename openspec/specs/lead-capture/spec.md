# Capability: lead-capture

## Purpose

Capturar leads (contactos calificados) desde el formulario público de la landing y enviarlos al backend NestJS con protecciones anti-spam integradas (honeypot, Turnstile, análisis de contenido, verificación de tiempo de llenado).

## Requirements

### Requirement: Endpoint consumido
The system **SHALL** enviar los datos del formulario a `${PUBLIC_API_URL}/api/v1/leads/contact` vía `apiClient.post()`.

#### Scenario: Envío exitoso de lead
- **Given** un usuario rellena nombre, email y mensaje correctamente
- **And** Turnstile genera token válido
- **When** hace click en "Enviar"
- **Then** la API responde 201
- **And** el form se resetea
- **And** aparece un modal de "¡Gracias por escribir!".

### Requirement: Validación cliente
The system **SHALL** validar cliente antes de enviar:
- `name`: 2-120 caracteres
- `email`: regex email estándar
- `message`: mínimo 10 caracteres
- `subject` y `phone` opcionales

#### Scenario: Email inválido en cliente
- **Given** el usuario escribe "no-es-email"
- **When** desenfoca el campo
- **Then** aparece mensaje "Email inválido" inline y el submit se bloquea.

### Requirement: Honeypot field
The system **SHALL** incluir un campo oculto (CSS `display: none` o `tabindex=-1`) que, si se rellena, descarta el envío silenciosamente (sin feedback al bot).

#### Scenario: Bot evade honeypot
- **Given** un bot rellena automáticamente todos los campos incluyendo el input honeypot `.website`
- **When** el handler valida antes de enviar
- **Then** el envío se descarta y se simula éxito (no se distingue de envío legítimo para no dar feedback al bot).

### Requirement: Turnstile injection
The system **SHALL** inyectar `turnstileToken` automáticamente cuando `PUBLIC_TURNSTILE_SITE_KEY` está configurado, usando `apiClient.post(..., { injectTurnstile: true })`.

#### Scenario: Turnstile token inyectado
- **Given** `PUBLIC_TURNSTILE_SITE_KEY` está definido
- **And** el usuario completa el formulario correctamente
- **When** se envía
- **Then** el payload incluye `turnstileToken` con valor no vacío.

### Requirement: Cooldown localStorage
The system **SHALL** impedir reenvíos durante 2 minutos (cooldown en `localStorage` con clave `lastFormSubmit`, timestamp del último envío exitoso).

#### Scenario: Reenvío en less than 2 minutos
- **Given** el usuario ya envió un lead
- **When** intenta enviar otro en menos de 2 minutos
- **Then** el botón se deshabilita (o aparece banner "Espera un momento antes de enviar otro mensaje").

### Requirement: Análisis de contenido
The system **SHALL** detectar URLs, palabras clave spam típicas ("viagra", "crypto giveaway"), y mayúsculas excesiva; rechazar antes de enviar.

#### Scenario: Contenido spam detectado
- **Given** el usuario escribe un mensaje con "GANA CRIPTO GRATIS"
- **When** intenta enviar
- **Then** el envío se bloquea con mensaje "Revisa tu mensaje e intenta nuevamente".

### Requirement: Verificación de tiempo de llenado
The system **SHALL** medir el tiempo entre el primer foco y el submit; rechazar envíos < 3 segundos (demasiado rápido = bot) > 30 minutos (sesión abandonada).

#### Scenario: Envío demasiado rápido
- **Given** el usuario hace foco y submit en menos de 3 segundos
- **When** intenta enviar
- **Then** el envío se bloquea con mensaje "Espera un momento antes de enviar".

### Requirement: Mensajes de feedback
The system **SHALL** mostrar feedback visual:
- Éxito: mensaje de confirmación + reset del form
- Error validacion: inline por campo
- Cooldown/spam: banner neutro sin explicar la heurística

#### Scenario: Feedback de éxito
- **Given** el usuario envía datos válidos
- **When** la API responde 201
- **Then** aparece mensaje de éxito y el form se limpia.

### Requirement: Manejo de errores API
The system **SHALL** interpretar `ApiError` y mostrar mensajes amigables:
- `NETWORK_ERROR`: "Verifica tu conexión"
- `HTTP_ERROR 400`: detalle del primer campo inválido
- `HTTP_ERROR 429`: "Demasiados intentos, espera unos minutos"

#### Scenario: API responde 400
- **Given** la validación cliente pasó
- **When** el backend rechaza con `400 Bad Request`
- **Then** se muestra el primer mensaje de error del backend cerca del campo correspondiente.

#### Scenario: Backend caído (network error)
- **Given** la API no responde
- **When** se cumple el timeout (15s)
- **Then** aparece "No pudimos enviar tu mensaje. Intenta más tarde o escríbenos directamente a contacto@...".

### Requirement: Backend endpoint for lead capture
The system **SHALL** exponer un endpoint `POST /api/v1/leads/contact` que recibe el payload del formulario de contacto y lo persiste en PostgreSQL via Supabase SDK.

#### Scenario: Lead creado exitosamente
- **GIVEN** el frontend envía `{ name, email, message }` válidos
- **WHEN** el backend recibe la petición
- **THEN** crea un `Lead` en PostgreSQL con `status = "contact"` usando Supabase SDK
- **AND** crea un `ContactMessage` vinculado al lead
- **AND** retorna HTTP 201 con `{ data: { leadId, message: "Contacto registrado exitosamente" } }`

#### Scenario: Lead duplicado por email
- **GIVEN** ya existe un lead con el email proporcionado
- **WHEN** se envía otro contacto con el mismo email
- **THEN** el backend retorna HTTP 200 (no 201) con el lead existente
- **AND** crea un nuevo `ContactMessage` vinculado al lead existente

#### Scenario: Validación de payload
- **GIVEN** el frontend envía un payload con campos faltantes o inválidos
- **WHEN** el backend valida el DTO
- **THEN** retorna HTTP 400 con errores de validación por campo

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

### Requirement: Public endpoint (no auth required)
The system **SHALL** exponer `POST /api/v1/leads/contact` sin requerir autenticación.

#### Scenario: Request sin token de autenticación
- **GIVEN** el usuario no está autenticado
- **WHEN** envía `POST /api/v1/leads/contact` con payload válido
- **THEN** el endpoint procesa la petición normalmente (no retorna 401)

### Requirement: Supabase conditional availability
The system **SHALL** funcionar parcialmente cuando `SUPABASE_URL` no está configurado.

#### Scenario: Leads endpoint sin Supabase
- **GIVEN** `SUPABASE_URL` no está definido
- **WHEN** se envía `POST /api/v1/leads/contact`
- **THEN** retorna HTTP 503 con `{ error: "Service Unavailable", message: "Base de datos no configurada" }`

#### Scenario: Leads endpoint con Supabase
- **GIVEN** `SUPABASE_URL` está definido y Supabase está conectado
- **WHEN** se envía `POST /api/v1/leads/contact` con payload válido
- **THEN** procesa y persiste el lead normalmente usando Supabase SDK

### Requirement: DTO whitelist contract
The system **SHALL** aceptar en `POST /api/v1/leads/contact` únicamente los campos declarados en el DTO: `name`, `email`, `message`, `phone` (opcional), `subject` (opcional), `meta` (opcional, objeto de telemetría del cliente) y `turnstileToken` (opcional, token Cloudflare Turnstile inyectado por el cliente). Payloads con campos no declarados **SHALL** ser rechazados con `400 Bad Request`.

#### Scenario: Payload con campo desconocido es rechazado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con un payload que incluye un campo no declarado en el DTO
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API responde `400` indicando que la propiedad no debe existir
- **AND** no se persiste ningún dato

#### Scenario: Payload con meta de telemetría del frontend es aceptado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con `{ name, email, message, meta: { userAgent, referrer, page, ts } }` y campos requeridos válidos
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API acepta el payload sin rechazarlo por la presencia de `meta`
- **AND** la validación de los campos requeridos se aplica de forma idéntica

#### Scenario: Payload con turnstileToken inyectado por el cliente es aceptado
- **GIVEN** el widget de Turnstile generó un token y el cliente envía `POST /api/v1/leads/contact` con `{ name, email, message, turnstileToken: "<token>" }`
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API acepta el payload sin rechazarlo por la presencia de `turnstileToken`
- **AND** la validación de los campos requeridos se aplica de forma idéntica

#### Scenario: Payload sin campos opcionales sigue siendo aceptado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con `{ name, email, message }` sin `meta` ni `turnstileToken`
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API acepta el payload (ambos campos son opcionales)

#### Scenario: meta con tipo no-objeto es rechazado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con `meta` como string u otro tipo que no es objeto
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API responde `400` con error de validación para el campo `meta`

#### Scenario: turnstileToken con tipo no-string es rechazado
- **GIVEN** el cliente envía `POST /api/v1/leads/contact` con `turnstileToken` como número u otro tipo que no es string
- **WHEN** el ValidationPipe global valida el body
- **THEN** la API responde `400` con error de validación para el campo `turnstileToken`

### Requirement: Contact form initializes after soft navigation
The public contact form SHALL provide its existing validation, character counting, submission timing, and feedback behavior on `/contacto` when that page is reached through client-side navigation.

#### Scenario: Validation after soft navigation
- **GIVEN** a visitor reaches `/contacto` without a full document reload
- **WHEN** the visitor edits and blurs contact fields
- **THEN** inline validation, error clearing, character counting, and submit-button state respond as they do on a direct load

#### Scenario: Form timing belongs to the current page instance
- **GIVEN** a visitor has previously visited `/contacto`
- **WHEN** the visitor returns through client-side navigation and submits the new form
- **THEN** the minimum-fill-time check measures the current form instance rather than an earlier visit

### Requirement: Contact submission has no duplicate handlers
Each deliberate contact-form submission SHALL produce at most one in-flight lead request, including after repeated client-side visits to `/contacto`.

#### Scenario: Valid submission after repeated navigation
- **GIVEN** a visitor has left and returned to `/contacto` one or more times
- **WHEN** the visitor submits valid, non-spam contact data once
- **THEN** exactly one `POST /api/v1/leads/contact` request is issued and one success or error result is presented

#### Scenario: Existing protections remain effective
- **WHEN** a contact submission is attempted after client-side navigation
- **THEN** honeypot, cooldown, minimum-fill-time, content analysis, required-field validation, timeout, and Turnstile injection rules still apply before or during the request

### Requirement: Diagnostic capture is retired
The system SHALL NOT expose a diagnostic capture flow. The frontend MUST NOT ship a `/diagnostico` page or diagnostic form script, and the backend MUST NOT expose `POST /api/v1/diagnostico` or persist diagnostic submissions.

#### Scenario: Removed diagnostic endpoint is unavailable
- **WHEN** a client sends `POST /api/v1/diagnostico`
- **THEN** the API returns HTTP 404
- **AND** no diagnostic submission is persisted

#### Scenario: Built public site contains no diagnostic flow
- **WHEN** the static public build is inspected
- **THEN** it contains no `/diagnostico` page, no diagnostic custom element or script, and no request targeting `/api/v1/diagnostico`

#### Scenario: Diagnostic model documentation is absent
- **WHEN** the data model documentation is inspected
- **THEN** it contains no `DiagnosticSubmission` entity or diagnostic submission contract
