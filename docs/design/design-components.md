# Design Components — WebAgenciaAstro

> Catálogo de componentes UI con contratos de props, estados y casos de uso. Fuente de verdad para componentes existentes y guía para nuevos.

## Cómo usar este catálogo

- **Antes de crear un componente nuevo**: verificar si ya existe aquí.
- **Al usar un componente existente**: seguir el contrato de props documentado.
- **Al modificar un componente**: actualizar esta documentación inmediatamente.
- **Para añadir un componente**: proponer vía `/opsx:propose`.

---

## Componentes compartidos (`src/components/shared/`)

### `Header.astro`

**Propósito**: Navegación principal fija del sitio con fondo oscuro fijo, menú de cinco ítems centrado en el viewport y CTA de diagnóstico.

**Props**:
- `config: SystemConfig` — Configuración pública que proporciona el nombre y la URL del logo existente.
- `alwaysScrolled: boolean` — Prop legacy opcional, conservada por compatibilidad; el Header es siempre oscuro y fijo.

**Navegación**:
- Todas las páginas públicas usan el menú objetivo de `src/data/menu.json`: Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog` y Contacto `/contacto` (5 ítems).
- FAQ no se renderiza en el menú del Header; la sección `#faq` de Home y el ancla `/#faq` siguen disponibles.
- El menú se centra matemáticamente en el viewport (grid de 3 columnas `1fr auto 1fr`) independientemente del logo y del CTA.
- El CTA `Sesión de diagnóstico` enlaza a `/contacto`.
- El Header mantiene breakpoint de escritorio en `1200px`; bajo ese ancho usa menú móvil con hamburguesa que incluye los 5 enlaces y el CTA.
- Al navegar con Astro View Transitions, los estados activos y el scroll-spy (`/`, `#metodo`, `#planes`) se actualizan de forma idempotente sin duplicar listeners.
- El markup y asset del logo permanecen compartidos e inalterados.
- No renderiza ningún control de cambio de tema.

**Estados**:
- `active` — Enlace de navegación activo según ruta o sección visible (scroll-spy en Home).
- `active` en `.nav` — Menú móvil abierto.
- `menu-active` — Clase en `body` mientras el menú móvil está abierto.

**Estilos**:
- Superficie fija `--color-header-bg` con borde inferior `--color-header-divider`.
- Enlaces Montserrat `--text-sm`, CTA pill con `--color-cta` y `--radius-full`.
- Implementado con Tailwind utility-first y constantes tipadas en `src/styles/class-names.ts`.

**Casos de uso**:
- ✅ Página principal, todas las páginas públicas.
- ✅ Menú móvil con hamburguesa.

**No usar para**:
- ❌ Páginas de login (usar `LoginForm` en `/login`).
- ❌ Mensajes de estado (usar `ModalMessage.astro`).

**A11y**:
- `<nav aria-label="Navegación principal">` identifica la navegación.
- El botón hamburguesa expone `aria-label="Abrir menú"`, `aria-expanded` y `aria-controls`.
- Los enlaces y el CTA mantienen foco visible y los enlaces de Home conducen a secciones existentes.

---

### `Footer.astro`

**Propósito**: Footer del sitio con navegación, enlaces legales y redes sociales.

**Props**:
- `config: SystemConfig` — Configuración pública con nombre, teléfono, email y URLs sociales.

