# Spec Delta

## ADDED Requirements

### Requirement: Blog index banner uses compact dark redesign
The Blog index `/blog` SHALL render a compact, flat `#24053D` banner with no photo background and no `70vh` hero height. Its single content heading SHALL be `Bitácora para negocios que nunca cierran.` with `nunca cierran.` in `#FF0181`, and it MUST NOT render a separate subtitle. The article-detail banner and listing behavior remain unchanged.

#### Scenario: Blog index heading and accent match the reference
- **WHEN** a visitor loads `/blog`
- **THEN** the banner exposes the heading `Bitácora para negocios que nunca cierran.`
- **AND** the text `nunca cierran.` uses the `#FF0181` accent color
- **AND** the banner renders no separate subtitle element
- **AND** the page contains exactly one content `<h1>` outside the shared Header logo

#### Scenario: Blog index banner is compact and flat
- **WHEN** the `/blog` banner renders
- **THEN** its background is the flat `#24053D` surface with no background photo rendered
- **AND** its height is determined by content and padding rather than a `70vh` minimum height
- **AND** the banner content becomes visible during the existing reveal behavior

#### Scenario: Article-detail banner remains unchanged
- **WHEN** a visitor opens `/blog/<slug>`
- **THEN** the article-detail banner continues to use the existing cover or default blog banner image behavior
- **AND** the Blog index redesign does not alter article-detail routes or banner markup

### Requirement: Blog index search pill places the magnifier inside the Buscar button
The Blog index banner SHALL present a pill-shaped search control with a `#2D0A4A` surface and a pill `Buscar` submit button using `#C40062`. The magnifying-glass icon MUST be rendered inside the `Buscar` button and NOT inside the input. The input MUST use the placeholder `Busca por tema, rubro o palabra clave…`.

#### Scenario: Pill search structure and icon placement
- **WHEN** a visitor loads `/blog`
- **THEN** the banner contains a pill-shaped search form with one text input and one `Buscar` submit button
- **AND** the magnifying-glass icon is rendered inside the `Buscar` button
- **AND** the input contains no magnifying-glass icon
- **AND** the input placeholder reads `Busca por tema, rubro o palabra clave…`

#### Scenario: Existing search filtering remains intact
- **WHEN** a visitor types a query or submits the `Buscar` button on `/blog`
- **THEN** post cards filter by title or category exactly as before
- **AND** the `q` URL parameter updates as before
- **AND** the no-results state appears when no card matches

#### Scenario: Category query filtering remains intact
- **WHEN** a visitor loads `/blog?category=<category>`
- **THEN** the existing category filtering continues to hide non-matching cards

#### Scenario: Pill search is accessible and responsive
- **WHEN** the search control is rendered on desktop and narrow viewports
- **THEN** the form exposes an accessible search landmark and name, the input has an accessible label, and the decorative icon is hidden from assistive technology
- **AND** the control remains operable with visible keyboard focus and does not cause horizontal overflow at `320px` or `375px`
- **AND** text and button contrast meets WCAG AA
