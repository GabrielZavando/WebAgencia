# Design

## Context

Estado actual verificado por inspección directa del código (2026-12-12):

- `apps/web/src/components/` tiene 26 componentes `.astro` en 3 carpetas (`shared/`, `landing/`, `metodologia/`), todos importados por al menos una página o componente (cero huérfanos).
- Suite web: 145 tests unitarios Vitest verdes (jsdom) + 13 tests de validación estructural en `tests/validation/`. Ningún test renderiza componentes `.astro`; la configuración actual de Vitest (`defineConfig` + plugin react, sin plugin de Astro) compila los `.astro` como stub de cliente ("Astro components cannot be used in the browser").
- CI (`.github/workflows/ci.yml`): `pnpm -r --if-present lint` (solo api tiene lint) → `test:coverage` con floors 80%. Web no tiene ESLint: los criterios de higiene del ticket se hacen cumplir con tests estructurales, patrón ya establecido en `tests/validation/anti-drift.test.ts`.
- `global.css`: 2.868 líneas. Los selectores "duplicados" detectados (`.banner` ×3, `.pipeline-arrow` ×3) son variantes dentro de media queries o temas — legítimos, NO redundancia. La redundancia real son clases sin consumidor.
- `tests/validation/e2e/contact.test.ts` cubre apertura de `ModalMessage` (error y success) vía el formulario de contacto. `Modal.astro` (servicios) no tiene cobertura e2e.

Inventario de duplicación/solapamiento (verificado con grep de imports y lectura de cada archivo):

| Par candidatos | Veredicto | Evidencia |
|---|---|---|
| `Modal.astro` vs `ModalMessage.astro` | **Solapan mecánica, NO responsabilidad** | `Modal`: diálogo de contenido (detalles de servicio), abre vía botones `[data-modal]` + handlers `onclick`, clases `.modal`/`.active`, sin gestión de foco. `ModalMessage`: diálogo de estado (success/error/info), abre vía CustomEvents + `window.modalHelpers`, clases `.modal-message`/`.open`, con gestión de foco y auto-close 10s. Mecánica común: Escape, click-outside, scroll-lock, botón cerrar (~40 líneas similares pero no idénticas). |
| `Services.astro` vs `ServicesLanding.astro` | **Solapamiento de sección, NO duplicación** | Ambos renderizan `<section id="servicios" class="services">` con header + grid de `ServiceCard`, pero contenido y propósito distintos: `ServicesLanding` (home, 2 cards teaser + CTA diagnóstico, contenido hardcodeado) vs `Services` (catálogo completo desde `services.json` + modales de detalle). Unificarlos exigiría parametrizar contenido/fuentes/modales en un solo componente: peor cohesión y riesgo de markup. |
| `Search.astro` (2 usos) | **Reutilización legítima** | Mismo componente en `blog/index.astro` (dentro de Banner, intercepta submit) y `blog/[...slug].astro` (outlined, submit clásico). Es el patrón correcto, no deuda. |
| `Banner.astro` (5 usos) | **Reutilización legítima** | Única fuente del hero; slots por página. |
| Botones | **No existen componentes de botón** | Los botones son clases CSS (`.btn-cta`, `.btn-cta__border`, etc.) con una única definición en `global.css`. Sin duplicación a nivel componente. |
| Wrappers de layout | **Sin duplicación** | `MainLayout` es la única página-esqueleto; `Head`, `Schema`, `Header`, `Footer` tienen cada uno un único consumidor responsivo (`MainLayout`) y una sola responsabilidad. |

Hallazgos de higiene confirmados (RED actual de las guardas):