**Navegación**:
- La lista de navegación consume el mismo `menuItems` de `src/data/menu.json` que el Header y renderiza exactamente los mismos 5 ítems: Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog` y Contacto `/contacto`.
- FAQ no se renderiza en el Footer.
- La estructura visual del Footer se mantiene sin cambios.

**Estados**:
- Fondo oscuro fijo (`--color-dark`) con texto blanco.

**Casos de uso**:
- ✅ Todas las páginas públicas.

**A11y**:
- `<footer>` actúa como landmark de contenido.
- Los enlaces sociales exponen `aria-label` y `title` con el nombre de la red.
- El enlace de Política de privacidad mantiene foco visible.

---

### `ModalMessage.astro`

**Propósito**: Modal para mensajes de éxito/error tras envío de formulario.

**Props**:
- `type: "success" | "error" | "info"` — Tipo de mensaje.
- `title: string` — Título.
- `message: string` — Cuerpo del mensaje.
- `onClose: () => void` — Callback al cerrar.

**Estados**:
- `success` — Verde, icono check.
- `error` — Rojo, icono warning.
- `info` — Violeta, icono info.

**Casos de uso**:
- ✅ Confirmación de envío de formulario de contacto.
- ✅ Mensajes de error tras validación fallida.

**A11y**:
- `role="alert"` en el mensaje.
- `aria-live="polite"` para anunciar automáticamente.

---

### `Search.astro`

**Propósito**: Buscador del blog con dos variantes visuales: `default`/`outlined` (artículo) y `pill` (banner del índice de Blog).

**Props**:
- `placeholder?: string` — Texto de placeholder (default `"Buscar artículos..."`).
- `actionUrl?: string` — URL del formulario GET (default `/blog`).
- `outlined?: boolean` — Variante transparente sobre fondo oscuro para artículos.
- `variant?: 'default' | 'pill'` — Variante visual (default `'default'`).

**Variantes y estados**:
- `default` / `outlined` — Marcado y estilos existentes; el botón `Buscar` muestra solo texto.
- `pill` — Contenedor pill `--color-search-bg` con borde `--color-search-border` y glow `--shadow-search-glow`; botón pill `--color-cta`; icono de lupa dentro del botón `Buscar` (nunca dentro del input).
- `idle` — Input vacío.
- `filtering` — En `/blog` filtra cards por título/categoría y sincroniza `q` en la URL; soporta `?category=`.
- `empty` — Muestra `#noResultsMsg` cuando no hay coincidencias.

**Comportamiento**:
- El formulario mantiene `action="/blog"`, `method="GET"`, input `name="q"`, y las clases hook `.global-search-form` / `.global-search-input`.
- En `/blog` los cards se insertan en runtime; el filtro consulta los `.post-card` presentes al momento de filtrar (soporta carga asíncrona y `?q=`/`?category=` iniciales).
- En artículos, el submit navega a `/blog?q=...` sin alterar el marcado del buscador `outlined`.

**Casos de uso**:
- ✅ Banner del índice `/blog` (`variant="pill"`).
- ✅ Buscador del detalle de artículo (`outlined`).

**A11y**:
- En `pill`, el formulario expone `role="search"` y `aria-label="Buscar artículos"`; el input tiene `aria-label="Buscar en el blog"`.
- El icono de lupa es decorativo (`aria-hidden="true"`).
- Foco visible en input y botón; envío con teclado Enter.

---

### `ErrorPage.astro`

**Propósito**: Página de error genérica (404, 500, etc.).

**Props**:
- `statusCode: number` — Código de estado.
- `title: string` — Título del error.
- `message: string` — Mensaje al usuario.
- `backUrl: string` — URL para volver (default: `/`).

**Estados**:
- `404` — Página no encontrada.
- `500` — Error del servidor.
- `default` — Error genérico.

**Casos de uso**:
- ✅ Página 404 (`src/pages/404.astro`).
- ✅ Errores de API capturados en UI.

**A11y**:
- `role="alert"` en el mensaje de error.
- `aria-live="assertive"` para errores críticos.

---

### `Schema.astro`

**Propósito**: Inyectar JSON-LD para SEO (Schema.org).

**Props**:
- `type: "Organization" | "Person" | "WebSite" | "Blog"` — Tipo de schema.
- `data: object` — Datos del schema.

**Casos de uso**:
- ✅ `<Head>` de páginas principales.
- ✅ SEO de marca, blog y contacto; la navegación JSON-LD se deriva de `src/data/menu.json`.

**No usar para**:
- ❌ Contenido dinámico no estructurado.

---

### `PrivacyPolicy.astro`

