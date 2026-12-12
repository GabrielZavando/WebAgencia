# Proposal

## Why

El pipeline de contacto tiene deudas funcionales y cosméticas documentadas como
"fuera de alcance" durante los cambios de higiene y specs: el formulario público
envía un campo `meta` que la API rechaza con 400 (rompiendo todo envío real de
contacto), el test E2E 6.2 falla de forma pre-existente porque su mensaje no
cumple el mínimo anti-spam del propio formulario, y dos componentes de admin
conservan comentarios que describen una autenticación por cookies httpOnly que
nunca existió (la auth real es Firebase Bearer token).

## What Changes

- **API (`CreateLeadDto`)**: aceptar los campos opcionales que el formulario
  envía realmente y que el DTO no declara: `meta` (objeto de telemetría
  `{ userAgent, referrer, page, ts }`) y `turnstileToken` (string inyectado por
  `apiClient` cuando el widget de Turnstile genera token, exigido por el
  propio requirement "Turnstile injection" de esta capability). Así el
  ValidationPipe global (`whitelist + forbidNonWhitelisted`) deja de rechazar
  el payload del formulario con 400. Sin cambios en los campos requeridos
  existentes (`name`, `email`, `message`).
- **E2E (contacto 6.2)**: corregir el test para que su mensaje cumpla
  `MIN_MESSAGE_LENGTH = 20` (y el resto de heurísticas anti-spam del cliente) y
  añadir el mock de `window.turnstile` que ya usan 6.1/6.3/6.5 (sin sitekey en
  el build E2E, el `turnstile.getResponse()` real lanza "Could not find widget"
  y el handler re-habilita el botón antes de que el test lo observe),
  eliminando el fallo pre-existente.
- **Admin (higiene de comentarios)**: eliminar los comentarios obsoletos sobre
  "cookies httpOnly" en `CategoriesTable.tsx` y `CategoryForm.tsx`,
  reemplazándolos por descripciones exactas de la autenticación real
  (Firebase Bearer token).
- **Docs de contrato**: actualizar `docs/api-spec.yml` (request body de
  `POST /api/v1/leads/contact` incluye `meta` opcional) y `docs/data-model.md`
  (vista cliente de `Lead`).

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `lead-capture`: el requisito **DTO whitelist contract** cambia — el DTO
  acepta además los campos opcionales `meta` (objeto de telemetría del
  cliente) y `turnstileToken` (token de Turnstile, ya exigido por el
  requirement "Turnstile injection" de la misma spec; el whitelist actual se
  contradecía con él). El resto de los requisitos no cambia.

## Impact

- `apps/api/src/leads/dto/create-lead.dto.ts` (+ tests en
  `create-lead.dto.spec.ts`): nuevos campos opcionales `meta` y
  `turnstileToken`.
- `apps/web/tests/validation/e2e/contact.test.ts`: mensaje del test 6.2.
- `apps/admin/src/components/admin/CategoriesTable.tsx` y `CategoryForm.tsx`:
  solo comentarios (sin cambios de lógica).
- `docs/api-spec.yml`, `docs/data-model.md`: documentación del contrato
  (`meta` y `turnstileToken` opcionales en el request).
- Sin cambios en lógica de negocio del formulario ni del servicio de leads, ni
  en el esquema de PostgreSQL (los campos JSONB `metadata`/`attribution`/
  `payload` ya existen; la persistencia de `meta` y la verificación server-side
  de `turnstileToken` quedan fuera de alcance).
