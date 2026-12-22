# Spec Delta

## ADDED Requirements

### Requirement: Home palette tokens are declared and scoped
The system SHALL make the approved Home palette available as documented semantic tokens without changing shared palette values.

#### Scenario: Approved Home palette tokens are declared and scoped
- **GIVEN** the Home palette includes Neon Pink `#FF0181`, White `#FEFFFE`, Aquamarine `#01FFE1`, Royal Violet `#7C09D8`, and Dark Amethyst `#1D0033`
- **WHEN** the site incorporates those colors
- **THEN** Neon Pink, Aquamarine, and Royal Violet are declared as semantic tokens in `docs/design/design-tokens.md` and `src/styles/global.css`
- **AND** White and Dark Amethyst reuse the existing tokens
- **AND** the new tokens are used only on Home and do not alter the visual palette of other routes

### Requirement: Global radius scale matches modelo.html
The system SHALL define the `modelo.html` radius scale as global CSS custom properties and use it instead of ad-hoc radius values on Home and shared components.

#### Scenario: Radius tokens expose the reference scale
- **WHEN** `src/styles/global.css` and `docs/design/design-tokens.md` are inspected
- **THEN** they declare `--radius: 12px`, `--radius-sm: 6px`, `--radius-md: 16px`, `--radius-lg: 20px`, `--radius-xl: 28px`, and `--radius-full: 9999px`
- **AND** no `--radius-home-*` tokens or custom radius utility names remain in the radius implementation

#### Scenario: Shared and Home components consume radius tokens
- **WHEN** Home, Header, Modals, Contact, Plans, Workflow, Service cards, FAQ, CTA cards, floating WhatsApp, chat demo, chat bubbles, side cards, and form controls are styled
- **THEN** their rounded corners use the documented radius tokens rather than hardcoded zeros/pixels where a token exists
- **AND** Blog components, routes, and styles remain untouched