**Propósito**: Página de política de privacidad.

**Props**:
- `companyName: string` — Nombre de la empresa.
- `contactEmail: string` — Email de contacto.
- `lastUpdated: string` — Fecha de última actualización.

**Casos de uso**:
- ✅ Página `/privacy-policy`.

---

### `Head.astro`

**Propósito**: Componente `<head>` con metadatos comunes.

**Props**:
- `title: string` — Título de la página.
- `description: string` — Meta description.
- `faviconUrl?: string` — URL del favicon.
- `forcedTheme?: 'light' | 'dark'` — Tema forzado.
- `ogTitle?: string`, `ogDescription?: string`, `ogImage?: string` — Metadatos Open Graph.
- `includeOgUrl?: boolean` — Emite `og:url` con la URL canónica; solo Home lo activa.

**Casos de uso**:
- ✅ `<Head>` de todas las páginas.

---

## Componentes de Blog (`src/components/blog/`)

### `BlogBanner.astro`

**Propósito**: Banner compacto del índice `/blog` con el título de la bitácora y el buscador pill.

**Props**: Ninguna. El contenido es fijo y se renderiza en build.

**Estructura**:
- `<section id="blog-banner">` con fondo plano `bg-banner-bg` (`#24053D`), sin imagen de fondo ni altura `70vh`.
- `<h1 id="blog-banner-title" class="blog-page-title fade-in">Bitácora para negocios que nunca cierran.</h1>` con el énfasis `nunca cierran.` en `--color-home-neon-pink`.
- Sin subtítulo.
- `<Search variant="pill" placeholder="Busca por tema, rubro o palabra clave…" />`.

**Estados**:
- `fade-in` / `animate` — Revelado compartido con el resto del sitio; respeta `prefers-reduced-motion`.

**Casos de uso**:
- ✅ Únicamente `src/pages/blog/index.astro`.

**No usar para**:
- ❌ Detalle de artículo (`/blog/[slug]`), que mantiene `Banner.astro` con imagen de portada default/cover.

**A11y**:
- `aria-labelledby="blog-banner-title"` en la sección.
- Un único `<h1>` de contenido por página (el logo del Header queda fuera del conteo).

---

### `LatestArticle.astro`

**Propósito**: Sección destacada que muestra el artículo publicado más reciente debajo de `BlogBanner` en `/blog`, según `reference/blog-section.png`.

**Props**: Ninguna. El componente se hidrata desde los eventos del listado (`blog:posts-loaded`, `blog:posts-failed`, `blog:filters-changed`) y el atributo `data-banner-src` con la portada fallback (`banner-blog.jpg`). `publishedAt` se ordena descendente mediante `selectLatestPost` (`src/scripts/blog-latest.ts`); el artículo seleccionado se excluye del grid principal.

**Estructura**:
- `<section id="latest-article">` con título accesible `sr-only` y skeleton `#latestArticleSkeleton`.
- Tarjeta `#latestArticleCard`: imagen de portada (o `banner-blog.jpg` como fallback), badge de categoría (omitido si no hay categoría), fecha corta (`20 dic 2026`), título `<h2>` enlazado, excerpt y CTA pill `Leer artículo`.
- `#latest-article` usa tokens existentes: `bg-search-bg`, borde `border-home-royal-violet`, texto `text-white`/`text-white/75`, badge `text-home-aquamarine` y CTA `bg-cta`.

**Estados**:
- Cargando: skeleton visible dentro de la sección.
- Con datos: tarjeta reemplaza al skeleton; apilada en móvil y en dos columnas (`lg:grid-cols-2`) en escritorio.
- Filtros activos (`q` o `category`): sección oculta; al limpiar filtros se restaura.
- Vacío/error: sección oculta; el listado mantiene sus estados existentes.

**Casos de uso**:
- ✅ Únicamente `src/pages/blog/index.astro`, debajo de `BlogBanner`.

