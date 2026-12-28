# Capability: landing-public

## Purpose

Renderizar las páginas públicas de la landing page (hero, servicios, planes, metodología, contacto) en una experiencia estática rápida, accesible y coherente con la marca. El sitio genera confianza transmitiendo propuestas comerciales claras a potenciales clientes (B2B, freelance Chile web).

## Requirements

### Requirement: Renderizado estático
The system **SHALL** renderizar todas las rutas públicas como páginas de HTML estático durante el build (`output: 'static'`).

#### Scenario: Página home se sirve como HTML estático
- **Given** el sitio está construido para producción
- **When** un usuario accede a `/`
- **Then** el servidor (VPS con Coolify; Nginx sirve el artefacto estático del contenedor `apps/web`) responde con HTML precompilado.

### Requirement: Información de empresa desde config
The system **SHALL** obtener metadatos del sitio (nombre, descripción, contacto, redes) desde `src/config/company.config.ts`. The system **MAY** intentar sobreescribir vía API con fallback estático.

#### Scenario: Datos de empresa fallback
- **Given** la API de SystemConfig no responde
- **When** se construye el layout
- **Then** se usa `companyConfig` estático sin romper la build.

### Requirement: Tema claro/oscuro
The system **SHALL** soportar temas claro y oscuro usando `data-theme` y persistencia en `localStorage` con clave `theme`, siguiendo `prefers-color-scheme` cuando no existe un valor guardado. El Header compartido MUST NOT renderizar un control de cambio de tema.

#### Scenario: Cambio de tema
- **WHEN** el tema se define mediante `localStorage` o `prefers-color-scheme` en cualquier página pública
- **THEN** el documento aplica el tema correspondiente mediante `data-theme`
- **AND** el Header no muestra un control de cambio de tema

#### Scenario: Tema desde preferencia almacenada o del sistema
- **WHEN** se carga cualquier página pública con un tema guardado en `localStorage` o con una preferencia del sistema
- **THEN** el documento aplica el tema correspondiente mediante `data-theme`
- **AND** el Header no muestra un control de cambio de tema

#### Scenario: Persistencia de tema entre navegaciones
- **WHEN** el usuario navega entre páginas públicas mediante navegación suave
- **THEN** el tema aplicado se mantiene consistente y sigue respetando `localStorage` o `prefers-color-scheme`

### Requirement: SEO básico
The system **SHALL** incluir `<title>`, `<meta name="description">`, Open Graph completo, Twitter Cards y Schema.org JSON-LD en cada página pública. Toda página pública MUST declarar `og:image` absoluto (usando una imagen social por defecto cuando no recibe una específica), `og:url` canónico, dimensiones/tipo/alt de la imagen y `twitter:card=summary_large_image`.

#### Scenario: Meta tags presentes en home
- **Given** el usuario accede a `/`
- **When** inspecciona el HTML
- **Then** encuentra `<title>`, `<meta name="description">`, og:title, og:description, og:image, og:url, twitter:card, twitter:title, twitter:description, twitter:image y un bloque `<script type="application/ld+json">` con datos de la organización.

#### Scenario: Default social image on pages without a page-specific image
- **WHEN** un visitante inspecciona el HTML de `/blog` o `/contacto`
- **THEN** `og:image` y `twitter:image` son la URL absoluta de `/og-default.jpg` en el origen del sitio
- **AND** `og:image:width` es `1200`, `og:image:height` es `630`, `og:image:type` es `image/jpeg` y `og:image:alt` no está vacío
- **AND** `og:url` coincide con la URL canónica de la página

#### Scenario: Twitter Card metadata is complete
- **WHEN** un visitante inspecciona el HTML de `/` o `/blog`
- **THEN** encuentra `twitter:card` con valor `summary_large_image`
- **AND** encuentra `twitter:title`, `twitter:description` y `twitter:image` con valores no vacíos derivados de los metadatos Open Graph

### Requirement: Accesibilidad AA
The system **SHALL** cumplir con WCAG 2.1 AA: contraste mínimo, navegación por teclado, ARIA en componentes interactivos, focus visible.