1. `Header.astro`: imports `Image` (astro:assets) y `Logo` (logo-medium.png) sin uso — el logo renderiza desde `config.logoUrl`; ~11 líneas en blanco al final.
2. `console.log` en producción: `Contact.astro:529` (filtra payload con nombre/email/mensaje = PII, viola estándar de seguridad), `diagnostico-form.ts:514` (template literal sin interpolación), `metodologia.ts:2` (debug de inicialización).
3. CSS muerto en `global.css` (31 clases + 7 tokens, sin consumidor en `apps/web/src` ni tests): bloque legacy de login completo (`login-form` … `login-checkbox-label`, `login-success-check`, `.website-url`, `.logo-animate`, `.card-animate`, `.form-error`) — el login vive hoy en `apps/admin` con sus propios estilos; `.btn-form` (+variantes `:hover/:active/.loading` y un comentario que lo referencia); familia skeleton muerta: `.skeleton-container`, `.skeleton` (+variante `[data-theme="light"] .skeleton`) y variantes `.skeleton--row/--text/--card/--avatar` (el blog actual usa `skeleton-card`/`skeleton-image`/`skeleton-line`, distintas; `@keyframes loading` SE CONSERVA porque `.skeleton-image`/`.skeleton-line` vivas la usan); `.overlay` (+`.overlay.active`); `.modal-message__btn` (+`:hover`) — regla que nunca tuvo markup: el botón real usa `modal-btn` + `btn-cta`; `.phase-quote`, `.phase-guarantee` (+`strong`); `.material-symbol-lg`; `.footer-container` y `.footer-gradient` (legacy pre-BEM: el Footer actual usa `footer__container`); y 7 tokens z-* huérfanos del bloque `@theme` (`--z-behind`, `--z-dropdown`, `--z-sticky`, `--z-overlay`, `--z-modal`, `--z-popover`, `--z-tooltip`) — de la escala de 13, solo 6 tienen consumidor `var(--z-*)`. Los tokens `--z-*` no corresponden a ningún namespace de Tailwind 4 (las utilidades `z-*` usan escala hardcodeada), por lo que son propiedades inertes y removibles; los demás namespaces de `@theme` (colores, spacing, tipografía) NO se auditan ni tocan porque respaldan utilidades generadas. NOTA sobre composición dinámica: `banner--full/--half` y `align-center/--end` se construyen vía template literals (`banner--${size}`, `align-${align}`) — la guarda resuelve prefijos dinámicos desde atributos `class` para no reportarlos como muertos. NOTA sobre matching exacto: la guarda usa tokens exactos (sin subcadenas con guion), por lo que `.skeleton` no se mantiene viva por la existencia de `skeleton-card`; el propio archivo de la guarda evita escribir tokens de candidatas muertas en sus comentarios porque él mismo es escaneado como consumidor.

Estado de los JS hooks: la clase `modal-btn` del botón "Entendido" NO es CSS muerto — es hook de comportamiento (`target.classList.contains('modal-btn')` en el script de `ModalMessage`). Se preserva. Igual que las clases de estado toggled por JS (`active`, `open`, `animate`, `visible`, `warning`, `error`, `loading`).

## Goals / Non-Goals

**Goals:**

- Habilitar tests de renderizado de componentes `.astro` (Container API) como red de seguridad permanente del repo.
- Congelar el markup actual de los componentes compartidos que se tocan (`Header`, `Modal`, `ModalMessage`) con tests de caracterización.
- Instaurar guardas estructurales que hagan fallar el pipeline si reaparecen imports sin uso, CSS muerto o `console.log` en producción.
- Eliminar el código muerto confirmado sin alterar un solo byte del output renderizado vivo.

**Non-Goals:**

- Fusionar `Modal` + `ModalMessage` en un único componente (ver Decisión D1).
- Renombrar/mover componentes entre carpetas (`landing/` contiene componentes usados también por la página `servicios`; es churn cosmético sin beneficio de comportamiento).
- Corregir el `MutationObserver` de `diagnostico.astro` ni el `id="metodologia"` duplicado (hallazgos fuera de alcance, documentados en proposal).
- Corregir el test e2e `contact.test.ts` 6.2 ("Botón deshabilitado con indicador de carga durante envío"): falla de forma PRE-EXISTENTE — verificado ejecutándolo contra `Contact.astro` prístino (sin los cambios de este change) — porque llena `#message` con 'Test message' (12 caracteres) y el anti-spam del formulario (`MIN_MESSAGE_LENGTH: 20`, agregado en un change anterior) aborta el envío con modal de error antes de que el botón entre en estado loading. Requiere fix con spec propia (alargar el mensaje del test o revisar el umbral); los otros 4 tests de contacto pasan.
- Migrar BEM→Tailwind (lo cubre `tailwind-bem-migration` como línea independiente; aquí solo se remueve CSS muerto).
- Añadir ESLint a web (las guardas estructurales cubren el criterio del ticket con el patrón ya establecido del repo).