**No usar para**:
- ❌ Detalle de artículo (`/blog/[slug]`), que mantiene su banner y contenido propios.

**A11y**:
- Título de la tarjeta en `<h2>`; se conserva un único `<h1>` de contenido en la página.
- Enlaces enfocables con foco visible y contraste WCAG AA; imagen con `alt` del título y sin `loading="lazy"` por estar sobre el pliegue.
- `prefers-reduced-motion` respetado por el comportamiento compartido de revelado.

---

### Listado del índice `/blog` (`src/pages/blog/index.astro`)

**Propósito**: Galería de artículos recientes debajo de `LatestArticle`, con superficie fija oscura (`bg-dark`, texto blanco) independiente de `data-theme`, según `reference/blog-lista.png`.

**Estructura**:
- Contenedor `#blog-listing` con `flex-1 bg-dark text-white`.
- Fila de encabezado con `<h2>Artículos recientes</h2>` a la izquierda y contador `#blogCount` a la derecha (`N artículos` / `1 artículo`), también en `text-home-aquamarine`; el contador refleja solo las tarjetas del grid (excluye el destacado) y se oculta durante carga/error/vacío.
- Grid `#postsGrid.posts-grid` mobile-first: 1 columna (`<768px`), 2 columnas (`md`), 3 columnas (`min-[1200px]`).
- Tarjetas runtime generadas por `renderPostCard()` (`src/scripts/blog-listing.ts`): `bg-search-bg`, borde `border-search-border`, `rounded-md` (`--radius-md`), portada `aspect-video`, fila meta con badge de categoría (paleta determinística `home-aquamarine` o `home-royal-violet` según el nombre), autor `Gabriel Zavando` y fecha corta `<time>` (`formatShortArticleDate`), título `<h3>` blanco, excerpt `text-white/75` y CTA pill `Leer artículo` de ancho completo en `bg-cta`.

**Estados**:
- Cargando: skeletons oscuros (`.skeleton-card`) con las mismas dimensiones de tarjeta.
- Vacío/error: mensajes compartidos `.blog-empty-message` / `.blog-error-message`; el contador permanece oculto.
- Filtros `q` / `category`: aplicados por `Search.astro` sin cambios; se preservan los hooks `.post-card`, `data-title`, `data-category`, `.post-card__title a`, `.post-card__meta`, `.post-card__image`, `.post-card__category`, `.post-card__excerpt` y `.post-card__cta`.
- El contador no se recalcula al filtrar tarjetas.

**A11y**:
- Un único `<h1>` de contenido (banner); el resto usa `<h2>`/`<h3>`.
- Contraste WCAG AA en títulos, excerpt, meta, badges y CTA; foco visible en enlaces; `motion-reduce:transition-none` en tarjetas.

---

### `BlogCta.astro`

**Propósito**: Tarjeta CTA de cierre debajo del grid del índice `/blog`, con retrato circular de Gabriel Zavando y enlace a la página de contacto.

**Props**: Ninguna. Contenido estático renderizado en build.

**Estructura**:
- `<section id="blog-cta" aria-labelledby="blog-cta-title">` con contenedor centrado `max-w-6xl`.
- Tarjeta `#blogCtaCard`: `bg-banner-bg`, `border-search-border`, `rounded-md`; columna en móvil y fila (`md:flex-row`) en escritorio.
- Retrato circular con `astro:assets` `<Image>` sobre `src/assets/img/gabriel.jpeg` (192×192 de salida, `aspect-square object-cover`, `rounded-full`, anillo `ring-2 ring-home-aquamarine`).
- Eyebrow `VALPARAÍSO · CHILE` en `text-home-aquamarine` mayúsculas.
- `<h2 id="blog-cta-title">¿Conversamos sobre tu WhatsApp en 20 minutos?</h2>` blanco.
- Enlace pill `Agendar Sesión de Diagnóstico` con `bg-cta` destino `/contacto` (consistente con Header y ClosingCTA).

