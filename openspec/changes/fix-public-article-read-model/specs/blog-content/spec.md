# Spec Delta

## ADDED Requirements

### Requirement: Article covers in the public blog
The public blog SHALL render each post's cover from the article's resolved `cover_url` when the API response provides one, and SHALL fall back to the default blog banner when `cover_url` is null.

#### Scenario: Post card shows the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the blog list renders the post card
- **THEN** the card shows an image whose `src` is the `cover_url` value

#### Scenario: Post detail banner uses the resolved cover
- **GIVEN** an article whose API response includes a non-null `cover_url`
- **WHEN** the user opens `/blog/<slug>`
- **THEN** the detail banner shows the `cover_url` image

#### Scenario: Post without cover falls back to the default banner
- **GIVEN** an article whose API response includes `cover_url: null`
- **WHEN** the blog renders the post
- **THEN** the list card shows no image element and the detail banner uses the default blog banner image

### Requirement: Publication date display
The public blog SHALL display each post's publication date from the article's `published_at` when present, falling back to `created_at` and then `updated_at` for legacy articles that were published before `published_at` existed.

#### Scenario: Post published through the new field shows its publication date
- **GIVEN** an article whose API response includes a non-null `published_at`
- **WHEN** the blog renders the post
- **THEN** the displayed date is derived from `published_at`

#### Scenario: Legacy post falls back to created_at
- **GIVEN** an article whose API response has `published_at: null` and a non-null `created_at`
- **WHEN** the blog renders the post
- **THEN** the displayed date is derived from `created_at`
