# Spec Delta

## ADDED Requirements

### Requirement: Latest published article featured section
The `/blog` page SHALL render a featured section directly below the Blog banner showing the published article with the most recent publication date, and MUST exclude that same article from the main posts grid. Publication dates SHALL use `published_at` with the existing `created_at`/`updated_at` fallback already exposed as the blog view's publication timestamp.

#### Scenario: Featured article is selected by publication date
- **GIVEN** the blog has several published articles with different publication dates
- **WHEN** the listing finishes loading
- **THEN** the featured section displays the article with the latest timestamp
- **AND** that article does not appear among the main grid cards

#### Scenario: Featured article shows its content and metadata
- **GIVEN** a selected latest article with title, content, category, publication date, and a resolved cover URL
- **WHEN** the featured section renders
- **THEN** it shows the title as a heading, a category badge, the publication date in short format, a derived excerpt, the cover image as the article link target for keyboard users, and a `Leer artículo` call to action linking to `/blog/<slug>`

#### Scenario: Missing badge or cover degrades gracefully
- **GIVEN** the latest article has no resolved category or no `cover_url`
- **WHEN** the featured section renders
- **THEN** the category badge is omitted without leaving an empty element
- **AND** the featured card uses the default blog banner image as its cover

#### Scenario: No published articles
- **GIVEN** the public articles request returns an empty list
- **WHEN** the listing resolves
- **THEN** the featured section is not shown and the existing empty-state message is displayed

### Requirement: Featured section respects active search and category filters
The latest-article featured section SHALL be hidden whenever a search query (`q`) or category filter (`category`) is active, and SHALL reappear when no filter is active. Filtering SHALL continue to operate on the main grid cards only.

#### Scenario: Search query hides the featured section
- **GIVEN** the featured section is visible on `/blog`
- **WHEN** the visitor types a non-empty search query or loads `/blog?q=<term>`
- **THEN** the featured section is hidden and only matching grid cards are considered for the no-results state

#### Scenario: Category filter hides the featured section
- **GIVEN** the visitor loads `/blog?category=<category>`
- **WHEN** the listing finishes loading
- **THEN** the featured section is hidden and the existing grid category filtering remains unchanged

#### Scenario: Clearing filters restores the featured section
- **GIVEN** the featured section is hidden because a search query or category filter is active
- **WHEN** the visitor clears the query and no category filter remains
- **THEN** the featured section becomes visible again

### Requirement: Featured section handles loading, error, cache, and navigation states
The featured section SHALL present a loading skeleton while blog posts load, MUST stay hidden during request-error handling, SHALL render from the existing session cache without an additional articles request, and SHALL render exactly once after client-side navigation back to `/blog`.

#### Scenario: Loading skeleton before content
- **GIVEN** session storage has no valid blog cache
- **WHEN** the visitor opens `/blog`
- **THEN** a loading skeleton is shown in the featured area until the listing resolves
- **AND** the resolved featured article replaces the skeleton

#### Scenario: Request error keeps the featured section hidden
- **GIVEN** the articles request fails
- **WHEN** the existing error state renders with its retry action
- **THEN** the featured section is hidden
- **AND** a successful retry renders the featured article alongside the grid

#### Scenario: Cached and soft-navigated blog renders one featured section
- **GIVEN** the visitor already loaded `/blog` within the session cache window or navigated away and back without a full reload
- **WHEN** the listing renders again
- **THEN** the featured section shows one latest article without duplicating its markup

### Requirement: Featured section is responsive and accessible
The featured section SHALL use a two-column image/content layout on desktop and a single stacked column on mobile, MUST NOT cause horizontal overflow at 320px and 375px viewports, and MUST meet WCAG AA contrast with visible keyboard focus. It MUST NOT introduce a second `<h1>` on `/blog`.

#### Scenario: Desktop and mobile layouts
- **GIVEN** the featured section renders on a desktop viewport
- **WHEN** its layout is measured
- **THEN** image and content appear side by side
- **AND** on a 320px or 375px viewport they stack without horizontal page overflow

#### Scenario: Heading structure and keyboard access
- **WHEN** a visitor navigates `/blog` with a keyboard
- **THEN** the page still exposes exactly one content `<h1>` and the featured title uses a lower heading level
- **AND** the featured links are focusable with a visible focus indicator
- **AND** text and the call to action meet WCAG AA contrast
