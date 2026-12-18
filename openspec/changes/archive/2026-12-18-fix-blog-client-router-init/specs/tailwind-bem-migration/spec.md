# Spec Delta

## ADDED Requirements

### Requirement: Legacy blog runtime style repair exception
The system SHALL allow this repair to restore only the enumerated legacy public-blog selectors in `global.css`. This bounded exception overrides Tailwind migration defaults for those selectors and MUST NOT authorize BEM in other components.

#### Scenario: Enumerated blog selectors receive legacy styles
- **WHEN** the repair adds rules for `.posts-grid`, `.post-card` and its existing elements, `.blog-section`, `.blog-status`, `.no-results-message`, `.blog-empty-message`, or `.blog-error-message`
- **THEN** those rules use existing design tokens and support responsive layout, interaction states, and both themes without introducing new color or typography tokens

#### Scenario: Exception does not expand BEM usage
- **WHEN** a new BEM selector outside the enumerated public-blog scope is proposed under this exception
- **THEN** structural validation rejects it and the component remains subject to the Tailwind utility-first requirements

#### Scenario: Runtime markup keeps its existing class contract
- **WHEN** blog cards or status states are rendered from client-side templates
- **THEN** their existing class names continue to match the restored styles without requiring runtime string concatenation or generated class names
