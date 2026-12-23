# Spec Delta

## MODIFIED Requirements

### Requirement: Sitemap dinámico
The system **SHALL** generar `/sitemap.xml` (endpoint propio `src/pages/sitemap.xml.ts`)
que combina:
- Páginas estáticas: `/`, `/blog`, `/contacto`, `/politica-de-privacidad`
- URLs dinámicas `${PUBLIC_API_URL}/api/v1/articles?limit=100` (envelope `{ data, meta }`)
  filtradas por `status === 'published'`

#### Scenario: Build sitemap con posts
- **Given** el backend responde `200` con artículos publicados en `data`
- **When** se ejecuta el build
- **Then** el sitemap contiene todas las páginas estáticas vigentes + una entrada por post con
  `lastmod` derivado de `updated_at` o `created_at` (fechas ISO).

#### Scenario: Sitemap includes contact and omits removed routes
- **Given** el sitio se construye con las rutas públicas vigentes
- **When** se solicita `/sitemap.xml`
- **Then** el sitemap incluye `/contacto`
- **And** no contiene `/servicios`, `/metodologia` ni `/diagnostico`
