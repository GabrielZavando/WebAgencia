# Proposal

## Why

The current Home page presents a general digital-transformation offer, while the approved `modelo.html` direction presents a focused WhatsApp AI receptionist offer. The Home composition and existing landing styles do not yet communicate that proposal; redesigning them together will align the first impression, section flow, and calls to action while preserving existing pricing and lead-capture behavior.

## What Changes

- Replace the Home page's current section order and copy with the reference's WhatsApp AI receptionist narrative: chat-demo hero, problem/report, four-step method, plans, sovereignty and guarantees, FAQ, closing CTA, and floating WhatsApp CTA.
- Refactor the relevant landing components to Astro/Tailwind utility-first styling and use the explicitly requested brand palette through documented tokens; retain Montserrat/Open Sans and the current type scale.
- Keep `plans.json` as the pricing source and preserve the six-/twelve-month switch behavior and its default.
- Keep the existing contact form, its API/Turnstile/anti-spam/modal behavior, and ensure the new closing flow can reach and use it.
- Update Home navigation destinations for the new section anchors without changing the shared Header's core structure or logo markup.
- Extend the Home E2E coverage for section structure, responsive navigation, soft navigation, pricing, and contact form behavior.
- Use the existing local profile photo for Home Open Graph imagery, validate the content heading independently of the shared logo heading, and keep the floating WhatsApp CTA compact on narrow screens.
- Extract the `modelo.html` radius scale into global CSS custom properties (`--radius`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-full`) and use them consistently across Home and shared/landing components, replacing the Home-only radius tokens; never modify Blog components, routes, or styles.
- Replace the static Hero chat demo with a cyclic conversation animation (~1.5s per step) that loops through the specified client/typing/bot sequence and provides a static fallback under `prefers-reduced-motion`.
- Give `#chat-demo` a responsive fixed height large enough to show the entire conversation without internal scrolling, anchor messages to the bottom so older messages push upward like a real chat window, add a subtle neon Royal Violet glow, and animate the three typing dots with staggered wave motion that respects reduced motion.
- Keep Home Open Graph image/URL metadata local and canonical, while making performance-readiness and SEO heading checks reflect static page readiness and content headings rather than shared chrome.
- Leave blog routes/components and the Footer component unchanged. Do not add a Tailwind CDN or new runtime dependency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-public`: The Home page's commercial content, section structure, anchor navigation, and design are changing; its static, responsive, accessible, and existing interactive behavior remains required.
- `_design-system`: Register the requested Home palette as documented tokens without changing the shared palette values, typography stack, or type scale.

## Impact

- Web: `apps/web/src/pages/index.astro`, selected components under `apps/web/src/components/landing/`, shared Header/Modal/Contact-related styles, and Home-only navigation handling in `apps/web/src/components/shared/Header.astro` (logo markup and core structure preserved).
- Radius tokens/styles: `apps/web/src/styles/global.css`, `apps/web/src/styles/class-names.ts`, `docs/design/design-tokens.md`, and scoped CSS for Workflow/ServiceCard; Blog files remain untouched.
- Chat demo: `apps/web/src/components/landing/HomeHero.astro` and a small `apps/web/src/scripts/chat-demo.ts` loop; no React island or new dependency.
- Shared metadata: add Home-only Open Graph image and URL tags in `apps/web/src/components/shared/Head.astro`; other routes keep their current metadata output.
- Tests: Home, SEO, performance-readiness, navigation, contact, radius, and chat animation tests under `apps/web/src` and `apps/web/tests/validation/e2e/`.
- No API contract, data model, blog, Footer, or dependency changes. Pricing continues to read `apps/web/src/data/plans.json`; contact continues to use the existing public lead endpoint.
