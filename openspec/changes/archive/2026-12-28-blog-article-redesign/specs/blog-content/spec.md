# Spec Delta

## MODIFIED Requirements

### Requirement: Article covers in the public blog
The public blog SHALL render each post's cover from the article's resolved `cover_url` when the API response provides one, and SHALL preserve the existing listing fallback behavior.

#### Scenario: Post card shows the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the blog list renders the post card
- **THEN** the card shows an image whose `src` is the `cover_url` value

#### Scenario: Post detail banner uses the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the user opens `/blog/<slug>`
- **THEN** the cover appears as a figure separate from the article header, with a 16:9 aspect ratio and `object-fit: cover`

#### Scenario: Post without cover falls back to the default banner
- **GIVEN** an article whose API response includes `cover_url: null`
- **WHEN** the blog renders the post detail
- **THEN** the independent cover figure uses the existing default blog banner image

#### Scenario: Cover caption is optional
- **GIVEN** no cover caption is available from the existing article content
- **WHEN** the independent cover figure renders
- **THEN** no empty caption element is rendered

### Requirement: Blog index banner uses compact dark redesign
The Blog index `/blog` SHALL render a compact, flat `#24053D` banner with no photo background and no `70vh` hero height. Its single heading SHALL be `Bitácora para negocios que nunca cierran.` with `nunca cierran.` in `#FF0181`, and it MUST NOT render a separate subtitle.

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
- **THEN** the article detail keeps its existing resolved-cover/default-image source behavior while rendering the redesigned title and metadata separately from the cover
- **AND** the Blog index banner and its markup remain unchanged

## ADDED Requirements

### Requirement: Blog article detail presents editorial metadata and summary
The article detail SHALL present a category badge when available, publication date, locally calculated reading time, one page-title `h1`, a derived summary, and an author row with avatar and copy-link action.

#### Scenario: Published article displays its metadata and summary
- **GIVEN** a published article with title, Tiptap content, category, publication date, and resolved cover
- **WHEN** a visitor opens `/blog/<slug>`
- **THEN** the detail displays category, publication date, reading time, title, derived summary, and the existing Gabriel Zavando byline with avatar
- **AND** the title uses 32px on mobile and 56px from the `md` breakpoint, with the existing Montserrat font
- **AND** the title is the document's only `h1`
- **AND** a keyboard-operable `Copiar enlace` action is available in the author row

#### Scenario: Missing optional category degrades without an empty badge
- **GIVEN** an article whose category cannot be resolved
- **WHEN** the article detail renders
- **THEN** no empty category badge is rendered and the remaining metadata is visible

#### Scenario: Copy-link action reports its result accessibly
- **WHEN** a visitor activates `Copiar enlace`
- **THEN** the current article URL is copied when the browser permits clipboard access
- **AND** the action's success or failure is conveyed through an accessible status message

### Requirement: Article reading time is derived locally
The article detail SHALL estimate reading time from the plain text of the Tiptap document at approximately 200 words per minute without changing the API contract.

#### Scenario: Reading time rounds up to a whole minute
- **GIVEN** a non-empty article body with a known number of words
- **WHEN** the detail calculates reading time
- **THEN** it displays the number of minutes rounded up at 200 words per minute, with a minimum of one minute

#### Scenario: Empty body has no fabricated reading estimate
- **GIVEN** an article body with no readable words
- **WHEN** the detail renders its metadata
- **THEN** no reading-time value is shown

### Requirement: Article detail does not render the listing search control
The article detail SHALL omit the listing search control while preserving the existing blog-listing search and category-filter behavior.

#### Scenario: Search is not shown on article detail
- **WHEN** a visitor opens `/blog/<slug>`
- **THEN** no listing search input or search form is rendered on the article page
- **AND** the `/blog` listing retains its existing search and category-filter behavior

