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

**Propósito**: Navegación principal del sitio, sticky en scroll.

**Props**:
- `alwaysScrolled: boolean` — Fuerza el estado con fondo sólido (opcional).
- `config: SystemConfig` — Configuración pública que proporciona el nombre y la URL del logo existente.

**Navegación**:
- Las páginas distintas de Home usan los enlaces de `src/data/menu.json`.
- En Home, los enlaces apuntan a `#reporte`, `#metodo`, `#planes`, `#soberania`, `#faq` y `#contacto`; `/servicios` y `/blog` se conservan.
- Al navegar con Astro View Transitions, los enlaces se actualizan de forma idempotente y se restauran al salir de Home.
- El markup y asset del logo permanecen compartidos e inalterados.

**Estados**:
- `scrolled` — Header con fondo sólido tras scroll.
- `menu-active` — Menú móvil abierto (clase en `body`).

**Casos de uso**:
- ✅ Página principal, todas las páginas públicas.
- ✅ Menú móvil con hamburguesa.

**No usar para**:
- ❌ Páginas de login (usar `LoginForm` en `/login`).
- ❌ Modales (usar `Modal.astro`).

**A11y**:
- `<nav aria-label="Navegación principal">` identifica la navegación.
- Los enlaces mantienen foco visible y los enlaces de Home conducen a secciones existentes.

---

### `Footer.astro`

**Propósito**: Footer del sitio con enlaces legales y redes sociales.

**Props**:
- `socialLinks: { platform: string; url: string; icon: string }[]` — Redes sociales.
- `legalLinks: { label: string; href: string }[]` — Enlaces legales (privacidad, términos).
- `copyright: string` — Texto de copyright.

**Estados**:
- `dark` — Fondo oscuro (por defecto).
- `light` — Fondo claro (opcional, para secciones específicas).

**Casos de uso**:
- ✅ Todas las páginas públicas.

**A11y**:
- `role="contentinfo"` en `<footer>`.
- `aria-label="Footer"` en `<footer>`.

---

### `Modal.astro`

**Propósito**: Modal genérico con backdrop, cierre por Escape y click fuera.

**Props**:
- `title: string` — Título del modal.
- `isOpen: boolean` — Estado de apertura.
- `onClose: () => void` — Callback al cerrar.
- `size: "sm" | "md" | "lg"` — Tamaño (default: `"md"`).

**Estados**:
- `open` — Modal visible.
- `closed` — Modal oculto.
- `loading` — Estado de carga (opcional).

**Casos de uso**:
- ✅ Confirmaciones, formularios cortos, mensajes informativos.

**No usar para**:
- ❌ Formularios complejos (usar página dedicada).
- ❌ Contenido que requiere scroll largo (usar página dedicada).

**A11y**:
- Focus trap dentro del modal.
- `role="dialog"`, `aria-modal="true"`.
- Cerrar con Escape.
- Devolver foco al elemento que abrió al cerrar.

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

### `ThemeSwitcher.astro`

**Propósito**: Switcher de tema claro/oscuro con persistencia en localStorage.

**Props**:
- `initialTheme: "light" | "dark" | "system"` — Tema inicial.

**Estados**:
- `light` — Modo claro.
- `dark` — Modo oscuro.
- `system` — Seguir preferencia del sistema.

**Casos de uso**:
- ✅ Header, footer.
- ✅ Páginas donde el usuario puede cambiar tema.

**No usar para**:
- ❌ Páginas donde el tema está forzado (ej. `/login` con `forcedTheme`).

**A11y**:
- `role="switch"`, `aria-checked` en el toggle.
- `aria-label="Toggle dark mode"`.

---

### `Search.astro`

**Propósito**: Buscador con autocompletado y atajos de teclado.

**Props**:
- `placeholder: string` — Texto de placeholder.
- `onSearch: (query: string) => void` — Callback de búsqueda.
- `debounceMs: number` — Debounce (default: `300`).

**Estados**:
- `idle` — Input vacío.
- `loading` — Búsqueda en curso.
- `results` — Resultados mostrados.
- `empty` — Sin resultados.

**Casos de uso**:
- ✅ Blog, documentación, catálogo de servicios.

**A11y**:
- `role="search"` en el formulario.
- `aria-label="Search"`.
- Navegación con flechas en resultados.
- `aria-activedescendant` en items.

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
- ✅ SEO de marca, blog, servicios.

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

