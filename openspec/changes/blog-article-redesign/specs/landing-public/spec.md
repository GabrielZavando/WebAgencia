# Spec Delta

## ADDED Requirements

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
