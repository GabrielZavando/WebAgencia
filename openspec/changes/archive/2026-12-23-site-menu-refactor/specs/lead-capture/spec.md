# Spec Delta

## ADDED Requirements

### Requirement: Diagnostic capture is retired
The system SHALL NOT expose a diagnostic capture flow. The frontend MUST NOT ship a `/diagnostico` page or diagnostic form script, and the backend MUST NOT expose `POST /api/v1/diagnostico` or persist diagnostic submissions.

#### Scenario: Removed diagnostic endpoint is unavailable
- **WHEN** a client sends `POST /api/v1/diagnostico`
- **THEN** the API returns HTTP 404
- **AND** no diagnostic submission is persisted

#### Scenario: Built public site contains no diagnostic flow
- **WHEN** the static public build is inspected
- **THEN** it contains no `/diagnostico` page, no diagnostic custom element or script, and no request targeting `/api/v1/diagnostico`

#### Scenario: Diagnostic model documentation is absent
- **WHEN** the data model documentation is inspected
- **THEN** it contains no `DiagnosticSubmission` entity or diagnostic submission contract

## MODIFIED Requirements

### Requirement: Contact form initializes after soft navigation
The public contact form SHALL provide its existing validation, character counting, submission timing, and feedback behavior on `/contacto` when that page is reached through client-side navigation.

#### Scenario: Validation after soft navigation
- **GIVEN** a visitor reaches `/contacto` without a full document reload
- **WHEN** the visitor edits and blurs contact fields
- **THEN** inline validation, error clearing, character counting, and submit-button state respond as they do on a direct load

#### Scenario: Form timing belongs to the current page instance
- **GIVEN** a visitor has previously visited `/contacto`
- **WHEN** the visitor returns through client-side navigation and submits the new form
- **THEN** the minimum-fill-time check measures the current form instance rather than an earlier visit

### Requirement: Contact submission has no duplicate handlers
Each deliberate contact-form submission SHALL produce at most one in-flight lead request, including after repeated client-side visits to `/contacto`.

#### Scenario: Valid submission after repeated navigation
- **GIVEN** a visitor has left and returned to `/contacto` one or more times
- **WHEN** the visitor submits valid, non-spam contact data once
- **THEN** exactly one `POST /api/v1/leads/contact` request is issued and one success or error result is presented

#### Scenario: Existing protections remain effective
- **WHEN** a contact submission is attempted after client-side navigation
- **THEN** honeypot, cooldown, minimum-fill-time, content analysis, required-field validation, timeout, and Turnstile injection rules still apply before or during the request