#### Scenario: Navegación por teclado funcional
- **Given** el usuario navega con Tab
- **When** presiona secuencialmente Tab por el home
- **Then** cada enlace/botón recibe foco visible y es activable con Enter/Space.

### Requirement: Responsive mobile-first
The system **SHALL** ser completamente funcional entre 320px y 1920px de ancho. Mobile-first.

#### Scenario: Home en móvil
- **Given** viewport 375px
- **When** se carga `/`
- **Then** todas las secciones son legibles y operables sin scroll horizontal.

### Requirement: Design system compliance
The system **SHALL** que todos los componentes en `src/components/landing/` y `src/components/shared/` cumplan con el design system documentado en `docs/design/DESIGN.md`.

#### Scenario: No hex literals en componentes
- **GIVEN** un componente `.astro` o `.tsx` en `src/components/landing/` o `src/components/shared/`
- **WHEN** contiene un hex literal como `#00A3A3`, `#f59e0b`, `#556`, `#0077cc`
- **THEN** debe ser reemplazado por un token del sistema (`--color-teal`, `--color-warning`, etc.)

#### Scenario: No inline styles
- **GIVEN** un componente tiene inline styles (`style="font-size: 3rem; color: #556;"`)
- **WHEN** se detecta
- **THEN** debe ser reemplazado por clases Tailwind utility

#### Scenario: Tokens del sistema en colores
- **GIVEN** un componente usa colores
- **WHEN** se revisan los colores
- **THEN** usa tokens del sistema via clases Tailwind (`bg-primary`, `text-text-secondary`, etc.) en lugar de colores hardcoded

#### Scenario: Componentes huérfanos tienen estilos
- **GIVEN** un componente usa clases CSS no definidas en ningún archivo
- **WHEN** se detecta (build warning, inspección visual)
- **THEN** se crean estilos Tailwind en el markup del componente

### Requirement: Componentes legacy migran oportunamente
The system **SHALL** que componentes legacy con BEM en `global.css` se migren a Tailwind utility-first cuando se modifiquen.

#### Scenario: Modificación trigger migración
- **GIVEN** un componente legacy con BEM en `global.css`
- **WHEN** se modifica por cualquier razón
- **THEN** se aprovecha para migrar a Tailwind utility-first

#### Scenario: Sin modificación no se migra
- **GIVEN** un componente legacy con BEM en `global.css`
- **WHEN** no se modifica
- **THEN** no se migra automáticamente (queda como deuda técnica)

### Requirement: Sitio público sin rutas ni código de administración
The system **SHALL** limitar `apps/web` al sitio público (landing, blog, contacto, legales y captación), sin páginas, componentes ni utilidades del panel de administración.

#### Scenario: Rutas administrativas ausentes
- **WHEN** un visitante solicita `/login` o `/admin` en el sitio público
- **THEN** el artefacto estático no contiene esas rutas
- **AND** la respuesta corresponde a una ruta no encontrada del hosting estático

#### Scenario: Bundle público sin dependencias de admin
- **WHEN** se inspecciona el build de `apps/web`
- **THEN** no incluye React islands, Firebase, Tiptap, shadcn/ui ni el helper de autenticación
- **AND** el JavaScript enviado al navegador se limita a los scripts del sitio público

#### Scenario: Sitio público sin cambios funcionales
- **WHEN** se navega por las rutas públicas vigentes
- **THEN** landing, blog, contacto y legales mantienen su contenido y comportamiento esperados
- **AND** las llamadas públicas a la API de leads y blog siguen funcionando

### Requirement: Blog público estático regenerado por rebuild
The system **SHALL** mantener el blog público como contenido SSG y **SHALL NOT** convertirlo a SSR; el contenido nuevo aparece tras la regeneración y el redespliegue del artefacto estático.

#### Scenario: Contenido nuevo tras el rebuild
- **WHEN** se publica un artículo y se completa la regeneración del sitio público
- **THEN** el nuevo artefacto estático incluye el artículo
- **AND** los visitantes lo ven sin ejecutar Astro en un servidor

#### Scenario: Blog sin runtime de servidor
- **WHEN** un visitante carga el blog o un artículo
- **THEN** recibe HTML estático precompilado
- **AND** el hosting no necesita Node para servirlo

