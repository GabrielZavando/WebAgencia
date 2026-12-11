# Proposal

## Why

El sitio expone UI de newsletter que consume endpoints inexistentes: el footer
POSTea a `/api/v1/leads/subscribe` (no existe en la API, solo `POST /leads/contact`),
la página `/unsubscribe` llama a `/forms/unsubscribe` (tampoco existe) y
`/suscripcion-confirmada` "valida" solo con `?status=ok` sin token. Los 5 tests
E2E de newsletter mockean la ruta fantasma y quedan verdes mintiendo
(uno aserta dentro de `if (requestUrl)` y otro atrapa fallos con `catch {}`),
por lo que la rotura real es indetectable. Además, la API no tiene ninguna
infraestructura de email (cero proveedor configurado), y el brand brief ya
marca el doble opt-in como "(futuro)".

## What Changes

**Decisión de diseño resuelta: descopear la UI de newsletter** hasta que sea
prioridad de negocio. El doble opt-in completo exigiría introducir un
proveedor de email (dependencia nueva + credenciales + templates) que nadie
ha priorizado; en etapa de desarrollo sin usuarios reales, mantener UI que
apunta a endpoints fantasma es peor que no tenerla.

- **BREAKING (UI)**: se elimina el formulario de suscripción del footer
  (`Footer.astro`) junto con sus modales y script cliente de suscripción.
- **BREAKING (rutas)**: se eliminan las páginas huérfanas `/suscripcion-confirmada`
  y `/unsubscribe` (nada las linkea; no están en el sitemap) y el componente
  `Unsubscribe.astro`.
- Se eliminan los 5 tests E2E que mockean la ruta fantasma
  (`newsletter.test.ts`).
- Se agrega un test estructural de validación (Vitest, patrón `anti-drift`)
  que en red hoy y en verde garantiza: cero referencias a
  `/api/v1/leads/subscribe` y `/forms/unsubscribe` en `apps/web/src`, cero
  páginas de newsletter, cero mocks E2E de rutas inexistentes.
- Docs sin contratos fantasma: se remueve `/api/v1/leads/subscribe` de
  `docs/api-spec.yml` y de `apps/api/README.md`; se actualiza
  `docs/design/design-components.md` (entrada `Unsubscribe.astro`) y se
  anota en `docs/data-model.md` que el status `subscriber` queda reservado
  para el flujo futuro.
- La spec de `newsletter-double-optin` pasa a estado diferido: los requisitos
  del flujo completo se remueven y se reemplazan por requisitos que describen
  la verdad actual (sin UI de suscripción, sin endpoints fantasma, docs
  consistentes).

No se toca el flujo de contacto (`lead-capture` → `/api/v1/leads/contact`):
ese formulario es funcional y queda fuera de alcance.

## Capabilities

### New Capabilities

(ninguna — no se introduce comportamiento nuevo de sistema)

### Modified Capabilities

- `newsletter-double-optin`: los 5 requisitos actuales (endpoint de
  suscripción, confirmación por email, unsubscribe con un click, validación
  cliente, mensajes claros) describen un flujo nunca implementado. Se
  reemplazan por requisitos de estado diferido: el sitio no expone UI de
  newsletter ni consume endpoints de suscripción, y la documentación no
  declara contratos no implementados. Cuando el newsletter sea prioridad, un
  change nuevo restaurará los requisitos de flujo completo.

## Impact

- **apps/web**: `Footer.astro` (sección de suscripción, 3 modales, script
  cliente), `pages/suscripcion-confirmada.astro` y `pages/unsubscribe.astro`
  (borradas), `components/shared/Unsubscribe.astro` (borrado),
  `tests/validation/e2e/newsletter.test.ts` (borrado), nuevo
  `tests/validation/newsletter-descope.test.ts`.
- **apps/api**: sin cambios de código; solo `apps/api/README.md` (fila del
  endpoint fantasma).
- **Docs**: `docs/api-spec.yml`, `docs/design/design-components.md`,
  `docs/data-model.md` (nota), spec `newsletter-double-optin`.
- **Sin cambios**: API NestJS, base de datos (el enum `subscriber` de Supabase
  queda como está, reservado), flujo `lead-capture`, Turnstile global en
  `MainLayout` (lo sigue usando el formulario de contacto).
- **Reversibilidad**: el descope es un commit revertible; la spec delta
  documenta cómo restaurar el flujo cuando sea prioridad.
