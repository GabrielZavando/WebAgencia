# Spec Delta

## ADDED Requirements

### Requirement: Blog routes render after soft navigation
The public blog list and article detail SHALL load and render their current route's content when reached through client-side navigation, not only through a full document load.

#### Scenario: Blog list reached from another public page
- **GIVEN** a visitor starts on a different public page
- **WHEN** the visitor follows an internal link to `/blog` without a full document reload
- **THEN** the skeletons are replaced by published post cards or the appropriate empty/error state

#### Scenario: Article reached from the blog list
- **GIVEN** published post cards are visible on `/blog`
- **WHEN** the visitor follows a post link without a full document reload
- **THEN** the requested article's banner, content, metadata, document title, and description reflect that article's slug

#### Scenario: Visitor returns to the blog list
- **GIVEN** a visitor has navigated from the list to an article
- **WHEN** the visitor returns to `/blog` through client-side navigation
- **THEN** the list renders again from valid session cache or a fresh request without duplicate cards or handlers

### Requirement: Runtime post cards are visibly revealed
Dynamically rendered post cards SHALL reach a computed visible state after rendering and MUST NOT remain at zero opacity because they missed initial page setup.

#### Scenario: Post cards render after asynchronous loading
- **WHEN** the blog inserts fetched post cards into the listing
- **THEN** every card eligible for viewport reveal reaches computed opacity `1`

#### Scenario: Existing reveal behavior remains intact
- **WHEN** the blog page renders its static banner content and dynamic cards
- **THEN** both use the shared reveal behavior without preventing either from becoming visible

### Requirement: Blog listing has a responsive card layout
The blog listing SHALL present runtime post cards in a responsive grid with readable card content, media, metadata, calls to action, and hover/focus affordances.

#### Scenario: Listing on a narrow viewport
- **GIVEN** a viewport width of 375px
- **WHEN** published post cards are rendered
- **THEN** cards fit in a single-column layout without horizontal page overflow

#### Scenario: Listing on a desktop viewport
- **GIVEN** a desktop viewport and at least two published posts
- **WHEN** the listing is rendered
- **THEN** the posts are distributed across multiple grid columns with consistent spacing

#### Scenario: Card interaction affordance
- **WHEN** a visitor hovers or keyboard-focuses an interactive card element
- **THEN** the card or link exposes a visible affordance without obscuring its content or changing the page layout

### Requirement: Blog status states are readable and styled
Blog loading, empty, error, retry, and no-results states SHALL be visibly styled and readable in both supported themes.

#### Scenario: Empty or error state replaces loading
- **WHEN** the blog finishes with no published posts or a failed request
- **THEN** the corresponding empty or error message is visible in a readable container instead of an unstyled text fragment

#### Scenario: Existing search behavior displays no results
- **WHEN** the existing search/filter behavior displays the no-results element
- **THEN** the message has readable, visible styling and does not overlap the listing

#### Scenario: Retry remains available after navigation
- **GIVEN** the blog shows its request-error state after client-side navigation
- **WHEN** the visitor activates retry once
- **THEN** exactly one recovery attempt starts and its result replaces the error state
