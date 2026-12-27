# Spec Delta

## ADDED Requirements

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
- **THEN** the only content `<h1>` remains the Blog banner title and the listing/CTA headings are `<h2>` or `<h3>`

### Requirement: Blog cards display category, author, and publication date
Each grid card SHALL present a category badge (omitted when the post has no category), the author byline, and the short publication date in its meta row, plus a white bold title, a muted excerpt, and a full-width pill `Leer artículo →` CTA linking to `/blog/<slug>`.

#### Scenario: Card renders full metadata
- **GIVEN** a published grid post with category, author, and publication date
- **WHEN** its card is rendered
- **THEN** the meta row contains the category badge, the author `Gabriel Zavando`, and a `<time>` element with `datetime` and short label such as `20 dic 2026`
- **AND** the card title is a heading linking to `/blog/<encoded-slug>`
- **AND** the CTA reads `Leer artículo` and links to `/blog/<encoded-slug>`

#### Scenario: Missing category is omitted
- **GIVEN** a grid post without a category
- **WHEN** its card is rendered
- **THEN** no empty badge element is rendered

#### Scenario: Badge tone is deterministic per category
- **GIVEN** two grid posts with the same category name
- **WHEN** their cards are rendered
- **THEN** both badges use the same approved brand accent palette
- **AND** a different category deterministically maps to one of the two brand palettes without per-render randomness

#### Scenario: Card text meets WCAG AA
- **WHEN** a grid card is rendered
- **THEN** the title, excerpt, meta text, badge text, and CTA text meet WCAG AA contrast against their backgrounds

### Requirement: Blog listing closing CTA section
The `/blog` page SHALL render a closing CTA card below the posts grid with a circular portrait image, the eyebrow `VALPARAÍSO · CHILE`, the `<h2>` headline `¿Conversamos sobre tu WhatsApp en 20 minutos?`, and a pill link `Agendar Sesión de Diagnóstico` pointing to `/contacto`.

#### Scenario: Closing CTA structure and copy
- **WHEN** `/blog` finishes rendering
- **THEN** a CTA card appears after the listing grid with the eyebrow `VALPARAÍSO · CHILE`
- **AND** an `<h2>` with the text `¿Conversamos sobre tu WhatsApp en 20 minutos?`
- **AND** a link labeled `Agendar Sesión de Diagnóstico` with `href="/contacto"`

#### Scenario: Circular portrait reserves space
- **WHEN** the closing CTA renders
- **THEN** the portrait is clipped to a circle with an aquamarine ring and has explicit width and height to avoid layout shift

#### Scenario: CTA is responsive and accessible
- **GIVEN** viewports of 320px and 375px
- **WHEN** `/blog` renders
- **THEN** the CTA stacks without horizontal page overflow and its text/button meet WCAG AA contrast

## MODIFIED Requirements

### Requirement: Blog listing has a responsive card layout
The blog listing SHALL present runtime post cards in a responsive grid on the fixed-dark listing surface: one column below 768px, two columns from 768px, and three columns from 1200px. Cards SHALL use the `--color-search-bg` surface, `--color-search-border` 1px border, `--radius-md` radius, 16:9 cover image, and hover/focus affordance without layout shift or overflow.

#### Scenario: Listing on a narrow viewport
- **GIVEN** a viewport width of 320px or 375px
- **WHEN** published post cards are rendered
- **THEN** cards stack in a single-column layout without horizontal page overflow

#### Scenario: Listing on a tablet viewport
- **GIVEN** a viewport width of 768px
- **WHEN** published post cards are rendered
- **THEN** the grid exposes two column tracks

#### Scenario: Listing on a desktop viewport
- **GIVEN** a desktop viewport (1200px or wider) and at least one published grid post
- **WHEN** the listing is rendered
- **THEN** the posts are distributed across three grid column tracks with consistent spacing

#### Scenario: Card interaction affordance
- **WHEN** a visitor hovers or keyboard-focuses an interactive card element
- **THEN** the card or link exposes a visible affordance without obscuring its content or changing the page layout
- **AND** transitions are disabled under `prefers-reduced-motion: reduce`

#### Scenario: Existing filtering hooks remain intact
- **GIVEN** cards rendered into `#postsGrid`
- **WHEN** the existing search or `?category=` filtering runs
- **THEN** cards still expose `.post-card`, `data-title`, `data-category`, and the existing title/meta/category/excerpt/CTA hooks so filtering continues to hide and show cards without changes to the search logic
