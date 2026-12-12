# Design

## Context

Ver proposal.md — tres deudas documentadas como fuera de alcance en cambios
anteriores de higiene/specs. Estado actual relevante:

- `apps/web/src/components/landing/Contact.astro` construye el payload
  `{ name, email, phone, message, meta: { userAgent, referrer, page, ts } }`
  (contrato documentado en el propio HTML del componente), y `apiClient` con
  `injectTurnstile: true` agrega además `turnstileToken` al body cuando el
  widget de Turnstile (cargado en `MainLayout.astro`) genera token.
- `apps/api` usa un ValidationPipe global con `whitelist: true` y
  `forbidNonWhitelisted: true` (`apps/api/src/main.ts`), y `CreateLeadDto`
  (`apps/api/src/leads/dto/create-lead.dto.ts`) solo declara `name`, `email`,
  `message`, `phone?`, `subject?` → todo envío real del formulario recibe 400
  por el campo `meta`.
- El script del formulario define `SPAM_CONFIG.MIN_MESSAGE_LENGTH = 20` y otras
  heurísticas (≥ 3 palabras > 2 chars, ratio de mayúsculas ≤ 0.7, vocales ≥ 15%)
  que abortan el submit antes de deshabilitar el botón → el test E2E 6.2
  (`'Test message'`, 12 chars) falla de forma pre-existente.
- La autenticación de `apps/admin` es 100% Firebase Bearer token
  (`getAuthHeaders()`), pero `CategoriesTable.tsx` (2 comentarios) y
  `CategoryForm.tsx` (1 comentario) aún mencionan "cookie httpOnly"/"cookie de
  sesión".

## Goals / Non-Goals

**Goals:**

- `POST /api/v1/leads/contact` acepta el payload real del formulario (con
  `meta` y `turnstileToken`) sin 400 y sin debilitar el whitelist contract.
- El test E2E 6.2 verifica lo que afirma (botón deshabilitado durante envío
  real) y la suite de contacto queda verde.
- Comentarios de admin reflejan la autenticación real; cero referencias a
  httpOnly/cookies en los archivos afectados.

**Non-Goals:**

- Cambiar la lógica de negocio del formulario ni la del servicio de leads.
- Persistir `meta` en PostgreSQL (los JSONB `metadata`/`attribution`/`payload`
  ya existen; el mapeo queda como trabajo futuro).
- Verificar `turnstileToken` server-side (siteverify): el token se acepta en el
  contrato pero su validación contra Cloudflare es un endurecimiento futuro.
- Corregir los tests 6.3/6.4/6.5, que usan mensajes cortos y hoy pasan de forma
  vacía (aserciones condicionales). Deuda conocida, fuera de alcance.
- Endurecer la validación interna de `meta` con un DTO anidado.
- Modificar el esquema de Supabase.

## Decisions

### D1: Aceptar `meta` y `turnstileToken` como opcionales en el DTO (en lugar de eliminarlos del frontend)

El frontend ya produce telemetría valiosa (`userAgent`, `referrer`, `page`,
`ts`) y el contrato está documentado en el propio componente. Eliminar `meta`
del frontend destruiría telemetría planeada y exigiría tocar la lógica del
formulario (prohibido por restricción). Corregir el contrato del lado API es lo
mínimo y suficiente para desbloquear el pipeline real de contacto.

Durante el análisis se detectó que el payload real de producción incluye un
segundo campo no declarado: `apiClient` con `injectTurnstile: true` agrega
`turnstileToken` al body JSON cuando el widget de Turnstile (cargado en
`MainLayout.astro`) genera token. Sin declararlo, el 400 persistirría con
Turnstile activo. Declararlo además resuelve una contradicción interna de la
propia spec: el requirement "Turnstile injection" de `lead-capture` exige que el
payload incluya `turnstileToken`, mientras el "DTO whitelist contract" (post
align-specs) lo excluía; `docs/data-model.md` ya lo lista en la vista cliente
del Lead.

Alternativas consideradas:

- **Eliminar `meta` (y `turnstileToken`) del payload del frontend**:
  rechazada — pérdida de telemetría, contradicción con el requirement
  "Turnstile injection", y cambios en lógica del form fuera de alcance.
- **DTO anidado estricto (`LeadMetaDto` con `@ValidateNested()`)**: rechazada
  por ahora — valida el interior pero obliga a mantener dos contratos
  sincronizados y rechazaría claves nuevas del cliente; overkill para telemetría
  best-effort.
