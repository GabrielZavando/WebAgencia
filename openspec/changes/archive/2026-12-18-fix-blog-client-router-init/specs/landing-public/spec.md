# Spec Delta

## ADDED Requirements

### Requirement: Pricing controls work after soft navigation
The landing pricing period switch SHALL initialize on direct loads and client-side arrivals, preserving its existing six-month default and all dependent price displays.

#### Scenario: Pricing switch used after arriving from another page
- **GIVEN** a visitor reaches the landing page through client-side navigation
- **WHEN** the visitor changes the pricing period
- **THEN** labels, amounts, periods, totals, and savings update to the selected period exactly once

#### Scenario: Pricing control is revisited
- **WHEN** a visitor leaves and returns to the landing page through client-side navigation
- **THEN** the switch starts in a consistent state and one change event produces one complete price update

### Requirement: Modal messages work after soft navigation
Pages containing modal-message dialogs SHALL provide open, update, close, keyboard, and focus-restoration behavior after both direct loads and client-side navigation.

#### Scenario: Feedback modal opened after soft navigation
- **GIVEN** a visitor arrives at a page containing modal messages without a full document reload
- **WHEN** application behavior requests a modal with updated text
- **THEN** the current page's dialog opens with that text and exposes its dialog semantics

#### Scenario: Modal closes through supported interactions
- **GIVEN** a modal message is open after client-side navigation
- **WHEN** the visitor uses its close button, acknowledgement button, backdrop, or Escape key
- **THEN** the dialog closes once and focus returns to the previously focused element when available

#### Scenario: Repeated visits do not duplicate modal behavior
- **WHEN** a visitor repeatedly leaves and returns to a page containing modal messages
- **THEN** one open or close request produces one effective transition without stale dialogs or duplicated global handlers
