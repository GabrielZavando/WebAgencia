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

### Requirement: Datos de servicios y planes desde archivos JSON
The system **SHALL** leer `src/data/services.json` y `src/data/plans.json` en build time. The system **SHALL NOT** consultar la API para estos datos.

#### Scenario: Servicios renderizados desde JSON local
- **Given** `services.json` contiene 3 packs/paquetes
- **When** se construye `/servicios`
- **Then** las cards se generan desde el archivo JSON sin llamadas de red.

### Requirement: Información de empresa desde config
The system **SHALL** obtener metadatos del sitio (nombre, descripción, contacto, redes) desde `src/config/company.config.ts`. The system **MAY** intentar sobreescribir vía API con fallback estático.

#### Scenario: Datos de empresa fallback
- **Given** la API de SystemConfig no responde
- **When** se construye el layout
- **Then** se usa `companyConfig` estático sin romper la build.

### Requirement: Tema claro/oscuro
The system **SHALL** soportar temas claro y oscuro. Persistencia en `localStorage` con clave `theme`. Si no hay valor, seguir `prefers-color-scheme`.

#### Scenario: Cambio de tema
- **Given** el usuario hace click en el toggle de tema
- **When** se persiste en localStorage
- **Then** todas las páginas (tras navegación) respetan el tema elegido.

### Requirement: SEO básico
The system **SHALL** incluir `<title>`, `<meta description>`, Open Graph y Schema.org JSON-LD en cada página.

#### Scenario: Meta tags presentes en home
- **Given** el usuario accede a `/`
- **When** inspecciona el HTML
- **Then** encuentra `<title>`, `<meta name="description">`, og:title, og:description y un bloque `<script type="application/ld+json">` con datos de la organización.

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
The system **SHALL** limitar `apps/web` al sitio público (landing, blog, servicios, metodología, legales y captación), sin páginas, componentes ni utilidades del panel de administración.

#### Scenario: Rutas administrativas ausentes
- **WHEN** un visitante solicita `/login` o `/admin` en el sitio público
- **THEN** el artefacto estático no contiene esas rutas
- **AND** la respuesta corresponde a una ruta no encontrada del hosting estático

#### Scenario: Bundle público sin dependencias de admin
- **WHEN** se inspecciona el build de `apps/web`
- **THEN** no incluye React islands, Firebase, Tiptap, shadcn/ui ni el helper de autenticación
- **AND** el JavaScript enviado al navegador se limita a los scripts del sitio público

#### Scenario: Sitio público sin cambios funcionales
- **WHEN** se navega por las rutas públicas existentes
- **THEN** landing, blog, servicios y metodología mantienen su contenido y comportamiento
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

### Requirement: Home navigation targets existing section anchors
Home navigation SHALL link to the new section anchors while preserving the shared Header structure, existing logo markup, and access to the public blog route.

#### Scenario: Home navigation reaches each section
- **WHEN** a visitor activates a Home navigation link or the session CTA
- **THEN** the browser navigates to the matching Home section anchor without a dead target
- **AND** the Blog link continues to target `/blog`

#### Scenario: Navigation works after client-side arrival
- **GIVEN** a visitor reaches `/` through Astro client-side navigation
- **WHEN** the visitor activates a Home section link
- **THEN** the current Home section is reached and the shared Header remains operational

#### Scenario: Home navigation retains the Services route
- **WHEN** a visitor activates the Services link in the Home navigation
- **THEN** the browser reaches `/servicios` and the existing Services route remains available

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
The redesigned closing flow SHALL retain the existing public contact form and its lead-capture behavior while making it reachable from Home calls to action.

#### Scenario: Contact form remains reachable and submits
- **WHEN** a visitor follows the Home contact CTA and submits valid contact details
- **THEN** the existing contact form sends one request to the public lead endpoint and presents its existing success or error feedback

#### Scenario: Contact form remains operational after client-side navigation
- **GIVEN** a visitor arrives at Home through client-side navigation
- **WHEN** the visitor validates and submits the contact form
- **THEN** its existing validation, anti-spam protections, Turnstile integration, and modal feedback remain operational without duplicate requests

### Requirement: Home redesign respects protected site surfaces
The Home redesign SHALL NOT change public blog routes or blog components, the shared Footer component, the existing logo asset or markup, or the site's Montserrat/Open Sans font stack and type scale.

#### Scenario: Protected surfaces remain unchanged
- **WHEN** the redesign is implemented and the public site is built
- **THEN** blog routes/components and Footer remain unchanged, the logo markup and asset are preserved, and all page typography retains its current font stack and scale

### Requirement: Home has one primary content heading
The Home page SHALL expose one primary content heading while retaining the shared Header's existing logo markup.

#### Scenario: Home content heading is distinct from the shared logo
- **WHEN** a visitor loads `/`
- **THEN** Home content contains exactly one `<h1>` outside the shared Header logo
- **AND** the Header logo asset and markup remain unchanged

### Requirement: Home Open Graph metadata uses local and canonical values
The Home page SHALL provide an Open Graph image generated from the existing local profile photo and a canonical Open Graph URL.

#### Scenario: Home Open Graph image and URL are declared
- **WHEN** a visitor inspects the built Home document metadata
- **THEN** `og:image` references the Astro-processed local profile image
- **AND** the image is served from the site's own origin
- **AND** `og:url` matches the canonical URL for Home

### Requirement: Floating WhatsApp action remains compact on mobile
The floating WhatsApp action SHALL retain its configured destination and accessible name while using a compact visual control on narrow screens.

#### Scenario: Mobile WhatsApp action does not expand into a text pill
- **GIVEN** the visitor uses a viewport of 375px or narrower
- **WHEN** the Home page displays the floating WhatsApp action
- **THEN** its visual control is at most 56px wide and remains accessible through its descriptive name
- **AND** it continues to link to the configured company WhatsApp number

### Requirement: Home and shared components use the reference radius scale
The Home page and shared components SHALL apply the `modelo.html` border-radius scale through global tokens to every rounded surface and control, without changing Blog styles.

#### Scenario: Home and shared elements expose scale radii
- **WHEN** a visitor loads `/`
- **THEN** chat demo/closing CTA panels use 28px, side cards, chat bubble bodies, plan/method/sovereignty/guarantee cards and shared cards use 20px, FAQ panels use 16px, incoming bubble top-left and outgoing bubble top-right corners use 6px, form fields and small metric surfaces use 12px, and CTAs/buttons/floating WhatsApp use 9999px
- **AND** Header, Modals, Contact, Plans, Workflow, Service cards, FAQ details, CTA cards, chat demo, chat bubbles, and side cards consume the documented radius tokens instead of zero or hardcoded values
- **AND** Blog components, routes, and styles remain unchanged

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
