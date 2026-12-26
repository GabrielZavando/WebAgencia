# Spec Delta

## ADDED Requirements

### Requirement: Header and Blog banner design tokens
The system SHALL declare and document shared semantic tokens for the Header and Blog banner redesign: header background `#23053D`, header divider `#34194C`, banner background `#24053D`, search surface `#2D0A4A`, action/CTA `#C40062`, plus accent reuse for `#FF0181` and `#01FFE1`. Components SHALL consume tokens through Tailwind utilities and MUST NOT use raw hex literals or inline styles.

#### Scenario: Tokens are declared and documented
- **WHEN** `src/styles/global.css` and `docs/design/design-tokens.md` are inspected
- **THEN** the Header/Blog banner tokens are declared with the specified values
- **AND** each token is documented in `docs/design/design-tokens.md` with its intended use

#### Scenario: Header and Blog banner consume tokens only
- **WHEN** the Header, Blog index banner, and pill Search variant are inspected
- **THEN** their colors come from documented semantic tokens or Tailwind utilities mapped to those tokens
- **AND** no raw hex literal or inline color style appears in the component markup

#### Scenario: Typography and scale remain unchanged
- **WHEN** the redesigned Header and Blog banner are rendered
- **THEN** headings and navigation use Montserrat, body and input text use Open Sans, and font sizes use the existing `--text-*` scale
- **AND** no new font family token or new typography scale is introduced

#### Scenario: New surfaces meet WCAG AA
- **WHEN** Header navigation, CTA, Blog banner heading, placeholder, and `Buscar` button render
- **THEN** text and interactive controls meet WCAG AA contrast (4.5:1 normal text, 3:1 large text)
- **AND** interactive controls expose a visible focus state

## MODIFIED Requirements

### Requirement: Theming
The system **SHALL** propagar el tema vía `data-theme="light|dark"` en `:root`. Components SHALL use theme-aware tokens except surfaces explicitly specified as fixed dark by documented design requirements; those fixed dark surfaces MUST use documented semantic tokens.

#### Scenario: Color hardcodeado por tema
- **Given** un componente temático usa `#FFFFFF` para texto en lugar de `var(--color-text)`
- **When** el usuario cambia a modo oscuro
- **Then** el componente debe ser refactorizado para usar variables CSS temáticas

#### Scenario: Persistencia de tema
- **Given** un usuario cambia o conserva un tema en `localStorage`
- **When** recarga la página
- **Then** el tema se mantiene desde `localStorage` o `prefers-color-scheme`

#### Scenario: Fixed dark Header and Blog banner surfaces
- **WHEN** the shared Header and Blog index banner render under either `light` or `dark` theme
- **THEN** they keep their documented fixed-dark appearance using semantic tokens
- **AND** the active `data-theme` value and theme-aware listing content remain intact

### Requirement: Home palette tokens are declared and scoped
The system SHALL make the approved Home palette available as documented semantic tokens without changing shared palette values. Neon Pink, Aquamarine, and Royal Violet SHALL also be reusable by the shared Header and Blog index banner redesign surfaces.

#### Scenario: Approved Home palette tokens are declared and scoped
- **GIVEN** the Home palette includes Neon Pink `#FF0181`, White `#FEFFFE`, Aquamarine `#01FFE1`, Royal Violet `#7C09D8`, and Dark Amethyst `#1D0033`
- **WHEN** the site incorporates those colors
- **THEN** Neon Pink, Aquamarine, and Royal Violet are declared as semantic tokens in `docs/design/design-tokens.md` and `src/styles/global.css`
- **AND** White and Dark Amethyst reuse the existing tokens
- **AND** the new tokens do not change the shared brand palette values

#### Scenario: Accent tokens may be reused by the Header and Blog banner
- **WHEN** the shared Header and Blog index banner consume Neon Pink `#FF0181` or Aquamarine `#01FFE1`
- **THEN** they do so through the documented semantic tokens without altering Home sections or the shared brand palette
