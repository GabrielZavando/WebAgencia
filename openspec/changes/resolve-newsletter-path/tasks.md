# Tasks

## 1. Red — test estructural del descope

- [x] 1.1 Crear `apps/web/tests/validation/newsletter-descope.test.ts` (patrón `anti-drift.test.ts`: lectura de archivos + aserciones) con: (a) cero referencias a `/leads/subscribe` y `/forms/unsubscribe` en `apps/web/src`; (b) `suscripcion-confirmada.astro`, `unsubscribe.astro` y `Unsubscribe.astro` no existen; (c) `tests/validation/e2e/newsletter.test.ts` no existe; (d) `Footer.astro` sin `subscribeForm` ni `subscribeSuccessModal`; (e) `docs/api-spec.yml` y `apps/api/README.md` sin `/leads/subscribe`. Importante: asertar ausencia de archivos en vez de escanear `tests/` buscando los patrones (el propio test los contiene). Verificar: `pnpm -F @webastro/web test:validation:static` **falla (RED)** con las aserciones (a)–(e).

## 2. Green — remoción de la UI fantasma en apps/web

- [x] 2.1 En `Footer.astro`: remover la sección de suscripción (form + honeypot + `formLoadTime` + Turnstile widget + checkbox terms), los 3 modales de newsletter, el script `define:vars` de `__SUBSCRIBE_CONFIG` y el script cliente de suscripción completo; ajustar `grid-template-areas` (quitar área `subscribe`) en los breakpoints; conservar `ModalMessage` (lo usan `diagnostico` y `Contact`), Turnstile global en `MainLayout` y `apiClient`. Verificar: la aserción (d) del test 1.1 queda en verde y `pnpm -F @webastro/web build` compila sin errores.
- [x] 2.2 Eliminar `apps/web/src/pages/suscripcion-confirmada.astro`, `apps/web/src/pages/unsubscribe.astro` y `apps/web/src/components/shared/Unsubscribe.astro`. Verificar: la aserción (b) del test 1.1 queda en verde y `pnpm -F @webastro/web build` genera el sitio SSG sin las rutas (revisar `dist/` sin `suscripcion-confirmada/` ni `unsubscribe/`).
- [x] 2.3 Eliminar `apps/web/tests/validation/e2e/newsletter.test.ts` (los 5 tests mockean una ruta que no existe; mueren junto con el formulario). Verificar: la aserción (c) del test 1.1 queda en verde y `pnpm -F @webastro/web test:validation:static` pasa completo (**GREEN**).

## 3. Docs sin contratos fantasma

- [x] 3.1 Remover de `docs/api-spec.yml` el bloque `/api/v1/leads/subscribe` y de `apps/api/README.md` la fila del endpoint (tabla de endpoints). Verificar: la aserción (e) del test 1.1 queda en verde.
- [x] 3.2 Actualizar `docs/design/design-components.md` (remover la entrada `Unsubscribe.astro`) y agregar nota en `docs/data-model.md` indicando que el status `subscriber` queda reservado para el flujo de newsletter futuro (sin migración de DB). Verificar: `grep -rn "Unsubscribe" docs/design/` sin resultados de componente y la nota visible en `docs/data-model.md`.

## 4. Integración final

- [x] 4.1 Verificación de integración: `pnpm -r test`, `pnpm -r build` y `pnpm -r lint` en verde, y criterio de aceptación del grep: `rg -n "leads/subscribe|forms/unsubscribe" apps/ docs/` sin resultados en código fuente (`apps/web/src`, `apps/api`, `docs/`) — el único archivo con los patrones es el propio test guardián. Verificar: los tres comandos exitosos y el grep sin resultados.