**Estados**:
- Estático; siempre visible debajo del grid (también con filtros activos).
- Responsive: apilado sin desborde horizontal en 320/375px; botón de ancho completo en móvil.

**Casos de uso**:
- ✅ Únicamente `src/pages/blog/index.astro`, después de la sección del listado.

**A11y**:
- Sección etiquetada por el `<h2>` del titular; no introduce un segundo `<h1>`.
- Imagen con `alt="Gabriel Zavando en Valparaíso"` y dimensiones explícitas (sin CLS); foco visible y contraste AA en texto y botón.

---

## Componentes de landing (`src/components/landing/`)

### `Banner.astro`

**Propósito**: Banner hero compartido del detalle de artículo y contenido con overlay gradiente.

**Props**:
- `image?: ImageMetadata | string` — Imagen de fondo (default: asset del banner del blog).
- `size?: 'full' | 'half'` — Altura del banner (default `'full'`).
- `align?: 'center' | 'end'` — Alineación vertical del contenido (default `'center'`).

**Estados**:
- `with-image` — Con imagen de fondo y overlay.
- `half` — Variante `70vh` usada por el detalle de artículo.

**Slot**:
- Contenido proyectado (título/subtítulo/búsqueda o skeleton del detalle); sin slot usa el copy y CTA por defecto.

**Casos de uso**:
- ✅ Detalle de artículo `/blog/[slug]` (portada resuelta o banner por defecto).
- ❌ Índice `/blog` (usa `BlogBanner.astro`).

**A11y**:
- `aria-label="Hero banner"`.
- Contraste del texto sobre overlay.

---

### `HomeHero.astro`

**Propósito**: Hero de la página principal con una demostración estática de conversación de la Recepcionista IA para WhatsApp.

**Props**: Ninguna. El enlace de WhatsApp se genera desde el teléfono de `companyConfig`.

**Estructura**:
- Título y descripción de la propuesta.
- Acciones de WhatsApp y sesión de diagnóstico.
- Conversación de ejemplo y tarjetas laterales de valor.

**A11y**:
- Región identificada por el título `home-hero-title`.
- Iconos decorativos ocultos a tecnologías de asistencia y enlace de WhatsApp con nombre accesible.

---

### `ProblemReport.astro`

**Propósito**: Explicar el costo de no responder fuera de horario y mostrar un ejemplo del Reporte de la Mañana.

**Props**: Ninguna. El contenido es estático y se renderiza durante el build.

**Estructura**:
- Problema comercial con dos consecuencias concretas.
- Tarjeta de reporte con métricas y ejemplos de seguimiento.

**A11y**:
- Región identificada por su encabezado.
- Métricas agrupadas en una lista descriptiva y los iconos decorativos marcados como ocultos.

---

### `Method.astro`

**Propósito**: Mostrar el proceso de implementación de la Recepcionista IA en cuatro pasos.

**Props**: Ninguna. Los cuatro pasos son contenido estático del sitio.

**Estructura**:
- Lista ordenada de diagnóstico, arquitectura, implementación y transferencia.
- Cada paso muestra su número, título y descripción.

**A11y**:
- Región identificada por su encabezado y pasos agrupados en una lista ordenada.
- Los iconos son decorativos y se ocultan a tecnologías de asistencia.

---

### `Sovereignty.astro`

**Propósito**: Comparar la propiedad de la Recepcionista IA con un arriendo tradicional y presentar las tres garantías del servicio.

**Props**: Ninguna. La comparación y las garantías son contenido estático.

**Estructura**:
- Comparación entre propiedad del cliente y arriendo tradicional.
- Tres tarjetas de garantía: acuerdo firmado, 50 pruebas y marcha blanca.

**A11y**:
- Región identificada por su encabezado y contenido organizado en listas semánticas.
- Los iconos son decorativos y se ocultan a tecnologías de asistencia.

---

### `Faq.astro`

**Propósito**: Responder dudas comunes antes de iniciar la implementación.

**Props**: Ninguna. Las respuestas son contenido estático del sitio.