## Componentes de landing (`src/components/landing/`)

### `Banner.astro`

**Propósito**: Banner hero con overlay gradiente y CTA.

**Props**:
- `title: string` — Título principal.
- `subtitle: string` — Subtítulo.
- `ctaText: string` — Texto del CTA.
- `ctaHref: string` — URL del CTA.
- `backgroundImage: string` — Imagen de fondo (opcional).

**Estados**:
- `with-image` — Con imagen de fondo.
- `solid` — Fondo sólido (sin imagen).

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
- El CTA de diagnóstico apunta al formulario existente `#contacto`.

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

### `ServiceCard.astro`

**Propósito**: Tarjeta de servicio individual.

**Props**:
- `title: string` — Título del servicio.
- `description: string` — Descripción corta.
- `icon: string` — Icono (SVG o emoji).
- `href: string` — URL al detalle (opcional).
- `features: string[]` — Lista de features (opcional).

**Estados**:
- `default` — Estado normal.
- `hover` — Hover con shadow.
- `linked` — Con enlace (clicable).

**A11y**:
- `role="button"` si es clicable.
- `tabindex="0"` si es clicable.

---

### `Services.astro`

**Propósito**: Sección de lista de servicios (grid de `ServiceCard`).

**Props**:
- `services: { title: string; description: string; icon: string }[]` — Lista de servicios.
- `title: string` — Título de la sección.
- `subtitle: string` — Subtítulo.

**Casos de uso**:
- ✅ Página principal, sección `/servicios`.

---

### `ServicesLanding.astro`

**Propósito**: Página completa de servicios (con filtros, categorías).

**Props**:
- `services: Service[]` — Lista completa de servicios.
- `categories: string[]` — Filtros por categoría.

**Estados**:
- `all` — Mostrar todos.
- `filtered` — Mostrar por categoría.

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

### `PackWebProfesional.astro`

**Propósito**: Componente específico del pack "Web Profesional".

**Props**:
- `features: string[]` — Features del pack.
- `price: string` — Precio.
- `ctaText: string` — Texto del CTA.

---

### `PackSistemas.astro`

**Propósito**: Componente específico del pack "Sistemas".

**Props**:
- `features: string[]` — Features del pack.
- `price: string` — Precio.
- `ctaText: string` — Texto del CTA.

---

### `Contact.astro`

**Propósito**: Formulario de contacto con anti-spam (honeypot, Turnstile, cooldown).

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

### `About.astro`

**Propósito**: Sección "Sobre mí" / "Sobre la empresa".

**Props**:
- `title: string` — Título.
- `content: string` — Contenido (HTML o markdown).
- `imageUrl: string` — Imagen del autor/empresa.

---

### `Workflow.astro`

**Propósito**: Sección de workflow / metodología de trabajo.

**Props**:
- `steps: { title: string; description: string; icon: string }[]` — Pasos del workflow.

**A11y**:
- `aria-label="Workflow"`.
- Secuencia numerada con `aria-setpos`.

---

### `MetodologiaCTP.astro`

**Propósito**: Sección de metodología CTP (Construir, Transformar, Proteger).

**Props**:
- `phases: { name: string; description: string; icon: string }[]` — Fases de la metodología.

---

### `SolucionesModulares.astro`

**Propósito**: Sección de soluciones modulares.

**Props**:
- `solutions: { title: string; description: string; features: string[] }[]` — Soluciones.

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

## Componentes de metodología (`src/components/metodologia/`)

### `GeneralVision.astro`

**Propósito**: Visión general de la metodología.

**Props**:
- `title: string` — Título.
- `content: string` — Contenido.

---

### `MaturitySpiral.astro`

**Propósito**: Gráfico de espiral de madurez.

**Props**:
- `levels: { name: string; description: string }[]` — Niveles de madurez.

---

### `ChangeManagement.astro`

**Propósito**: Sección de change management.

**Props**:
- `process: { step: string; description: string }[]` — Pasos del proceso.

---

### `DetailedPipeline.astro`

**Propósito**: Pipeline detallado de desarrollo.

**Props**:
- `stages: { name: string; tasks: string[] }[]` — Etapas del pipeline.

---

## Reglas para nuevos componentes

1. **Nombre en PascalCase**: `ServiceCard`, no `service-card`.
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