### Requirement: Pricing controls work after soft navigation
The landing pricing period switch SHALL initialize on direct loads and client-side arrivals, preserving its existing six-month default and all dependent price displays.

#### Scenario: Pricing switch used after arriving from another page
- **GIVEN** a visitor reaches the landing page through client-side navigation
- **WHEN** the visitor changes the pricing period
- **THEN** labels, amounts, periods, totals, and savings update to the selected period exactly once

#### Scenario: Pricing control is revisited
- **WHEN** a visitor leaves and returns to the landing page through client-side navigation
- **THEN** the switch starts in a consistent state and one change event produces one complete price update

### Requirement: Modal messages work after soft navigation
Pages containing modal-message dialogs SHALL provide open, update, close, keyboard, and focus-restoration behavior after both direct loads and client-side navigation.

#### Scenario: Feedback modal opened after soft navigation
- **GIVEN** a visitor arrives at a page containing modal messages without a full document reload
- **WHEN** application behavior requests a modal with updated text
- **THEN** the current page's dialog opens with that text and exposes its dialog semantics

#### Scenario: Modal closes through supported interactions
- **GIVEN** a modal message is open after client-side navigation
- **WHEN** the visitor uses its close button, acknowledgement button, backdrop, or Escape key
- **THEN** the dialog closes once and focus returns to the previously focused element when available

#### Scenario: Repeated visits do not duplicate modal behavior
- **WHEN** a visitor repeatedly leaves and returns to a page containing modal messages
- **THEN** one open or close request produces one effective transition without stale dialogs or duplicated global handlers

### Requirement: Home presents the WhatsApp AI receptionist offer
The Home page SHALL present the WhatsApp AI receptionist commercial proposal using the reference's ordered sections: hero with chat demonstration, problem and morning report, four-step method, plans, sovereignty and guarantees, FAQ, closing CTA, and floating WhatsApp CTA.

#### Scenario: Home sections follow the new proposal
- **WHEN** a visitor loads `/`
- **THEN** the page presents the specified sections in order with Spanish copy for the WhatsApp AI receptionist offer
- **AND** the existing site footer remains after the Home content

#### Scenario: FAQ remains usable without client-side framework
- **WHEN** a visitor opens or closes an FAQ item
- **THEN** the item uses native disclosure behavior and exposes its expanded content

### Requirement: WhatsApp actions use the configured company phone
The Home page SHALL provide its floating WhatsApp action and WhatsApp calls to action as links to the configured company number rather than placeholder in-page links.

#### Scenario: WhatsApp link uses company configuration
- **WHEN** a visitor activates a WhatsApp call to action
- **THEN** the link opens the WhatsApp URL generated from the configured company phone number
- **AND** the action has an accessible name

### Requirement: Home pricing retains its existing data and period behavior
The redesigned plans section SHALL continue to render the existing local plan data and preserve the six-month default and six-/twelve-month price updates.

#### Scenario: Pricing is rendered from local plans
- **WHEN** the Home page is built
- **THEN** each displayed plan is rendered from `src/data/plans.json` without replacing its real prices with reference placeholders

#### Scenario: Pricing period changes after direct or client-side navigation
- **GIVEN** a visitor loads Home directly or arrives through client-side navigation
- **WHEN** the visitor changes the pricing period
- **THEN** the six-/twelve-month amounts, period labels, totals, and savings update once and the initial selection remains six months

### Requirement: Home closing flow preserves contact lead capture
The redesigned closing flow SHALL route visitors to the standalone `/contacto` page while preserving the existing contact form and lead-capture behavior.

#### Scenario: Contact form remains reachable and submits
- **WHEN** a visitor follows a Home contact CTA to `/contacto` and submits valid contact details
- **THEN** the existing contact form sends one request to the public lead endpoint and presents its existing success or error feedback

#### Scenario: Contact form remains operational after client-side navigation
- **GIVEN** a visitor arrives at `/contacto` through client-side navigation
- **WHEN** the visitor validates and submits the contact form
- **THEN** its existing validation, anti-spam protections, Turnstile integration, and modal feedback remain operational without duplicate requests

