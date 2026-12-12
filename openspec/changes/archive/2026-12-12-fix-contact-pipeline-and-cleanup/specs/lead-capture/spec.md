# Spec Delta

## MODIFIED Requirements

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