**Estados**:
- `open` — Respuesta visible mediante el atributo nativo `open` de `<details>`.
- `closed` — Solo se muestra la pregunta dentro de `<summary>`.

**A11y**:
- Usa `<details>` y `<summary>` nativos, operables con teclado y sin framework cliente.
- Los iconos de expansión son decorativos y se ocultan a tecnologías de asistencia.

---

### `ClosingCTA.astro`

**Propósito**: Presentar la invitación final para conversar con Gabriel y conectar con el formulario de contacto.

**Props**: Ninguna. La foto procede del asset local y el enlace de WhatsApp usa el teléfono de `companyConfig`.

**Estructura**:
- Foto local de Gabriel, texto de cierre y acciones para agendar o escribir por WhatsApp.
- El CTA de diagnóstico apunta a la página standalone `/contacto`.

**A11y**:
- Región identificada por su encabezado y foto con texto alternativo descriptivo.
- Los enlaces tienen nombres accesibles y el CTA externo usa `rel="noopener noreferrer"`.

---

### `FloatingWhatsApp.astro`

**Propósito**: Mantener disponible un acceso flotante para iniciar una conversación por WhatsApp.

**Props**: Ninguna. El destino `wa.me` se deriva del teléfono configurado de la empresa.

**Responsive**:
- En móvil se muestra como un control compacto de solo icono (48px de ancho).
- Desde `md` recupera el indicador y la etiqueta visible.

**A11y**:
- Enlace con `aria-label` descriptivo; los iconos y el indicador visual se marcan como decorativos.
- El enlace externo usa `rel="noopener noreferrer"`.

---

### `Plans.astro`

**Propósito**: Mostrar los tres planes comerciales con presentación de precio, alcance y acciones de contacto.

**Datos**:
- Lee los planes desde `src/data/plans.json` durante el build.
- No consulta la API ni modifica los precios del archivo de datos.

**Estados**:
- `6 meses` — Estado inicial; muestra valor mensual, total del periodo y sin ahorro visible.
- `12 meses` — Actualiza valor mensual, total del periodo y ahorro en cada tarjeta.

**A11y**:
- El checkbox `#period-switch` tiene nombre accesible y se asocia a su etiqueta visual.
- El control funciona por teclado y actualiza los importes de los tres planes.
- Los planes se presentan en tarjetas con títulos y secciones semánticas.

---

### `Contact.astro`

**Propósito**: Formulario de contacto con anti-spam (honeypot, Turnstile, cooldown).

**Página**: Se renderiza exclusivamente en la página standalone `/contacto` (`src/pages/contacto.astro`); Home ya no incrusta el formulario.

**Props**:
- `onSubmit: (data: ContactForm) => Promise<void>` — Callback de envío.
- `turnstileSiteKey: string` — Cloudflare Turnstile key.

**Estados**:
- `idle` — Formulario vacío.
- `loading` — Enviando.
- `success` — Enviado exitosamente.
- `error` — Error de envío.
- `cooldown` — Cooldown activo (localStorage).

**A11y**:
- `aria-live` para mensajes de error.
- `aria-invalid` en campos con error.
- Labels asociados a inputs.

**Anti-spam**:
- Honeypot (campo oculto).
- Cooldown 2min en localStorage.
- Turnstile token (inyectado por `apiClient`).

---

## Componentes de autenticación (`src/components/auth/`)

### `LoginForm.tsx` (React Island)

**Propósito**: Formulario de login admin (único usuario).

**Props**:
- `onLogin: (credentials: { email: string; password: string }) => Promise<AuthSession>` — Callback de login.
- `turnstileSiteKey: string` — Cloudflare Turnstile key.

**Estados**:
- `idle` — Formulario vacío.
- `loading` — Autenticando.
- `success` — Autenticado.
- `error` — Credenciales inválidas.

**A11y**:
- `aria-live` para errores.
- `aria-invalid` en campos con error.
- Labels asociados.