## Decisions

### D1 — Mantener `Modal` y `ModalMessage` como componentes separados

**Alternativas consideradas:**
- (a) Fusionar en un `Dialog.astro` con `variant: 'content' | 'message'`.
- (b) Extraer solo la mecánica común (Escape/backdrop/scroll-lock) a un módulo TS compartido.
- (c) Mantener ambos, documentar la distinción y congelarla con test.

**Decisión: (c).**
- (a) produce un dios-componente: dos plantillas, dos sistemas de script (`onclick` + `data-modal` vs CustomEvents + `modalHelpers` con foco gestionado), dos sistemas CSS (`.modal`/`.active` vs `.modal-message`/`.open`). Cualquier error de fusión cambia markup o timing de scripts visible para el usuario, y `Modal.astro` no tiene cobertura e2e — se refactorizaría a ciegas, exactamente lo que este change existe para evitar.
- (b) exige reescribir el wiring cliente de ambos (incluido el script `is:inline` de `ModalMessage`, cuya migración a script bundleado cambia el timing de ejecución) para ahorrar ~40 líneas.
- (c) es la única opción con riesgo cero de comportamiento y deja el inventario como fuente de verdad: un componente por contrato de diálogo. La guarda D4 congela el contrato para que no pueda introducirse un tercer sistema paralelo.
- La percepción de "duplicación" queda resuelta como responsabilidad, no como mecánica: mecánica similar entre componentes con roles distintos es aceptable en un SSG sin framework de UI.

### D2 — Container API de Astro como mecanismo de tests de render

`// @vitest-environment node` + `experimental_AstroContainer.create()` + `renderToString(Component, { props })`. POC verificado en este repo: con jsdom el pipeline de Vitest compila los `.astro` como stub de cliente y el Container falla con `NoMatchingRenderer`; con entorno `node` el pipeline SSR compila el componente real y renderiza. El `vitest.config.ts` migra a `getViteConfig` de `astro/config` (inyecta el plugin de Astro; conservamos plugin react, alias `@`, jsdom global, thresholds de coverage). Validado con la suite completa: 146/146 verdes. Los tests de caracterización asserts sobre el string HTML (id, roles ARIA, textos, estructura de clases) en vez de snapshots de archivo — snapshots completos de HTML son quebradizos con atributos generados.

### D3 — TDD: caracterización (verde) + guardas (rojo→verde)

El ticket exige "test de renderizado básico antes de refactorizar". Matiz TDD: los tests de caracterización de componentes EXISTENTES nacen verdes (congelan comportamiento, no lo cambian) — su rol es la red que debe seguir verde tras el refactor. El ciclo red→green se aplica donde el test expresa el estado final deseado: las guardas de higiene fallan hoy (Header tiene imports muertos, `global.css` tiene 28 clases muertas, hay 3 `console.log`) y cada fix las vuelve verdes. Ambas clases de test viven en `tests/components/` y quedan permanentes.

### D4 — Guardas estructurales (análisis estático de fuentes)

