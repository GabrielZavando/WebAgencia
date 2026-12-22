# Design

## Context

See `proposal.md` for motivation and the spec deltas for observable requirements. The Home page currently composes legacy landing sections in `apps/web/src/pages/index.astro`; `MainLayout.astro` provides the shared, persisted Header and Footer. The Header's menu comes from `src/data/menu.json` and its Home scroll-spy recognizes root-relative section anchors. `Plans.astro` reads `src/data/plans.json` and initializes its switch on `astro:page-load`. `Contact.astro` owns the lead form, anti-spam checks, Turnstile integration, and modal feedback. The public site is Astro SSG with Tailwind 4; Google Fonts and Material Symbols are already supplied by `Head.astro`.

## Goals / Non-Goals

**Goals:**
- Implement the reference section sequence with low client-side JavaScript and keep its anchors compatible with Astro View Transitions.
- Apply the requested Home palette through documented, namespaced tokens while leaving existing global color values and typography unchanged.
- Preserve the existing plan data and interactive pricing contract, contact form hooks and API behavior, public Blog access, and shared layout structure.
- Use the optimized local profile image for Home Open Graph metadata, distinguish the content H1 from the protected logo heading in SEO checks, and keep the floating CTA compact on mobile.

**Non-Goals:**
- Changing the shared Footer, logo asset or logo markup, blog routes/components, API, backend, or plan data/content.
- Introducing Space Grotesk, Inter, a new font scale, Tailwind CDN, a UI framework, or a new runtime dependency.
- Replacing the contact form with a WhatsApp link; WhatsApp is an additional contact path.

## Decisions

1. **Use section-focused Astro components and Tailwind utilities.** Keep the Home composition in `index.astro`; refactor the relevant landing components and add small, single-purpose Astro components where the reference introduces distinct UI (chat demonstration, morning report, sovereignty/guarantees, FAQ, and floating WhatsApp action). Use native `<details>` for FAQ and static markup for the chat demonstration instead of a React island. Retire the existing Home-only services/About presentation from the composition where it conflicts with the approved offer, but do not delete shared or otherwise-used components without confirming references. This follows the site's zero-JS default and utility-first direction; a large CSS/BEM rewrite or client-side widget would add runtime and maintenance cost without improving this static presentation.

2. **Namespace the three new palette values; reuse existing tokens for the other two.** Add semantic `--color-home-neon-pink` (`#FF0181`), `--color-home-aquamarine` (`#01FFE1`), and `--color-home-royal-violet` (`#7C09D8`) in the `@theme` block and document them in `docs/design/design-tokens.md`. Reuse `--color-white` (`#FEFFFE`) and `--color-dark` (`#1D0033`). Apply new tokens only in Home classes; do not reassign existing `--color-primary`, `--color-secondary`, `--color-accent`, or theme surface values. This achieves the specified palette without recoloring other routes. Use existing spacing utilities/tokens and existing `--text-*` scale; discard the reference's typography, arbitrary spacing names, and font tokens where they conflict with the project's system. The approved Home border-radius values are captured as Home-only tokens in decision 8.

3. **Keep the shared Header DOM and logo block intact; vary only Home navigation data.** Retain the logo anchor/image markup in `Header.astro` and the existing header/nav/theme-toggle structure. Update the Home's navigation labels and hrefs to the reference section anchors, keep `/blog` and the existing `/servicios` route available, and retain a diagnostic-session link to `#contacto`. Because the Header uses `transition:persist`, its route-specific links must be refreshed idempotently on `astro:page-load` and restored for non-Home routes; do not depend solely on Astro server rendering to replace persisted markup. Continue to disconnect or avoid duplicating observers/listeners during navigation. This avoids changing navigation destinations on other routes and avoids altering the shared structure.

4. **Use a single closing contact area and configured WhatsApp destination.** Keep `Contact.astro`'s `#contacto`, form IDs/classes, input hooks, modal IDs, and submit behavior. Place the closing profile/diagnostic CTA before the existing contact form at the end of Home so the page CTA and Header session link reach the form. Add the floating CTA as a separate Astro component. Generate `https://wa.me/` from `companyConfig.phone` after stripping non-digits; do not copy the model's `href="#inicio"` placeholder or hardcode a second number. Reuse the local `src/assets/img/gabriel.jpeg` for the closing profile image, and keep Material Symbols loaded through the existing `Head.astro` resource.

5. **Preserve pricing markup contracts and test at the browser boundary.** Keep `plans.json` as the sole plan data source, the six-month default, and the six-/twelve-month amount, period, total, and savings updates. Keep the existing `#period-switch` and price attributes when feasible so the established script and E2E selectors remain valid; if markup requires a selector change, update its test first. Add E2E assertions for ordered Home sections, anchor destinations, accessible FAQ, and WhatsApp URL; retain and run the existing soft-navigation, pricing, and contact scenarios. Do not remove the form's legacy hooks while styling its presentation.

6. **Keep Home metadata local and canonical, with content-focused heading checks.** Pass the existing optimized `gabriel.jpeg` asset as Home's `og:image` and emit Home's canonical `og:url` conditionally from the shared Head using its existing canonical URL. SEO tests count the page's content heading and exclude the shared `header__logo` H1; neither the logo wrapper nor blog markup is changed. Remove the performance test's `networkidle` dependency and measure DOM readiness instead, because third-party fonts and Turnstile requests are outside the static page's readiness contract.

