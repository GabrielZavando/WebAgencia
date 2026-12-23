# Tasks

## 1. Standalone contact page and CTA migration

- [x] 1.1 Add/update failing Vitest/Playwright coverage asserting `/contacto` serves the contact form and Home no longer renders `#contactForm` or `#contacto`; run the targeted tests and confirm they fail before implementation.
- [x] 1.2 Create `apps/web/src/pages/contacto.astro` using `MainLayout` + `Contact.astro`, remove `Contact` import/usage from `apps/web/src/pages/index.astro`, and verify the new contact-route tests pass.
- [x] 1.3 Update Home/plan contact links to `/contacto` in `HomeHero.astro`, `ClosingCTA.astro`, and `data/plans.json`, and verify no `#contacto` or `/#contacto` link remains in live source unless intentionally inside the contact page section id.
- [x] 1.4 Migrate contact validation/submission E2E tests (`tests/validation/e2e/contact.test.ts`, contact assertions in `home-redesign.test.ts`, and modal/contact flows in `client-navigation.test.ts`) to navigate to `/contacto`; verify they pass against the new page and `POST /api/v1/leads/contact` remains the only submitted endpoint.
- [x] 1.5 Update contact-related documentation references (e.g. `docs/design/design-components.md` Contact section and Header navigation notes) to describe `/contacto` as the exclusive host; verify docs contain no stale `#contacto`/Home-embedded claims.

## 2. Target menu, Header, metadata, sitemap, and config

- [x] 2.1 Add/update failing unit/render tests for `menu.json` (`menuItems` and `homeMenuItems` both equal the target order Inicio `/`, Método `/#metodo`, Planes `/#planes`, FAQ `/#faq`, Blog `/blog`, Contacto `/contacto`), Header navigation rendering/active behavior, Schema JSON-LD (no obsolete URLs, includes `/contacto`), sitemap static routes (`/contacto` added; `/servicios`, `/metodologia`, `/diagnostico` removed), and absence of `servicesUrl`; verify tests fail first.
- [x] 2.2 Update `apps/web/src/data/menu.json` to the target menu in both arrays, simplify `Header.astro` to one menu source while preserving scroll-spy/anchor and soft-navigation behavior, and verify Header/menu tests pass.
- [x] 2.3 Update `Schema.astro` navigation JSON-LD, `lib/sitemap-builder.ts` and its tests, `config/company.config.ts` + config type/spec to retire `servicesUrl`, and remove the `/diagnostico` CTA from `Banner.astro`; verify targeted metadata/config/sitemap tests pass.
- [x] 2.4 Update navigation/sitemap documentation in `docs/design/design-components.md` and any affected design docs (`docs/design/DESIGN.md`) to match the target menu/routes; verify no documented `/servicios`, `/metodologia`, or `/diagnostico` navigation remains.

## 3. Remove obsolete pages, components, scripts, data, assets, and docs

- [x] 3.1 Update failing removal/regression tests: assert `/servicios`, `/metodologia`, `/diagnostico` return 404 with no redirect; update `smoke.spec.ts`, `home-radius-tokens.test.ts` (remove deleted component reads), and Modal/component tests (`hygiene.test.ts`, `render.test.ts`) to expect the reduced component inventory; run targeted tests and confirm red state where behavior changes.
- [x] 3.2 Delete obsolete pages `pages/servicios/index.astro`, `pages/metodologia/index.astro`, `pages/diagnostico.astro`; verify no built routes exist and the 404 tests pass.
- [x] 3.3 Delete obsolete components (`Services`, `SolucionesModulares`, `PackWebProfesional`, `PackSistemas`, `MetodologiaCTP`, `ServiceCard`, `ServicesLanding`, `Workflow`, `About`, `components/metodologia/*`, `shared/Modal.astro`), scripts (`diagnostico-form.ts`, `metodologia.ts`), data (`services.json`), and assets (`servicios-banner.webp`, `metodologia-banner.webp`); verify `pnpm --filter @webastro/web build` succeeds with no unresolved imports.
- [x] 3.4 Update coupled navigation tests (`client-navigation.test.ts`, `blog.test.ts`, `home-redesign.test.ts`, `home-radius-tokens.test.ts`, component tests) to use live routes such as `/blog` and `/contacto` instead of `/servicios`, and verify the full web unit/validation suites pass.
- [x] 3.5 Remove obsolete diagnostic/component documentation: delete `DiagnosticSubmission` from `docs/data-model.md`, remove deleted component sections/references from `docs/design/design-components.md` and `docs/design/DESIGN.md`; verify docs grep finds no stale model/component route references.
- [x] 3.6 Confirm the backend has no `/api/v1/diagnostico` implementation to delete and no diagnostic model in `apps/api`/`packages/shared-types`; verify with repository grep and existing API tests (`pnpm --filter @webastro/api test`) that no diagnostic route/controller/service remains.

## 4. Integration verification

- [x] 4.1 Run `pnpm --filter @webastro/web test`, `pnpm --filter @webastro/web build`, and the Playwright validation suite (`pnpm --filter @webastro/web test:validation`) after build; verify all pass with `/contacto` live and old routes returning 404.
- [x] 4.2 Run a final reference audit for removed routes, components, scripts, data, assets, and stale identifiers across `apps/web/src`, tests, and docs; verify no unintended references remain outside the OpenSpec change artifacts.
- [x] 4.3 Run `npx openspec validate --all --strict`; verify the change and all specs validate without errors.
- [x] 4.4 Run OpenSpec verification `/verify site-menu-refactor` against the updated scenarios; verify all scenarios are satisfied before archiving.

## Workflow follow-up

- Archive the change after verification passes with `pnpm exec openspec archive site-menu-refactor --yes`.