### Requirement: Home redesign respects protected site surfaces
The Home redesign SHALL NOT change public blog routes, the logo asset, the logo's visual styling, or the site's Montserrat/Open Sans font stack and type scale. The shared Header logo wrapper MAY be a non-heading element so the document exposes a single `<h1>`. Later design changes MAY update Footer navigation and the Blog index banner as specified by their own requirements.

#### Scenario: Protected surfaces remain unchanged
- **WHEN** the public site is built
- **THEN** public blog routes remain available, the logo asset and its class-based visual styling are preserved, and all page typography retains the current Montserrat/Open Sans font stack and type scale
- **AND** the logo remains an accessible link to `/`

#### Scenario: Scoped Footer and Blog banner updates are allowed
- **WHEN** the Header/Blog redesign updates the Footer navigation and Blog index banner
- **THEN** the Footer keeps its existing structure while rendering the shared five-item menu
- **AND** the Blog listing, article detail, and search behavior remain intact

### Requirement: Home has one primary content heading
The Home page SHALL expose exactly one `<h1>` in the document. The shared Header logo wrapper MUST NOT be a heading element.

#### Scenario: Home content heading is distinct from the shared logo
- **WHEN** a visitor loads `/`
- **THEN** the document contains exactly one `<h1>` and it is the Home hero heading
- **AND** the Header logo remains an accessible link to `/` without using heading semantics

### Requirement: Home Open Graph metadata uses local and canonical values
The Home page SHALL provide a 1200x630 JPEG Open Graph and Twitter image served from the site's own origin at `/og-default.jpg`, plus a canonical Open Graph URL.

#### Scenario: Home Open Graph image and URL are declared
- **WHEN** a visitor inspects the built Home document metadata
- **THEN** `og:image` and `twitter:image` reference the absolute URL of `/og-default.jpg` on the site's own origin
- **AND** `og:image:width` is `1200`, `og:image:height` is `630` and `og:image:type` is `image/jpeg`
- **AND** `og:url` matches the canonical URL for Home

### Requirement: Floating WhatsApp action remains compact on mobile
The floating WhatsApp action SHALL retain its configured destination and accessible name while using a compact visual control on narrow screens.

#### Scenario: Mobile WhatsApp action does not expand into a text pill
- **GIVEN** the visitor uses a viewport of 375px or narrower
- **WHEN** the Home page displays the floating WhatsApp action
- **THEN** its visual control is at most 56px wide and remains accessible through its descriptive name
- **AND** it continues to link to the configured company WhatsApp number

### Requirement: Home and shared components use the reference radius scale
The Home page and shared components SHALL apply the `modelo.html` border-radius scale through global tokens to every rounded surface and control. Blog listing/card and article-detail styles remain unchanged; the Blog index banner and Header redesign use the documented radius tokens.

#### Scenario: Home and shared elements expose scale radii
- **WHEN** a visitor loads `/` or `/contacto`
- **THEN** chat demo/closing CTA panels use 28px, side cards, chat bubble bodies, plan/method/sovereignty/guarantee cards and shared cards use 20px, FAQ panels use 16px, incoming bubble top-left and outgoing bubble top-right corners use 6px, form fields and small metric surfaces use 12px, and CTAs/buttons/floating WhatsApp use 9999px
- **AND** Header, Contact, Plans, FAQ details, CTA cards, chat demo, chat bubbles, and side cards consume the documented radius tokens instead of zero or hardcoded values

#### Scenario: Blog banner and Header use the radius scale without altering Blog listing styles
- **WHEN** the Blog index banner and Header are rendered with the redesign
- **THEN** the Blog index search pill and Header CTA/search controls use the documented `--radius-full` token
- **AND** Blog listing cards, status states, and article-detail styles remain unchanged

### Requirement: Hero chat demo cycles the receptionist conversation
The Home Hero chat demo SHALL cycle through a timed conversation with the receptionist and restart, presenting a static readable fallback when reduced motion is requested.

#### Scenario: Chat demo advances through the sequence
- **GIVEN** a visitor loads Home with normal motion
- **WHEN** the chat demo plays
- **THEN** it shows the client greeting, a typing indicator, the bot greeting, the client plan question, a typing indicator, and the bot plan answer in order with approximately 1.5 seconds between steps
- **AND** after the final bot answer it resets and loops