**Seguridad**:
- No guardar JWT en localStorage.
- ID token de Firebase enviado por petición en header `Authorization: Bearer` (sesión gestionada por el client SDK de Firebase Auth).
- Rate limit en backend.

---

### `LoginPage` (`/login`)

**Propósito**: Página standalone de autenticación con identidad developer-brand, implementada con **Tailwind-first** y overlay transparente sobre imagen de fondo. Alineada al mockup `inicio-sesion.png` respetando flat design del sistema.

**Implementación**: Tailwind utilities para layout/espaciado/estructura + CSS mínimo solo para iconos y casos específicos no cubiertos por Tailwind.

**Estructura**:
- Logo PNG con glow magenta en esquina superior izquierda (fixed).
- Imagen de fondo `banner-web.jpg` con overlay gradiente tokenizado (`--banner-overlay-start/end`).
- Card centrada con sombra profunda, **sin blur**, **border-radius: 0** (flat design).
- Header del card centrado (título + subtítulo).
- Formulario con iconos dentro de los inputs (email: `mail`, password: toggle visibilidad).
- Footer sticky full-width abajo con textos en una línea (nowrap + ellipsis fallback).

**Clases del sistema utilizado**:
- `.form-group` — Agrupación de label + input.
- `.form-label` — Label de campo.
- `.form-input` — Input de email/password.
- `.btn-form` — Botón submit.
- `.error-message` — Mensaje de error por campo.
- `.fade-in` — Animación de entrada.
- `forcedTheme="dark"` — Tema oscuro forzado.

**Utilidades Tailwind principales**:
- `relative min-h-screen flex flex-col overflow-hidden` — estructura sección
- `absolute inset-0 z-[-1]` — fondo imagen
- `fixed top-6 left-6 z-[80]` — logo
- `flex-1 flex items-center justify-center px-4 py-8` — contenido centrado
- `w-full max-w-[450px]` — card responsive
- `sticky bottom-0 w-full` — footer
- `whitespace-nowrap overflow-hidden text-ellipsis` — textos footer una línea

**CSS residual (casos específicos)**:
- `.login-input-icon` — posicionamiento absoluto de iconos dentro de inputs
- `.login-password-toggle` — botón toggle con hover state
- `.login-forgot-link` — link "¿Olvidaste tu contraseña?" con hover underline
- Media query mobile para ajuste de logo

**Tokens utilizados**:
- `--color-body` — fondo base de sección
- `--banner-overlay-start`, `--banner-overlay-end` — gradiente overlay transparente
- `--color-surface` — fondo de card (sólido, sin blur)
- `--color-border` — borde de card
- `--color-text-muted` — texto secundario, iconos
- `--color-headings` — título "Bienvenido"
- `--color-primary` — acento magenta: nombre dev en footer, link, glow del logo
- `--color-error` — mensajes de error
- `--btn-primary-hover` — hover de elementos magenta
- `--color-primary-rgb` — drop-shadow glow del logo
- `--color-black-rgb` — fondo semi-transparente del footer

**Excepciones documentadas (flat design)**:
- **Card border-radius: 0** — Alineado al sistema flat design. Sin excepciones.
- **Inputs/botón border-radius: 0** — Consistente con sistema flat.
- **Imagen de fondo con overlay** — Mismo patrón que banner Inicio (`linear-gradient(135deg, --banner-overlay-start, --banner-overlay-end)`).
- **Iconos dentro de inputs** — Email: `mail` (carta), Password: toggle visibilidad. Posicionados con absolute dentro de wrapper relative.
- **Footer sticky full-width** — Siempre abajo, ancho completo, textos en una línea cuando hay espacio.

**A11y**:
- Foto de fondo con `aria-hidden="true"` (decorativa).
- Overlay con `aria-hidden="true"`.
- Logo con `alt="Agencia Digital Logo"`.
- Icono email con `aria-hidden="true"`.
- Toggle de password con `aria-label` descriptivo.
- Focus visible en inputs (shadow ring estándar del sistema `.form-input`).
- `aria-invalid` y `aria-describedby` en campos con error.
- Labels asociados a inputs.
- `role="alert"` en mensajes de error.

