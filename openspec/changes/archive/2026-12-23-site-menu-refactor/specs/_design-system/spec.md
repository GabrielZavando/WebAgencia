# Spec Delta

## MODIFIED Requirements

### Requirement: Global radius scale matches modelo.html
The system SHALL define the `modelo.html` radius scale as global CSS custom properties and use it instead of ad-hoc radius values on Home and shared components.

#### Scenario: Radius tokens expose the reference scale
- **WHEN** `src/styles/global.css` and `docs/design/design-tokens.md` are inspected
- **THEN** they declare `--radius: 12px`, `--radius-sm: 6px`, `--radius-md: 16px`, `--radius-lg: 20px`, `--radius-xl: 28px`, and `--radius-full: 9999px`
- **AND** no `--radius-home-*` tokens or custom radius utility names remain in the radius implementation

#### Scenario: Shared and Home components consume radius tokens
- **WHEN** Home, Header, Contact, Plans, FAQ, CTA cards, floating WhatsApp, chat demo, chat bubbles, side cards, and form controls are styled
- **THEN** their rounded corners use the documented radius tokens rather than hardcoded zeros/pixels where a token exists
- **AND** Blog components, routes, and styles remain untouched
