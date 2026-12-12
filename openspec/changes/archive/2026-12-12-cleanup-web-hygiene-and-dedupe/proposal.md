# Proposal

## Why

La auditoría del 2026-12-08 detectó deuda de higiene en `apps/web` (frontend Astro): dos sistemas de diálogo paralelos con mecánica solapada (`Modal` y `ModalMessage`), imports no utilizados, `console.log` en producción (uno de ellos filtra el payload del formulario de contacto con PII), bloques completos de CSS muerto en `global.css` (legacy del login que hoy vive en `apps/admin`, skeletons de una versión anterior del blog, reglas que no apuntan a ningún markup) y ninguna red de seguridad de tests a nivel de componente: ningún componente `.astro` tiene test de renderizado, por lo que cualquier refactorización interna hoy sería a ciegas.

## What Changes

- **Red de seguridad de renderizado (Container API)**: habilitar tests de renderizado de componentes `.astro` en Vitest (`getViteConfig` de `astro/config` + include `tests/components/*.test.ts` + entorno `node` por archivo para el pipeline SSR del Container API). Se crean tests de caracterización para los componentes compartidos que se tocan en este change (`Header`, `Modal`, `ModalMessage`): pasan en verde hoy, congelan el markup actual y deben seguir pasando tras el refactor.
- **Guardas estructurales anti-regresión (TDD red→green)**: nueva suite `tests/components/hygiene.test.ts` con tres invariantes verificables por análisis estático de fuentes: (1) cero imports sin uso en el frontmatter de `src/components/**`, (2) cero clases CSS muertas en `global.css` (clases definidas sin consumidor en `apps/web/src` ni en tests), (3) cero `console.log` en componentes y scripts. Hoy fallan (RED); la limpieza las vuelve verdes (GREEN) y quedan como guardas permanentes del repo.
- **Limpieza de higiene**: eliminar los imports muertos de `Header.astro` (`Image`, `Logo` — el logo real proviene de `config.logoUrl`), los 3 `console.log` de producción (`Contact.astro` — el que filtra PII, `diagnostico-form.ts`, `metodologia.ts`) y ~280 líneas de CSS muerto en `global.css` (bloque legacy de login, familia skeleton muerta — `.skeleton-container`, `.skeleton` + variante light, `skeleton--*` — preservando las vivas del blog actual, `.overlay`, `.btn-form`, `.phase-quote`/`.phase-guarantee`, `.modal-message__btn` — regla que nunca tuvo markup, el botón real usa `modal-btn` + `btn-cta` —, `.card-animate`, `.form-error`, `.material-symbol-lg`, `.website-url`, `.logo-animate`, `.footer-container`/`.footer-gradient` legacy pre-BEM y 7 tokens `--z-*` huérfanos del bloque `@theme`).
- **Inventario y veredicto de deduplicación**: el inventario completo componente→responsabilidad (26 componentes, ver design.md) confirma que NO existe hoy un par de componentes con responsabilidad idéntica: `Modal` (diálogo de contenido, canal `data-modal`) y `ModalMessage` (diálogo de estado, canal CustomEvents + `window.modalHelpers`) solapan mecánica (~40 líneas de Escape/backdrop/scroll-lock) pero cumplen roles distintos con contratos JS y markup diferentes; fusionarlos crearía un dios-componente con dos plantillas y dos sistemas de script, destruyendo cohesión y arriesgando comportamiento visible sin cobertura e2e del lado `Modal`. La "única fuente de verdad" se garantiza y se congeló con test: exactamente un componente por contrato de diálogo. Los pares `Services`/`ServicesLanding` (home vs catálogo completo) y `Search` (dos usos legítimos) se documentan como solapamiento de sección, no duplicación de responsabilidad.
- **Hallazgos fuera de alcance, documentados**: condición muerta en el `MutationObserver` de `diagnostico.astro` (consulta la clase `active` que `ModalMessage` nunca usa; el redirect-on-close funciona hoy por evaluación siempre-verdadera) e `id="metodologia"` duplicado entre `Workflow.astro` y `MetodologiaCTP.astro` (viven en páginas distintas, sin colisión real). No se tocan: requieren fix de comportamiento con spec propia.

No cambia ningún comportamiento visible: mismo markup renderizado, mismas clases CSS activas, mismos contratos JS (los hooks como `modal-btn` se preservan), sin cambios en contratos HTTP ni modelo de datos.

## Capabilities

### New Capabilities

(ninguna — `skip_specs: true` en `.openspec.yaml`: refactorización interna pura, sin cambios de comportamiento externo ni de contratos)

### Modified Capabilities

(ninguna — no existen requerimientos de spec afectados; no se modifica API ni modelo de datos)

## Impact

- **Código**: `apps/web` únicamente — `vitest.config.ts`, nuevos tests en `tests/components/`, `src/components/shared/Header.astro`, `src/components/landing/Contact.astro`, `src/scripts/diagnostico-form.ts`, `src/scripts/metodologia.ts`, `src/styles/global.css`. Sin cambios en `apps/api`, `apps/admin` ni `docs/`.
- **Tooling**: `apps/web/vitest.config.ts` migra de `defineConfig` a `getViteConfig` (astro/config) — validado con la suite completa verde (146/146 en POC). El script `test:validation:static` referencia `--config vitest.config.ts` por nombre y se mantiene.
- **Dependencias**: ninguna nueva (Container API y `getViteConfig` ya vienen con `astro` 7.4.13).
- **CI**: `test:coverage` de web debe seguir pasando los thresholds 80% (los cambios solo eliminan líneas muertas y agregan tests).
- **Working tree**: se deja listo sin commits (restricción del ticket).