Suite `tests/components/hygiene.test.ts` con tres invariantes, cada una independiente y con mensajes accionables:
1. **no-unused-frontmatter-imports**: parsea el frontmatter de cada `src/components/**/*.astro`, extrae los identificadores importados y verifica su uso en frontmatter o template. Falsos positivos controlados: imports usados solo en frontmatter (`servicesData`, `menuData`, `getSystemConfig`) se verifican contra el archivo completo, no solo el body.
2. **no-dead-css-classes**: extrae clases de `global.css` y verifica consumidor en `apps/web/src` + `tests/` (markup, scripts, data). Allowlist explícita para clases de estado toggled por JS (`active`, `open`, `animate`, etc.) — aunque hoy ya aparecen en los strings de los scripts, la allowlist las hace robustas a renombres de string. Además, regla acotada para tokens: los `--z-*` del bloque `@theme` sin consumidor `var(--z-*)` en `src` se reportan como huérfanos; el resto de los namespaces de `@theme` se excluye (respaldan utilidades Tailwind generadas).
3. **no-console-in-production-code**: `src/components/**` + `src/scripts/**` sin `console.log` (se permite `console.warn/error` — son señales legítimas).
Umbral: la prueba falla nombrando archivo y símbolo exactos.

### D5 — Remoción quirúrgica de CSS muerto, no reescritura

Se eliminan solo los rangos verificados línea a línea (login legacy 2631–2850 aprox, `skeleton--*` 1824–1853, `.overlay` 1913–1930, `.btn-form` 838–890, `.modal-message__btn` 2065–2086, `.phase-quote`/`.phase-guarantee` 2583–2610, `.material-symbol-lg`, `.website-url`, `.logo-animate`, `.card-animate`, `.form-error` dentro del bloque login, y los 7 tokens `--z-*` huérfanos del bloque `@theme`). Criterio de seguridad: una clase o token se elimina solo si grep confirmó cero consumidores en `apps/web/src` y `apps/web/tests`; las clases vivas colindantes (`skeleton-card`, `skeleton-line`, `modal`, `modal-message`) y los tokens z con consumidor (`--z-background`, `--z-base`, `--z-content`, `--z-header`, `--z-nav-mobile`, `--z-nav-toggle`) no se tocan. El botón "Entendido" conserva la clase `modal-btn` (hook JS) y su estilo real (`btn-cta`).

## Risks / Trade-offs

- [Migrar `vitest.config.ts` a `getViteConfig` cambia el pipeline de transformación] → Suite completa ejecutada bajo el config nuevo como condición de la tarea (los 145 existentes + caracterización deben pasar); se conservó plugin react y alias verificados por tests existentes.
- [El entorno por-archivo `node` podría confundir a futuros tests que asumen jsdom global] → El docblock `// @vitest-environment node` es explícito y local al archivo de container; comentario en el test lo justifica.
- [Remover CSS podría romper un consumidor no descubierto] → Doble verificación: grep de consumidor + build SSG + los tests de validación estática (`css-cascade-layers`, `hostinger-compat`, `ssg-build`) + comparación: el CSS muerto por definición no está en el output de ninguna página renderizada.
- [La detección de imports sin uso por parsing casero puede tener falsos positivos] → La verificación se hace contra el archivo completo (frontmatter + template), el parser se prueba con los casos reales del repo y los mensajes de fallo nombran archivo + símbolo.
- [Characterization tests pueden ser demasiado frágiles] → Se aserten contratos estables (ids, roles, clases estructurales, textos), no el HTML completo byte a byte.

## Migration Plan

1. Tooling: migrar `vitest.config.ts` a `getViteConfig` + include `tests/components/*.test.ts` → suite existente verde.
2. Red: tests de caracterización (verdes al nacer, congelan markup) + guardas de higiene (ROJO).
3. Green: limpieza quirúrgica (imports, console.log, CSS muerto) hasta que todas las guardas pasen.
4. Validación completa: `pnpm -r build`, `pnpm -r test`, `pnpm -r --if-present lint`, `openspec validate --all --strict`, y test de validación estática de web.

**Rollback**: cada paso es un commit-unit independiente; revertir el commit de limpieza restaura el estado previo sin tocar tooling (las guardas volverían a ROJO, señalando exactamente qué se restauró).

## Open Questions

(ninguna que afecte la estructura del change)
