# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Home redesign respects protected site surfaces
The Home redesign SHALL NOT change public blog routes, the existing logo asset or markup, or the site's Montserrat/Open Sans font stack and type scale. Later design changes MAY update Footer navigation and the Blog index banner as specified by their own requirements.

#### Scenario: Protected surfaces remain unchanged
- **WHEN** the public site is built
- **THEN** public blog routes remain available, the logo markup and asset are preserved, and all page typography retains the current Montserrat/Open Sans font stack and type scale

#### Scenario: Scoped Footer and Blog banner updates are allowed
- **WHEN** the Header/Blog redesign updates the Footer navigation and Blog index banner
- **THEN** the Footer keeps its existing structure while rendering the shared five-item menu
- **AND** the Blog listing, article detail, and search behavior remain intact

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
