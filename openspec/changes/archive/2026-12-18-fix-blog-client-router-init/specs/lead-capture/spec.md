# Spec Delta

## ADDED Requirements

### Requirement: Contact form initializes after soft navigation
The public contact form SHALL provide its existing validation, character counting, submission timing, and feedback behavior when the landing page is reached through client-side navigation.

#### Scenario: Validation after soft navigation
- **GIVEN** a visitor reaches the landing page without a full document reload
- **WHEN** the visitor edits and blurs contact fields
- **THEN** inline validation, error clearing, character counting, and submit-button state respond as they do on a direct load

#### Scenario: Form timing belongs to the current page instance
- **GIVEN** a visitor has previously visited the landing page
- **WHEN** the visitor returns through client-side navigation and submits the new form
- **THEN** the minimum-fill-time check measures the current form instance rather than an earlier visit

### Requirement: Contact submission has no duplicate handlers
Each deliberate contact-form submission SHALL produce at most one in-flight lead request, including after repeated client-side visits to the landing page.

#### Scenario: Valid submission after repeated navigation
- **GIVEN** a visitor has left and returned to the landing page one or more times
- **WHEN** the visitor submits valid, non-spam contact data once
- **THEN** exactly one `POST /api/v1/leads/contact` request is issued and one success or error result is presented

#### Scenario: Existing protections remain effective
- **WHEN** a contact submission is attempted after client-side navigation
- **THEN** honeypot, cooldown, minimum-fill-time, content analysis, required-field validation, timeout, and Turnstile injection rules still apply before or during the request