- **Elegida**: `meta?: Record<string, unknown>` con `@IsOptional()` +
  `@IsObject()`, y `turnstileToken?: string` con `@IsOptional()` +
  `@IsString()`. Aceptan los campos tal como el cliente los envía, garantizan
  el tipo (400 si llega un tipo incompatible), no tocan la validación de los
  campos requeridos, y el whitelist/`forbidNonWhitelisted` sigue rechazando
  cualquier otro campo no declarado a nivel raíz.

`meta` no se persiste y `turnstileToken` no se verifica contra Cloudflare en
este cambio: `LeadsService.createLead()` no usa ninguno y modificarlo sería
cambiar lógica de negocio (Non-Goal). `meta` queda disponible en el DTO para un
mapeo futuro al JSONB `metadata`; `turnstileToken` queda disponible para un
futuro guard con siteverify.

### D2: Fix E2E 6.2 alineando el mensaje y el entorno del test con las heurísticas existentes

El "test rojo" ya existe: es el fallo pre-existente (se confirma ejecutando la
suite antes del fix). La investigación con un spec de debug reveló **dos causas
de fallo** en el test 6.2:

1. **Mensaje corto**: `'Test message'` (12 chars) no cumple
   `MIN_MESSAGE_LENGTH = 20` → el handler aborta en el check anti-spam antes de
   deshabilitar el botón. Fix: `'Este es un mensaje de prueba válido'`
   (35 chars, 4 palabras > 2 chars, ratio mayúsculas ≈ 0.03, vocales > 15%).
2. **Turnstile real sin sitekey**: el 6.2 es el único test de la suite sin mock
   de `window.turnstile`. En el build E2E `PUBLIC_TURNSTILE_SITE_KEY` no está
   definido → el widget real nunca se renderiza → `apiClient` llama al
   `turnstile.getResponse()` real que lanza "Could not find widget" → el catch
   del handler muestra errorModal y el `finally` re-habilita el botón en
   microsegundos → `toBeDisabled({ timeout: 1000 })` nunca observa el estado.
   Fix: añadir el mock vía `addInitScript`, exactamente el patrón que ya usan
   6.1/6.3/6.5.

Con ambas correcciones el test mide lo que afirma (botón deshabilitado durante
un envío real en curso) con un input que el formulario realmente acepta.

### D3: Limpieza de comentarios en admin (solo comentarios)

Los tres comentarios obsoletos se reemplazan por la descripción exacta de la
auth real (Firebase Bearer token vía `getAuthHeaders()`). El código
`credentials: 'include'` existente NO se toca (cambio de lógica fuera de
alcance); la verificación es greps de `httpOnly`/`cookie` → 0 matches en los
dos archivos. No se añaden tests: no hay funcionalidad nueva ni cambiada.

## Risks / Trade-offs

- [Telemetría `meta` aceptada pero no persistida] → Documentado como Non-Goal;
  el campo queda disponible en el DTO para mapeo futuro a `metadata` JSONB sin
  otro cambio de contrato.
- [`turnstileToken` aceptado pero no verificado server-side (siteverify)] →
  Endurecimiento futuro documentado como Non-Goal; el contrato ya lo acepta y
  el guard puede añadirse sin otro cambio de DTO.
- [`meta` como objeto libre sin validación interna puede crecer sin control] →
  `@IsObject()` acota el tipo; si se requiere control fino, un DTO anidado es
  un cambio aditivo futuro (D1 alternativa).
- [E2E Playwright depende de Chrome del sistema y un build real del sitio] →
  infraestructura ya existente (`test:validation:e2e`); este cambio no agrega
  dependencias, solo corrige el input de un test.
- [Comentarios de admin: cambio cosmético] → riesgo funcional cero; los tests
  existentes de ambos componentes siguen cubriendo el comportamiento.

## Migration Plan

Despliegue normal de la API: campo aditivo opcional, sin breaking change para
clientes que no envían `meta`, sin migración de base de datos. Rollback =
revert del deploy (el DTO vuelve a rechazar `meta` exactamente como hoy).

## Open Questions

- ¿Mapear `meta` al JSONB `metadata` del lead (p. ej. `metadata.client_meta`) en
  un change futuro? Deferrable: la spec solo exige aceptación del campo; la
  persistencia no altera el contrato actual ni las tareas.
