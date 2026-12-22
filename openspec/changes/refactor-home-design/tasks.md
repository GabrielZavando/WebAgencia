# Tasks

## 1. Home Palette Tokens

- [x] 1.1 Add a failing Vitest contract test for the three namespaced Home colors, their documentation, and unchanged Montserrat/Open Sans and `--text-*` tokens; verify the new assertions fail before token implementation.
- [x] 1.2 Add the three Home-only color tokens to `apps/web/src/styles/global.css` and `docs/design/design-tokens.md`; verify task 1.1 passes and `pnpm --filter @webastro/web test:validation:static` succeeds.

## 2. Hero and Problem/Report Sections

- [x] 2.1 Add failing Playwright assertions for the Home hero/chat demonstration and Problem/Report sections, including their section IDs and key copy; verify they fail against the current Home.
- [x] 2.2 Implement the Hero and Problem/Report Astro components and compose them in `apps/web/src/pages/index.astro`; update their entries in `docs/design/design-components.md` and verify task 2.1 passes at desktop and 320px widths.

## 3. Method, Sovereignty, Guarantees, and FAQ

- [x] 3.1 Add failing Playwright assertions for the four method steps, sovereignty comparison, three guarantees, native `<details>` FAQ, and their order; verify they fail before implementation.
- [x] 3.2 Implement those sections using Astro/Tailwind utilities and local static content; document new or changed components in `docs/design/design-components.md` and verify task 3.1 passes with keyboard-accessible disclosures.

## 4. Plans Presentation and Pricing Behavior

- [x] 4.1 Add a failing Playwright assertion for the redesigned plans presentation while asserting the three real `plans.json` plans, six-month default, and displayed 6-/12-month prices; verify the presentation assertion fails before refactoring.
- [x] 4.2 Refactor `Plans.astro` to the new visual language without changing `plans.json` or its pricing logic, and update its catalog entry in `docs/design/design-components.md`; verify task 4.1 passes and the existing direct/soft-navigation pricing tests in `tests/validation/e2e/client-navigation.test.ts` still pass.

## 5. Closing CTA, Contact, and Floating WhatsApp

- [x] 5.1 Add failing Playwright assertions that the closing CTA reaches `#contacto`, the floating CTA uses a `wa.me` URL derived from `companyConfig.phone`, and the existing form hooks remain present; verify the new assertions fail before implementation.
- [x] 5.2 Implement the closing profile/diagnostic CTA and floating WhatsApp Astro component, then place the existing Contact component in the closing flow without changing its submission logic; document new components and verify task 5.1 and the existing contact E2E suite pass.

## 6. Home Navigation and Integration

- [x] 6.1 Add failing Playwright coverage for Home-specific Header anchors, Blog and Services route availability, logo presence, and navigation to/from Home through Astro soft navigation; verify the Home-specific assertions fail before changing navigation behavior.
- [x] 6.2 Update Home navigation links in `Header.astro` without altering its core structure or logo markup, preserve the Services route link, and update the Header navigation behavior in `docs/design/design-components.md`; verify task 6.1 and existing pricing/contact soft-navigation tests pass and non-Home navigation is restored after leaving Home.
- [x] 6.3 Add failing Playwright coverage for Home's local Open Graph image/URL and compact mobile WhatsApp action; update SEO H1 assertions to count content headings outside the protected logo and make the performance readiness check deterministic with DOM readiness; verify the new Home assertions fail before implementation.
- [x] 6.4 Add the local profile image and canonical URL to Home Open Graph metadata, compact the floating WhatsApp control on mobile, and align SEO/performance assertions to the content and static readiness contract; verify the Home metadata/CTA assertions pass and logo markup remains unchanged.
- [x] 6.5 Run the complete web E2E suite and `pnpm --filter @webastro/web build`; verify static output includes the new Home and existing Blog routes and the suite passes.
- [x] 6.6 Run `npx openspec validate --all --strict` and visually inspect Home at mobile and desktop widths; verify there is no horizontal overflow and the Blog, Footer, logo, font stack, and type scale remain unchanged.

## 7. Home Border Radius Alignment

- [x] 7.1 Add a failing Playwright computed-style regression test for the seven requested Home elements using the exact `modelo.html` radii; verify it fails before updating styles.
- [x] 7.2 Add the Home-only radius tokens to `apps/web/src/styles/global.css` and `docs/design/design-tokens.md`, then replace only the radius classes on the requested components; verify task 7.1 passes and no non-radius visual property changes.
- [x] 7.3 Run the Home E2E tests and `npx openspec validate --all --strict`; verify the result passes and report the validation result without committing.

## 8. Radius Coherence and Chat Demo Animation

- [x] 8.1 Add failing Vitest and Playwright coverage for the global radius scale, Home/shared radius coherence, and the cyclic chat demo including reduced motion; verify the new assertions fail before implementation.
- [x] 8.2 Replace the temporary Home-only radius tokens with the `modelo.html` global radius scale in `global.css` and `design-tokens.md`, migrate Home class names and shared/Contact/Modal/Workflow/Service card radius styles to the tokens, and verify radius tests pass without touching Blog.
- [x] 8.3 Implement the cyclic Hero chat demo animation with 1.5s steps, reset/loop, soft-navigation cleanup, and `prefers-reduced-motion` static fallback; verify the chat tests pass.
- [x] 8.4 Run `pnpm --filter @webastro/web test`, `pnpm --filter @webastro/web build`, and `npx openspec validate --all --strict`; verify all pass and report results without committing.

## 9. Chat Demo Polish

- [x] 9.1 Add failing E2E coverage for the fixed-height chat container with internal scrolling, the subtle neon Royal Violet glow, and the three animated typing dots with staggered delays and reduced-motion behavior; verify the new assertions fail before implementation.
- [x] 9.2 Implement the fixed 400px chat height, internal message scrolling, Home glow shadow token/class, and animated typing dots with `prefers-reduced-motion` handling; verify the polish tests pass.
- [x] 9.3 Run `pnpm --filter @webastro/web build` and `npx openspec validate --all --strict`; verify both pass and report results without committing.

## 10. Chat Demo Height and Message Stacking

- [x] 10.1 Add failing E2E coverage that `#chat-demo` has a stable height sufficient for the full conversation with no internal scroll at narrow and desktop viewports, and that messages are bottom-anchored and push older messages upward as new ones appear; verify it fails before implementation.
- [x] 10.2 Implement the responsive fixed chat height and bottom-anchored message stack so every scripted message remains visible without internal scrolling while preserving the glow and typing animation; verify all chat tests pass.
- [x] 10.3 Run `pnpm --filter @webastro/web test`, `pnpm --filter @webastro/web build`, and `npx openspec validate --all --strict`; verify all pass and report results without committing.
