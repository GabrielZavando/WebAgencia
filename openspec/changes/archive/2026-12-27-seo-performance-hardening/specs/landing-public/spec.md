# Spec Delta

## MODIFIED Requirements

### Requirement: SEO básico
The system **SHALL** incluir `<title>`, `<meta name="description">`, Open Graph completo, Twitter Cards y Schema.org JSON-LD en cada página pública. Toda página pública MUST declarar `og:image` absoluto (usando una imagen social por defecto cuando no recibe una específica), `og:url` canónico, dimensiones/tipo/alt de la imagen y `twitter:card=summary_large_image`.

#### Scenario: Meta tags presentes en home
- **Given** el usuario accede a `/`
- **When** inspecciona el HTML
- **Then** encuentra `<title>`, `<meta name="description">`, og:title, og:description, og:image, og:url, twitter:card, twitter:title, twitter:description, twitter:image y un bloque `<script type="application/ld+json">` con datos de la organización.

#### Scenario: Default social image on pages without a page-specific image
- **WHEN** un visitante inspecciona el HTML de `/blog` o `/contacto`
- **THEN** `og:image` y `twitter:image` son la URL absoluta de `/og-default.jpg` en el origen del sitio
- **AND** `og:image:width` es `1200`, `og:image:height` es `630`, `og:image:type` es `image/jpeg` y `og:image:alt` no está vacío
- **AND** `og:url` coincide con la URL canónica de la página

#### Scenario: Twitter Card metadata is complete
- **WHEN** un visitante inspecciona el HTML de `/` o `/blog`
- **THEN** encuentra `twitter:card` con valor `summary_large_image`
- **AND** encuentra `twitter:title`, `twitter:description` y `twitter:image` con valores no vacíos derivados de los metadatos Open Graph

### Requirement: Home redesign respects protected site surfaces
The Home redesign SHALL NOT change public blog routes, the logo asset, the logo's visual styling, or the site's Montserrat/Open Sans font stack and type scale. The shared Header logo wrapper MAY be a non-heading element so the document exposes a single `<h1>`. Later design changes MAY update Footer navigation and the Blog index banner as specified by their own requirements.

#### Scenario: Protected surfaces remain unchanged
- **WHEN** the public site is built
- **THEN** public blog routes remain available, the logo asset and its class-based visual styling are preserved, and all page typography retains the current Montserrat/Open Sans font stack and type scale
- **AND** the logo remains an accessible link to `/`

#### Scenario: Scoped Footer and Blog banner updates are allowed
- **WHEN** the Header/Blog redesign updates the Footer navigation and Blog index banner
- **THEN** the Footer keeps its existing structure while rendering the shared five-item menu
- **AND** the Blog listing, article detail, and search behavior remain intact

### Requirement: Home has one primary content heading
The Home page SHALL expose exactly one `<h1>` in the document. The shared Header logo wrapper MUST NOT be a heading element.

#### Scenario: Home content heading is distinct from the shared logo
- **WHEN** a visitor loads `/`
- **THEN** the document contains exactly one `<h1>` and it is the Home hero heading
- **AND** the Header logo remains an accessible link to `/` without using heading semantics

### Requirement: Home Open Graph metadata uses local and canonical values
The Home page SHALL provide a 1200x630 JPEG Open Graph and Twitter image served from the site's own origin at `/og-default.jpg`, plus a canonical Open Graph URL.

#### Scenario: Home Open Graph image and URL are declared
- **WHEN** a visitor inspects the built Home document metadata
- **THEN** `og:image` and `twitter:image` reference the absolute URL of `/og-default.jpg` on the site's own origin
- **AND** `og:image:width` is `1200`, `og:image:height` is `630` and `og:image:type` is `image/jpeg`
- **AND** `og:url` matches the canonical URL for Home
