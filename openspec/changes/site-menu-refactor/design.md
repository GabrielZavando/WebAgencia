# Design

## Context

See `proposal.md` for motivation. Current constraints that shape implementation:

- `apps/web` is an Astro static build (`output: 'static'`) served by Nginx from `dist/`; `nginx.conf` only maps files and has no redirects.
- The Header renders `menu.json.menuItems` on non-Home pages and `homeMenuItems` on Home, then rewrites links client-side during Astro View Transitions.
- The contact form is `src/components/landing/Contact.astro`, currently embedded only by `pages/index.astro`; CTAs in `HomeHero.astro`, `ClosingCTA.astro`, and `plans.json` point to `#contacto` or `/#contacto`.
- Services, Methodology, and Diagnostic pages are the only consumers of the components/data/assets listed in the proposal. `Banner.astro` is still used by Blog pages; `ModalMessage.astro` is still used by `Contact.astro`.
- The API codebase currently has no `/api/v1/diagnostico` controller, service, repository, or model. The only diagnostic residue is the public client script, its page, docs, and the future `DiagnosticSubmission` entry in `docs/data-model.md`. The lead endpoint `POST /api/v1/leads/contact` stays unchanged.
- Several validation/E2E tests use `/servicios` as a navigation sentinel and assume the contact form exists on Home. They must be migrated to live routes and `/contacto`.

## Goals / Non-Goals

**Goals:**
- Serve exactly the target menu on all public pages and remove all links to obsolete routes.
- Serve `/contacto` as the only contact form page while preserving lead-capture behavior and anti-spam integration.
- Delete obsolete pages/components/scripts/data/assets and remove stale Schema.org, sitemap, config, docs, and test references.
- Keep `/blog`, `/blog/:slug`, `/404`, `/sitemap.xml`, `/politica-de-privacidad`, existing contact API contract, and shared Header/Footer/Logo behavior intact.

**Non-Goals:**
- No redirects for deleted routes; the 404 behavior is intentional.
- No visual redesign of Blog, Header, Footer, Contact form, or Home sections beyond removing the embedded contact form and updating links.
- No backend feature work beyond verifying and documenting that diagnostic capture is absent.
- No broad cleanup of unrelated legacy CSS rules unless directly required by deleted component tests/docs.

## Decisions

1. **Delete route files and leave 404 behavior to static hosting**
   - Remove `pages/servicios/`, `pages/metodologia/`, and `pages/diagnostico.astro`; do not add `redirects` to Astro config or Nginx. Built directory deletion means Nginx `try_files` returns 404.
   - Alternative: Astro/Nginx 301 redirects. Rejected by explicit product decision; old URLs must return 404.

2. **Extract Contact to `/contacto` by reusing `Contact.astro`**
   - Add `pages/contacto.astro` using `MainLayout` and `<Contact />` with page metadata. Remove the `<Contact />` import/usage from `pages/index.astro`.
   - Keep contact IDs/classes and client initialization inside `Contact.astro`; its validation, Turnstile, cooldown, timing, spam checks, modal feedback, and `POST /api/v1/leads/contact` behavior remain unchanged.
   - Update every contact CTA to `/contacto`: `menu.json`, `HomeHero.astro`, `ClosingCTA.astro`, and `plans.json` (`cta_contratar`).
   - Alternative: duplicate form markup on `/contacto` and Home. Rejected to keep one implementation and one lead-capture surface.

3. **Canonical target menu shared by `menuItems` and `homeMenuItems`**
   - Set both `menu.json` arrays to the same target order: Inicio `/`, Método `/#metodo`, Planes `/#planes`, FAQ `/#faq`, Blog `/blog`, Contacto `/contacto`.
   - Simplify Header rendering to consume one menu source (`menuItems`) instead of switching by pathname and rewriting nav DOM for Home; keep `homeMenuItems` synchronized in data for compatibility with the requested data shape.
   - Preserve client-side initialization and update scroll-spy to derive anchor targets from `/` links (`/#metodo`, `/#planes`, `/#faq`) and mark Inicio active at `/` / `#inicio`. Keep active-state handling for `/blog` and `/contacto` on non-Home pages.
   - Alternative: remove `homeMenuItems` entirely. Rejected because the change explicitly targets both keys and avoids breaking tests/contracts that inspect both arrays.

