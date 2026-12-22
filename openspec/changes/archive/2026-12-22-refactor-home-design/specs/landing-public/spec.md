# Spec Delta

## ADDED Requirements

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