7. **Compact the floating CTA at narrow widths.** Keep the configured WhatsApp link and its accessible name at all sizes, but visually reduce the floating mobile control to an icon-sized target (no more than 56px wide). Desktop retains the reference's labeled pill. This reduces content obstruction while preserving the persistent contact action.

8. **Define the modelo.html radius scale globally and migrate Home/shared components coherently.** Replace the temporary Home-only radius tokens with `@theme` tokens matching `modelo.html`: `--radius` (`12px`, DEFAULT), `--radius-sm` (`6px`), `--radius-md` (`16px`), `--radius-lg` (`20px`), `--radius-xl` (`28px`), and `--radius-full` (`9999px`). Remove the old `@theme inline` radius overrides that collapsed utilities to `0`/`4px`, update the shadcn bridge `--radius` to `12px`, and document the scale in `docs/design/design-tokens.md`. Use standard Tailwind radius utilities on Home (`rounded-sm/md/lg/xl/full` and bare `rounded` for 12px) and CSS variables in scoped/legacy styles for Contact form fields, buttons/modals, Workflow cards/circles, and Service cards. Do not touch Blog files or styles.

9. **Animate the Hero chat demo with a small JS loop.** Keep the SSR conversation markup and enhance it with `src/scripts/chat-demo.ts`, using `data-chat-message` IDs and a deterministic step table. Advance one step every 1500ms through client, typing, bot, client, typing, bot, then reset and loop. Initialize on `astro:page-load`, clear previous timers on `astro:before-preparation`, and avoid duplicate intervals during soft navigation. Under `prefers-reduced-motion: reduce`, render the complete non-typing conversation statically with no loop. This avoids a React island and keeps the sequence testable.

10. **Stabilize and polish the chat demo surface.** Set the chat card to a stable responsive fixed height sufficient for the complete conversation at supported widths (`h-[880px] min-[400px]:h-[720px]`) with a flex column layout. Anchor the message stack to the bottom with `justify-end` so existing messages move upward as new messages appear, matching a real chat window; no internal scroll is needed for the scripted conversation (keep `overflow-y-auto` only as a safety valve). Replace its generic shadow with a Home token `--shadow-home-chat-glow: 0 0 20px rgba(124, 9, 216, 0.3), 0 0 40px rgba(124, 9, 216, 0.1)` (Royal Violet glow). Render typing indicators as three 8px dots with a shared `home-typing-wave` keyframe and staggered `motion-safe` animation tokens (`0s`, `0.2s`, `0.4s`), so reduced motion leaves them static.

## Risks / Trade-offs

- [The new offer conflicts with the current plans' web/blog packages] → Preserve plan copy/data as explicitly required; present the new receptionist narrative in the surrounding sections without inventing new prices or changing plan source content.
- [A persisted Header can retain stale links across route transitions] → Refresh route-specific href/text values on each page load with an idempotent initializer and exercise both Home-to-page and page-to-Home transitions in Playwright.
- [New neon colors may fail contrast on dark surfaces] → Check each text/background pairing against the existing WCAG AA requirement and adjust usage/foreground rather than changing the approved palette values.
- [Moving the contact form could break existing selectors or submissions] → Preserve its IDs/classes and script, test direct and soft-navigation flows before/after styling, and keep all current anti-spam/API behavior.
- [The requested colors differ slightly from existing brand tokens] → Add only the three namespaced color tokens, document them, and verify they are used only by Home; do not retheme other routes.
- [The shared logo uses an H1 element] → Keep its markup unchanged and scope the SEO heading assertion to content outside `.header__logo`.
- [Third-party resources may prevent `networkidle`] → Use document readiness for the static page performance check rather than waiting on unrelated third-party network activity.
- [The fixed CTA can cover content on narrow screens] → Use a compact mobile visual control while preserving its accessible label and destination.
- [Global radius tokens can affect non-Home shared surfaces] → Update the global scale and migrate only the listed Home/shared components, verify computed radii, and leave Blog files untouched.
- [The chat loop can duplicate intervals across soft navigation] → Keep a single active cleanup handle, reset on page load, and clear the timer on `astro:before-preparation`.
- [Animated chat can be distracting or inaccessible] → Provide a static complete conversation when `prefers-reduced-motion: reduce` is active and hide typing indicators.

## Migration Plan

1. Add failing E2E coverage for Home structure/anchors and retain existing pricing/contact regressions; add token-focused checks for the new Home palette.
2. Document and register the Home-only color tokens; implement the hero, report, method, pricing, sovereignty, FAQ, closing/contact, and WhatsApp sections incrementally.
3. Update Header navigation behavior and verify direct loads plus both directions of soft navigation.
4. Run targeted web tests, the complete E2E suite, `pnpm --filter @webastro/web build`, and `npx openspec validate --all --strict`; review Home at mobile and desktop widths and confirm Blog/Footer/logo remain unchanged.
5. Deploy the complete static build. If the redesign regresses, revert the Home composition, landing components, token additions, and Home-only navigation mapping together; do not roll back the protected Footer, logo, or blog surfaces because they are not part of this change.