4. **Remove dead components/data/assets as dependency clusters**
   - Delete Services page + Services/Landing components, `ServiceCard`, `Modal` (only content-dialog consumer was `Services.astro`), `services.json`, and `servicios-banner.webp`.
   - Delete Methodology page + all `components/metodologia/*`, `scripts/metodologia.ts`, and `metodologia-banner.webp`.
   - Delete Diagnostic page + `scripts/diagnostico-form.ts`; remove the `DiagnosticSubmission` future model from `docs/data-model.md` and diagnostic references from design docs. No API source deletion is needed because no route exists; add verification that `POST /api/v1/diagnostico` returns 404 and no route/source references remain.
   - Delete already-orphaned `ServicesLanding.astro`, `Workflow.astro`, and `About.astro`.
   - Keep shared components with remaining consumers: `Banner.astro` (Blog), `ModalMessage.astro` (Contact), `Contact.astro`, plus Home/Blog components. Remove the `/diagnostico` CTA from `Banner.astro`.

5. **Keep supporting metadata consistent**
   - Update `Schema.astro` navigation JSON-LD to current live destinations (including `/contacto`) and remove obsolete URLs.
   - Update `sitemap-builder.ts` static paths to `/`, `/blog`, `/contacto`, `/politica-de-privacidad`; update unit tests accordingly.
   - Retire `companyConfig.servicesUrl` and its config test expectation if no consumers remain.
   - Update docs (`docs/design/design-components.md`, `docs/design/DESIGN.md`, `docs/data-model.md`) and affected tests to remove deleted components/routes/model references.

6. **TDD migration order**
   - Start with tests that describe target behavior: `/contacto` page renders form and Home does not; menu arrays/Header expose target links; obsolete routes return 404 in E2E/build validation; sitemap includes contact and omits old routes; Schema has no old URLs; deleted files/modules fail typecheck if referenced.
   - Update coupled tests first or alongside code removal: smoke, home-redesign, client-navigation, blog, contact, home-radius-tokens, Modal component tests, sitemap-builder, and any static validation guards.
   - Use `/blog` or `/contacto` instead of `/servicios` as the "other page" sentinel in soft-navigation tests; contact-flow tests should navigate to `/contacto`.

## Risks / Trade-offs

- **Deleted URLs lose SEO/bookmarks** → Accepted by product decision; old URLs return 404 with no redirect. Sitemap and structured data will advertise only live routes.
- **Tests assume contact form on Home or `/servicios` exists** → Update sentinel navigation to `/blog`/`/contacto` and move contact form assertions to `/contacto`; run full validation suite.
- **Static tests read deleted component files** (`ServiceCard.astro`, `Workflow.astro`, `Modal.astro`) → Update `home-radius-tokens.test.ts`, `hygiene.test.ts`, and `render.test.ts` to remove deleted-component/frozen expectations; retain coverage for live shared components.
- **Header scroll-spy regression after unifying menus** → Keep anchor matching derived from menu hrefs, add/adjust tests for active state after direct and soft navigation, and clean observers on `astro:before-preparation`.
- **Stale links in Schema/config/docs/global CSS** → Add grep-based verification for `/servicios`, `/metodologia`, `/diagnostico`, `services.json`, and `servicesUrl`; update docs and remove component consumers.
- **Duplicate `menuItems`/`homeMenuItems` drift** → Keep both updated in this change; tests assert both match target menu. Future cleanup may collapse them.

## Migration Plan

1. Update/add failing tests for target menu, `/contacto`, 404 routes, sitemap, structured data, and removed component references.
2. Create `contacto.astro`, remove Home embedding, update links/menu/Header/config/Schema/sitemap.
3. Delete obsolete pages/components/scripts/data/assets and update docs/tests.
4. Run web unit/validation tests, build, API tests/verification, and OpenSpec validation.
5. Deploy static build; no data migration or redirect map required. Rollback by reverting the change commit(s) and redeploying the previous static artifact.

## Open Questions

None.
