# Design

## Context

Hoy el newsletter es un flujo fantasma de extremo a extremo: el footer
POSTea a `/api/v1/leads/subscribe` (endpoint que no existe en la API), la
página `/unsubscribe` llama a `/forms/unsubscribe` (tampoco existe, y usa
email en claro en vez de token), y `/suscripcion-confirmada` solo lee
`?status=ok`. Los E2E mockean la ruta fantasma y quedan verdes. La API no
tiene infraestructura de email. Ver `proposal.md` (Why) para el inventario
completo.

La spec `newsletter-double-optin` (5 requisitos) describe el flujo completo
deseado pero nunca implementado.

## Goals / Non-Goals

**Goals:**

- Resolver la decisión de diseño: **implementar vs descopear**.
- Dejar el sitio sin endpoints fantasma ni tests que mientan.
- Que la spec refleje el estado real (diferido) con camino de restauración
  documentado.
- Protección automatizada contra regresión: un test estructural que falle si
  alguien reintroduce referencias a rutas de newsletter inexistentes.

**Non-Goals:**

- No se implementa el doble opt-in (ni backend, ni email, ni tokens).
- No se toca el flujo `lead-capture` (`/leads/contact`): funcional y fuera
  de alcance.
- No se modifica la base de datos ni la API NestJS (código).
- No se migra ningún dato: etapa de desarrollo sin usuarios reales.

## Decisions

### D1: Descopear la UI (decisión de diseño resuelta)

**Decisión: descopear.** Se elimina la UI y todo lo que apunte a rutas
inexistentes; la spec pasa a estado diferido.

**Alternativas consideradas:**

- *Implementar completo*: exige elegir e integrar un proveedor de email
  (dependencia nueva, credenciales, templates de correo) que nadie ha
  priorizado. Infla el cambio con una decisión de infraestructura externa
  no pedida por el negocio. Descartado por ahora.
- *Híbrido backend-first* (endpoints + tokens con stub de email en log):
  deja un flujo no funcional end-to-end (nadie puede clickear un email que
  nunca se envía) y adelanta trabajo de API sin consumidor real. Descartado.
- *Descopear*: honesto (0 endpoints fantasma), pequeño, reversible con git,
  y coherente con `docs/design/brand-brief.md` que ya marca el doble opt-in
  como "(futuro)". **Elegido.**

### D2: Remoción quirúrgica en `Footer.astro`, conservando lo compartido

Se remueve la sección de suscripción, los 3 modales de newsletter
(`subscribeSuccessModal`, `subscribeErrorModal`, `subscribeInfoModal`) y el
script cliente de suscripción (incluido `window.__SUBSCRIBE_CONFIG`), además
de ajustar el grid del footer (área `subscribe`).

**Se conserva** (verificado con grep, lo usan otros flujos):

- `ModalMessage.astro` — usado por `diagnostico.astro` y `Contact.astro`.
- Turnstile global en `MainLayout.astro` — lo usa el formulario de contacto.
- `lib/api-client.ts` — usado por `blog-fetch.ts` y `diagnostico-form.ts`.

### D3: Borrado de páginas y componente huérfanos

Se eliminan `pages/suscripcion-confirmada.astro`, `pages/unsubscribe.astro`
y `components/shared/Unsubscribe.astro`. Nada las linkea, no están en el
sitemap y no existen emails enviados que apunten a ellas (nunca hubo servicio
de email). En SSG estático, la remoción produce 404 vía `404.astro`.

### D4: Test estructural como red-first (TDD)

TDD para un descope = el test rojo afirma el estado deseado mientras el
código fantasma aún existe. Se crea
`apps/web/tests/validation/newsletter-descope.test.ts` siguiendo el patrón
de `anti-drift.test.ts` (lectura de archivos + aserciones estructurales):

- cero referencias a `/leads/subscribe` y `/forms/unsubscribe` en
  `apps/web/src` y `apps/web/tests`;
- `suscripcion-confirmada.astro`, `unsubscribe.astro` y
  `Unsubscribe.astro` no existen;
- `Footer.astro` sin `subscribeForm` ni modales de suscripción;
- `docs/api-spec.yml` y `apps/api/README.md` sin `/leads/subscribe`.

En rojo hoy; en verde tras la remoción. Los 5 E2E de `newsletter.test.ts`
se borran: testean con mocks un formulario que dejará de existir — su
"verde" actual es mentira estructural, no comportamiento a conservar.

### D5: Docs espejo del estado real

- `docs/api-spec.yml`: se remueve el path `/api/v1/leads/subscribe`
  (documentaba un contrato nunca implementado, con un body que ni coincidía
  con lo que enviaba el footer).
- `apps/api/README.md`: se elimina la fila del endpoint fantasma.
- `docs/design/design-components.md`: se remueve la entrada de
  `Unsubscribe.astro`.
- `docs/data-model.md`: nota de que el status `subscriber` queda reservado
  para el flujo futuro. **Sin migración de DB**: el enum de Supabase se
  conserva tal cual.

## Risks / Trade-offs

- [Visitantes pierden la opción de suscribirse] → Decisión de negocio
  explícita; reversible con `git revert`; la restauración queda documentada
  en la spec delta (Reason/Migration).
- [Hueco de layout en el footer al quitar el área `subscribe`] → Ajustar
  `grid-template-areas` en los breakpoints; verificar visualmente el footer
  en desktop y mobile.
- [Links entrantes a `/unsubscribe` o `/suscripcion-confirmada`] → No hay
  emails enviados jamás (nunca existió servicio de email), no hay usuarios
  reales: el riesgo es nulo en la práctica; `404.astro` cubre cualquier hit
  residual.
- [El test estructural puede evitarse con renaming] → Aceptado: es
  protección anti-regresión, no auditoría de seguridad; el criterio de
  aceptación del grep sigue siendo verificable manualmente.

## Migration Plan

1. Deploy del sitio estático (Coolify) — sin pasos de datos ni API.
2. Rollback: `git revert` del commit; ninguna acción de base de datos.

## Open Questions

Ninguna — la decisión central quedó resuelta (D1). La elección futura de
proveedor de email solo aplica cuando un change nuevo restaure los
requisitos removidos.
