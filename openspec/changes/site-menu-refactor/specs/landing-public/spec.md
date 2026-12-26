# Spec Delta

## ADDED Requirements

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
The public site's Schema.org navigation data SHALL list only current public destinations, including `/blog` and `/contacto`, and MUST omit `/servicios`, `/metodologia`, and `/diagnostico`.

#### Scenario: Built HTML structured data has no obsolete URLs
- **WHEN** the JSON-LD navigation data in any built public page is inspected
- **THEN** it contains no URL for `/servicios`, `/metodologia`, or `/diagnostico`
- **AND** it includes the live `/contacto` destination

### Requirement: Supporting public routes remain available
The public site SHALL keep `/blog`, `/blog/:slug`, `/404`, `/sitemap.xml`, and `/politica-de-privacidad` available after removing obsolete pages.

#### Scenario: Supporting routes still resolve
- **WHEN** a visitor or crawler requests `/blog`, a published blog detail, `/404`, `/sitemap.xml`, or `/politica-de-privacidad`
- **THEN** the expected static page or existing response is served without regression

### Requirement: Public navigation exposes the target menu
The public Header navigation SHALL expose the target menu on Home and all other public pages while preserving the shared Header structure, existing logo markup, and access to Blog and Contact.

#### Scenario: Home navigation uses target destinations
- **WHEN** a visitor loads `/` and inspects the Header navigation
- **THEN** the navigation exposes Inicio `/`, Método `/#metodo`, Planes `/#planes`, FAQ `/#faq`, Blog `/blog`, and Contacto `/contacto`
- **AND** each anchor target exists on Home and the session CTA links to `/contacto`

#### Scenario: Navigation works after client-side arrival
- **GIVEN** a visitor reaches `/` through Astro client-side navigation
- **WHEN** the visitor activates a Home section link or the contact link
- **THEN** the target section or `/contacto` is reached and the shared Header remains operational

#### Scenario: Non-home pages use the same target navigation
- **WHEN** a visitor loads `/blog` or another non-home public page
- **THEN** the Header renders the same target menu with `/` and Home anchor links as specified

## MODIFIED Requirements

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

### Requirement: Home closing flow preserves contact lead capture
The redesigned closing flow SHALL route visitors to the standalone `/contacto` page while preserving the existing contact form and lead-capture behavior.

#### Scenario: Contact form remains reachable and submits
- **WHEN** a visitor follows a Home contact CTA to `/contacto` and submits valid contact details
- **THEN** the existing contact form sends one request to the public lead endpoint and presents its existing success or error feedback

#### Scenario: Contact form remains operational after client-side navigation
- **GIVEN** a visitor arrives at `/contacto` through client-side navigation
- **WHEN** the visitor validates and submits the contact form
- **THEN** its existing validation, anti-spam protections, Turnstile integration, and modal feedback remain operational without duplicate requests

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

## REMOVED Requirements

### Requirement: Home navigation targets existing section anchors
**Reason**: The target menu replaces the previous Home anchor set and removes the Services route; this requirement also asserted that `/servicios` remained reachable.
**Migration**: Use the `Public navigation exposes the target menu` requirement, which defines the target destinations for all public pages.

### Requirement: Datos de servicios y planes desde archivos JSON
**Reason**: `/servicios` and its local `services.json` dataset are removed by this change; Services components no longer render.
**Migration**: Plans remain sourced from `src/data/plans.json` at build time as required by the Home pricing requirements. No service data replacement is created.