#### Scenario: Chat demo respects reduced motion
- **GIVEN** the visitor prefers reduced motion
- **WHEN** Home loads
- **THEN** the complete conversation is readable without cycling or typing timers
- **AND** no animation loop continues in the background

#### Scenario: Chat demo fits the full conversation without internal scrolling
- **WHEN** the conversation advances through all messages at a supported viewport
- **THEN** the `#chat-demo` container keeps a stable fixed height across every animation state
- **AND** all messages fit without internal scroll (`scrollHeight <= clientHeight`)
- **AND** messages are anchored to the bottom of the message area, so existing messages move upward as new messages appear

#### Scenario: Chat demo has a subtle neon glow
- **WHEN** the chat demo card is rendered
- **THEN** its border/shadow includes a subtle two-layer Royal Violet glow using `rgba(124, 9, 216, 0.3)` and `rgba(124, 9, 216, 0.1)`

#### Scenario: Typing indicator dots animate in a wave
- **GIVEN** the typing indicator is visible with normal motion
- **WHEN** it is rendered
- **THEN** three visible dots animate with a staggered wave delay of approximately `0s`, `0.2s`, and `0.4s`
- **AND** under `prefers-reduced-motion: reduce` the dots remain static with no animation

### Requirement: Obsolete public routes return 404
The public site SHALL NOT build or serve `/servicios`, `/metodologia`, or `/diagnostico`. Requests to these paths MUST return HTTP 404 directly, and the system MUST NOT configure redirects for them.

#### Scenario: Each obsolete public route returns 404
- **WHEN** a visitor requests `/servicios`, `/metodologia`, or `/diagnostico`
- **THEN** the static host responds with HTTP 404
- **AND** no redirect response is issued

#### Scenario: Obsolete route references are absent from navigation
- **WHEN** the built public pages and menu data are inspected
- **THEN** no header, footer, Home CTA, or menu item links to `/servicios`, `/metodologia`, or `/diagnostico`

### Requirement: Standalone contact page hosts the contact form
The public site SHALL serve a standalone `/contacto` page containing the contact form. The Home page SHALL NOT embed the contact form or expose a `#contacto` section.

#### Scenario: Contact page is built with the form
- **WHEN** a visitor requests `/contacto`
- **THEN** the response is HTTP 200 with a public page containing the contact form fields and submit action

#### Scenario: Home no longer embeds the contact form
- **WHEN** a visitor loads `/`
- **THEN** the Home document does not contain the contact form or a `#contacto` section
- **AND** Home contact actions navigate to `/contacto`

### Requirement: Structured data lists only live public navigation
The public site's Schema.org navigation data SHALL list only the same five live menu destinations exposed by the public navigation (Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, Contacto `/contacto`) and MUST omit `/servicios`, `/metodologia`, `/diagnostico`, and the removed FAQ menu item.

#### Scenario: Built HTML structured data mirrors the five-item menu
- **WHEN** the JSON-LD navigation data in any built public page is inspected
- **THEN** it lists the five target destinations
- **AND** it includes `/contacto` and `/blog`
- **AND** it contains no `/#faq` menu item

#### Scenario: Built HTML structured data has no obsolete URLs
- **WHEN** the JSON-LD navigation data in any built public page is inspected
- **THEN** it contains no URL for `/servicios`, `/metodologia`, or `/diagnostico`

### Requirement: Supporting public routes remain available
The public site SHALL keep `/blog`, `/blog/:slug`, `/404`, `/sitemap.xml`, and `/politica-de-privacidad` available after removing obsolete pages.

#### Scenario: Supporting routes still resolve
- **WHEN** a visitor or crawler requests `/blog`, a published blog detail, `/404`, `/sitemap.xml`, or `/politica-de-privacidad`
- **THEN** the expected static page or existing response is served without regression

### Requirement: Public navigation exposes the target menu
The public Header navigation SHALL expose the five-item target menu on Home and all other public pages while preserving the existing logo markup and asset. FAQ MUST NOT appear in Header or Footer menus, while `/#faq` remains reachable on Home.

