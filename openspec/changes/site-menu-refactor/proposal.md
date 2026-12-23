# Proposal

## Why

The public site still exposes legacy Services, Methodology, and Diagnostic routes and a split navigation menu that no longer matches the current offer. Contact is embedded in Home under `#contacto` instead of living at its own `/contacto` URL. Consolidating navigation and removing obsolete pages/components reduces dead weight, removes stale diagnostic API/Frontend contracts, and makes contact capture discoverable and consistent across the site.

## What Changes

- **BREAKING** Align `src/data/menu.json` (`menuItems` and `homeMenuItems`) to the target public menu:
  - Inicio `/`
  - Método `/#metodo`
  - Planes `/#planes`
  - FAQ `/#faq`
  - Blog `/blog`
  - Contacto `/contacto`
- **BREAKING** Delete public pages `/servicios`, `/metodologia`, and `/diagnostico`. Deleted URLs return 404 directly; no redirects are added.
- **BREAKING** Move the contact form so it lives exclusively on `/contacto`:
  - Create `apps/web/src/pages/contacto.astro` using `MainLayout` + `Contact.astro`.
  - Remove the embedded `<Contact />` from Home.
  - Point Home and plan CTAs to `/contacto`.
- Remove the obsolete `/diagnostico` frontend page/script and its capture contract/model. No backend `/api/v1/diagnostico` route exists in the current API codebase; remove the remaining future `DiagnosticSubmission` documentation data model and stale references.
- Delete components tied to the removed routes: `Services.astro`, `SolucionesModulares.astro`, `PackWebProfesional.astro`, `PackSistemas.astro`, `MetodologiaCTP.astro`, `ServiceCard.astro`, `ServicesLanding.astro`, `Workflow.astro`, `About.astro`, `components/metodologia/GeneralVision.astro`, `DetailedPipeline.astro`, `ChangeManagement.astro`, `MaturitySpiral.astro`, and `shared/Modal.astro`.
- Delete obsolete scripts (`diagnostico-form.ts`, `metodologia.ts`), data (`services.json`), bundled images (`servicios-banner.webp`, `metodologia-banner.webp`), and stale `servicesUrl` company config.
- Update shared Header/menu behavior, Schema JSON-LD navigation, sitemap static page list (`/contacto` added; deleted routes removed), Banner CTA, and related tests/documentation.
- Preserve `/blog`, `/blog/:slug`, `/404`, `/sitemap.xml`, `/politica-de-privacidad`, `Banner.astro`, `ModalMessage.astro`, and `Contact.astro`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-public`: Public route inventory, target navigation menu, standalone `/contacto` page, and removal of obsolete pages/anchors/components from public behavior.
- `lead-capture`: Contact form is hosted exclusively on `/contacto`; remove obsolete diagnostic capture contract and its incomplete data model.
- `blog-content`: Sitemap static page inventory changes (remove deleted routes, add `/contacto`).
- `_design-system`: Radius-token requirement no longer references components deleted with `/servicios`, `/metodologia`, and `/diagnostico`.
- `tailwind-bem-migration`: Remove orphan-component requirements tied to deleted Services/Methodology components.

## Impact

- Affected app areas: `apps/web` pages, landing/shared/metodologia components, scripts, local data, assets, config, tests, and docs.
- API: no `/api/v1/diagnostico` endpoint exists to remove; existing `POST /api/v1/leads/contact` remains the sole public lead-capture endpoint. `docs/data-model.md` drops the future `DiagnosticSubmission` model.
- SEO/URL behavior: `/servicios`, `/metodologia`, and `/diagnostico` return 404 with no redirect configuration.
- Tests: smoke, validation E2E, sitemap-builder, component, and radius-token tests must be updated to the new routes and component inventory.