### Requirement: Article body follows an accessible editorial hierarchy
The article detail SHALL render supported standard Tiptap content in a max-width editorial column and maintain heading hierarchy beneath the page title. Use Open Sans at 18px/28px for the lead paragraph and 15px/24px for regular paragraphs; use Montserrat at 22px/28px for `h2` headings.

#### Scenario: Standard Tiptap nodes remain readable
- **GIVEN** an article body containing paragraphs, headings, lists, blockquotes, images, and code blocks
- **WHEN** the article detail renders
- **THEN** the body is constrained to an editorial column and applies the approved heading, paragraph, list, quote, image, and code treatments
- **AND** body content remains limited to supported standard Tiptap nodes

#### Scenario: Body headings do not create extra page-level headings
- **GIVEN** the Tiptap body includes a level-one heading
- **WHEN** it renders beneath the article title
- **THEN** it is presented at a body heading level below the page `h1`
- **AND** the document contains exactly one `h1`

#### Scenario: Inline images preserve accessible text alternatives
- **GIVEN** a Tiptap image includes an `alt` value or omits one
- **WHEN** the image renders in the article body
- **THEN** a provided alternative is preserved and an omitted alternative is represented by an empty `alt` attribute
- **AND** the image scales within the editorial column without horizontal overflow

### Requirement: Article detail closing sections provide contact and related reading
The article detail SHALL provide a static editorial CTA and up to three related published articles without modifying the blog listing components or search behavior.

#### Scenario: CTA presents two actions with a 4:3 image
- **WHEN** an article detail finishes rendering
- **THEN** its editorial CTA includes a 4:3 image, an action to schedule a session, and an action to return to `/blog`
- **AND** the CTA stacks without horizontal overflow on narrow viewports

#### Scenario: Related articles exclude the current article and sort by publication date
- **GIVEN** other published articles are available
- **WHEN** the article detail renders its related section
- **THEN** it shows up to three articles excluding the current slug, ordered by `publishedAt` descending
- **AND** each item links to its article detail

#### Scenario: Related section degrades when no other article exists
- **GIVEN** no other published article is available
- **WHEN** the article detail renders
- **THEN** it omits the related section without showing an empty placeholder

#### Scenario: Related article request failure does not block the article
- **GIVEN** the related article list cannot be loaded
- **WHEN** the article detail finishes rendering
- **THEN** the article content and CTA remain usable and the related section is omitted

### Requirement: Article detail is responsive and keyboard accessible
The article detail SHALL remain usable at 320px and 375px, expose meaningful image alternatives and visible keyboard focus, and meet WCAG AA text contrast using existing design tokens.

#### Scenario: Mobile article has no horizontal overflow
- **GIVEN** a viewport width of 320px or 375px
- **WHEN** an article detail renders its header, cover, body, CTA, and related articles
- **THEN** each section fits the viewport without horizontal page overflow and the CTA actions stack as needed

#### Scenario: Interactive article controls expose keyboard focus
- **WHEN** a visitor navigates the article detail using a keyboard
- **THEN** copy, article links, CTA actions, and any floating action have visible focus indicators and accessible names

#### Scenario: Article text and links meet contrast requirements
- **WHEN** the article detail renders with its fixed dark surface
- **THEN** body text, metadata, links, badges, and CTA text meet WCAG AA contrast against their rendered backgrounds

### Requirement: Article detail remains compatible with client-side navigation
The redesigned article detail SHALL load the requested article on direct visits and Astro client-side navigation without stale content or duplicate controls.

#### Scenario: Article detail reached through soft navigation
- **GIVEN** a visitor navigates from another public page to `/blog/<slug>` without a full reload
- **WHEN** the article request completes
- **THEN** the detail's title, metadata, content, cover, CTA, and related articles match the requested slug
- **AND** the page title and meta description reflect that article

#### Scenario: Stale detail response does not replace the current page
- **GIVEN** an article request remains pending while the visitor leaves the route
- **WHEN** the response resolves after navigation
- **THEN** it does not insert article content or controls into the current page