#### Scenario: Home navigation uses target destinations
- **WHEN** a visitor loads `/` and inspects the Header navigation
- **THEN** the navigation exposes Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, and Contacto `/contacto`
- **AND** each Home anchor target exists on the page and the diagnostic CTA links to `/contacto`
- **AND** no FAQ menu item is present

#### Scenario: FAQ anchor remains reachable after menu removal
- **WHEN** a visitor navigates directly or through a link to `/#faq`
- **THEN** the Home FAQ section with `id="faq"` remains reachable and visible
- **AND** the Header exposes no FAQ navigation item

#### Scenario: Navigation works after client-side arrival
- **GIVEN** a visitor reaches `/` through Astro client-side navigation
- **WHEN** the visitor activates a Home section link or the contact link
- **THEN** the target section or `/contacto` is reached and the shared Header remains operational

#### Scenario: Non-home pages use the same target navigation
- **WHEN** a visitor loads `/blog`, `/contacto`, or another public page
- **THEN** the Header renders the same five-item menu with `/` and Home anchor links as specified
- **AND** the active link reflects the current page

### Requirement: Footer navigation mirrors the main menu
The public Footer navigation SHALL render the exact same five target menu items and destinations as the Header: Inicio `/`, Método `/#metodo`, Planes `/#planes`, Blog `/blog`, Contacto `/contacto`. FAQ MUST NOT be rendered in the Footer navigation.

#### Scenario: Footer navigation matches the Header
- **WHEN** a visitor loads `/`, `/blog`, or `/contacto` and inspects the Footer navigation
- **THEN** the Footer exposes exactly the five menu labels and destinations in the same order as the Header
- **AND** the Footer contains no FAQ link

### Requirement: Header presents fixed dark navigation and diagnostic CTA
The public Header SHALL render a fixed solid `#23053D` bar with a bottom divider, a viewport-centered five-item navigation independent of logo and CTA widths, and a `Sesión de diagnóstico` CTA linking to `/contacto`. The desktop menu breakpoint MUST remain `1200px`, and the Header MUST NOT render a theme switcher.

#### Scenario: Desktop Header layout matches the reference
- **WHEN** a visitor loads any public page at a viewport width of at least `1200px`
- **THEN** the Header has a fixed solid `#23053D` background with a bottom divider
- **AND** the five-item navigation is mathematically centered in the viewport independently of the logo and CTA widths
- **AND** the Header renders a `Sesión de diagnóstico` CTA whose destination is `/contacto`
- **AND** the existing logo markup and asset remain unchanged

#### Scenario: Mobile Header navigation remains usable
- **WHEN** a visitor loads a public page below the `1200px` desktop breakpoint
- **THEN** the hamburger control exposes the same five navigation links and the diagnostic CTA
- **AND** the page has no horizontal overflow at `320px` and `375px`

#### Scenario: Header renders no theme switcher
- **WHEN** any public page is rendered
- **THEN** the Header exposes no theme-switcher control
- **AND** the document theme still follows the stored preference or system preference

### Requirement: Floating WhatsApp action is available on every public page
The public website SHALL expose one floating WhatsApp action on every public page, reusing the configured company phone and accessible label, while rendering no duplicate action on Home.

#### Scenario: Home keeps exactly one floating WhatsApp action
- **WHEN** a visitor loads `/`
- **THEN** exactly one floating WhatsApp action is present and retains its current destination, accessible name, and responsive compact appearance

#### Scenario: Shared public pages expose the floating action
- **WHEN** a visitor loads a public page using the shared layout, including `/blog`, `/blog/<slug>`, `/contacto`, or a legal page
- **THEN** one floating WhatsApp action is available and links to the configured company WhatsApp number
- **AND** the existing page content and page-specific behavior remain unchanged apart from the shared floating control

#### Scenario: WhatsApp action remains accessible on narrow viewports
- **GIVEN** a public page is rendered at 320px or 375px wide
- **WHEN** the floating WhatsApp action is displayed
- **THEN** it remains within the viewport, exposes its accessible name, and has a visible keyboard focus indicator
