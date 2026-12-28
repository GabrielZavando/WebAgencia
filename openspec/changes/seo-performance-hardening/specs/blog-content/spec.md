# Spec Delta

## MODIFIED Requirements

### Requirement: Blog index banner uses compact dark redesign
The Blog index `/blog` SHALL render a compact, flat `#24053D` banner with no photo background and no `70vh` hero height. Its single heading SHALL be `Bitácora para negocios que nunca cierran.` with `nunca cierran.` in `#FF0181`, and it MUST NOT render a separate subtitle. The article-detail banner and listing behavior remain unchanged.

#### Scenario: Blog index heading and accent match the reference
- **WHEN** a visitor loads `/blog`
- **THEN** the banner exposes the heading `Bitácora para negocios que nunca cierran.`
- **AND** the text `nunca cierran.` uses the `#FF0181` accent color
- **AND** the banner renders no separate subtitle element
- **AND** the document contains exactly one `<h1>`, which is the Blog banner title

#### Scenario: Blog index banner is compact and flat
- **WHEN** the `/blog` banner renders
- **THEN** its background is the flat `#24053D` surface with no background photo rendered
- **AND** its height is determined by content and padding rather than a `70vh` minimum height
- **AND** the banner content becomes visible during the existing reveal behavior

#### Scenario: Article-detail banner remains unchanged
- **WHEN** a visitor opens `/blog/<slug>`
- **THEN** the article-detail banner continues to use the existing cover or default blog banner image behavior
- **AND** the Blog index redesign does not alter article-detail routes or banner markup

### Requirement: Featured section is responsive and accessible
The featured section SHALL use a two-column image/content layout on desktop and a single stacked column on mobile, MUST NOT cause horizontal overflow at 320px and 375px viewports, and MUST meet WCAG AA contrast with visible keyboard focus. The `/blog` document MUST contain exactly one `<h1>`.

#### Scenario: Desktop and mobile layouts
- **GIVEN** the featured section renders on a desktop viewport
- **WHEN** its layout is measured
- **THEN** image and content appear side by side
- **AND** on a 320px or 375px viewport they stack without horizontal page overflow

#### Scenario: Heading structure and keyboard access
- **WHEN** a visitor navigates `/blog` with a keyboard
- **THEN** the document contains exactly one `<h1>` and the featured title uses a lower heading level
- **AND** the featured links are focusable with a visible focus indicator
- **AND** text and the call to action meet WCAG AA contrast

### Requirement: Blog listing uses a fixed-dark gallery surface and header
The `/blog` listing and its closing CTA SHALL render on a fixed `--color-dark` surface with white text regardless of `data-theme`, consistent with the fixed-dark Header and Blog banner. The listing SHALL show a gallery header row with an `<h2>` `Artículos recientes` on the left and an aquamarine counter on the right, outside `#postsGrid`.

#### Scenario: Listing surface is fixed dark in both themes
- **GIVEN** the site is rendered with `data-theme="light"` or `data-theme="dark"`
- **WHEN** a visitor opens `/blog`
- **THEN** the listing section and CTA render on the `--color-dark` background with white text in both themes

#### Scenario: Header shows heading and grid post count
- **GIVEN** the blog has published posts and one is excluded as the featured latest article
- **WHEN** the grid finishes rendering
- **THEN** the header shows `Artículos recientes` as an `<h2>` and a counter with the grid post count (excluding the featured article) formatted as `N artículos`

#### Scenario: Singular counter
- **GIVEN** the grid renders exactly one post after excluding the featured article
- **WHEN** the grid finishes rendering
- **THEN** the counter reads `1 artículo`

#### Scenario: Single page h1 is preserved
- **WHEN** `/blog` renders with posts
- **THEN** the document contains exactly one `<h1>`, which is the Blog banner title, and the listing/CTA headings are `<h2>` or `<h3>`