**Responsive**:
- Mobile (<768px): Logo 3rem, padding reducido en card, textos footer en `var(--text-xs)`.
- Tablet (768-1023px): Card max-width 400px.
- Desktop (≥1024px): Card max-width 450px.

**Asset de fondo**:
- `src/assets/img/banner-web.jpg` (183KB, optimizado JPG) — usado como fondo oficial del login con overlay transparente.
- Contraste WCAG AA garantizado por overlay oscuro de 65%.

**Responsive**:
- Mobile (<768px): Logo más pequeño (3rem), card con padding reducido (2rem 1.5rem), title 1.75rem.
- Tablet (768-1023px): Card max-width 400px.
- Desktop (≥1024px): Card max-width 450px.

---

## Reglas para nuevos componentes

1. **Nombre en PascalCase**: `PlanCard`, no `plan-card`.
2. **Archivo `.astro` por defecto**: solo `.tsx` si requiere estado React complejo.
3. **Props tipadas explícitamente**: no usar `any`.
4. **Test pareja**: cada componente debe tener test (Vitest o Playwright).
5. **Documentar aquí**: añadir entrada en este catálogo al crear componente nuevo.
6. **A11y**: cumplir WCAG AA (contraste, focus, ARIA).
7. **Sin hex literales**: usar `var(--*)` de `design-tokens.md`.
8. **Estrategia CSS**: nuevos componentes usan **Tailwind utility-first**. Componentes legacy usan BEM en `global.css` (no migrar salvo que se modifiquen).
9. **shadcn/ui**: los componentes base viven en `src/components/ui/` (generados vía `components.json`); sus colores provienen del puente de variables CSS en `global.css` (bloque `shadcn/ui bridge`), mapeado a los tokens del design system.

## Componentes del panel admin (`src/components/admin/`)

> Introducidos en el change OpenSpec `feat-cms-skeleton` (esqueleto del CMS). Sin llamadas a la API todavía.

### `layouts/AdminLayout.astro`

**Propósito**: Layout del panel de administración. Reutiliza `MainLayout` con `hideHeader`/`hideFooter` para heredar el bootstrap de tema, y compone `Sidebar` + `Header` + área de contenido.

**Casos de uso**:
- ✅ Cualquier página bajo `/admin`.

**A11y**: toggle de sidebar con `aria-label`, `aria-expanded` y `aria-controls`.

---

### `admin/Sidebar.astro`

**Propósito**: Navegación lateral fija (colapsable en mobile vía script de `AdminLayout`).

**Estados**:
- `active` — enlace con `aria-current="page"` según `Astro.url.pathname`.
- Disabled — secciones futuras (Artículos, Categorías) con `aria-disabled="true"`.

---

### `admin/Header.astro`

**Propósito**: Barra superior sticky con toggle de menú móvil (`Button` shadcn, variante ghost) y badge de estado del panel.

---

### `admin/EditorTest.tsx` + `admin/tiptap/Toolbar.tsx`

**Propósito**: Isla React con el editor Tiptap (página de prueba en `/admin/blog/editor-test`). Serializa el documento al formato Tiptap JSON que almacena la API (`{ type: 'doc', content: [...] }`).

**Notas**:
- `immediatelyRender: false` + `client:only="react"` (sin SSR de ProseMirror en el build SSG).
- Imágenes por URL (validación http/https); la subida a Storage es un change futuro.
- Toolbar compuesta con primitivas shadcn (`Button`, `Separator`) + iconos `lucide-react`.
- Vistas de salida JSON/HTML del documento.

## Referencias

- **Tokens**: `design-tokens.md`.
- **Theming**: `design-theming.md` (próxima iteración).
- **Motion**: `design-motion-guide.md` (próxima iteración).
- **Accesibilidad**: `design-accessibility.md` (próxima iteración).
