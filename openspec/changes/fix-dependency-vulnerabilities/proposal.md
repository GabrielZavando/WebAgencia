# Proposal

## Why

`pnpm audit` reports 107 vulnerabilities (3 critical | 67 high | 29 moderate | 8 low) as of 2026-12-09. One critical sits in a **runtime chain of the admin login**: `admin > firebase (client) > @firebase/database > websocket-driver < 0.8.0` (message corruption + DoS). Two more criticals are dev-only (`piscina` prototype pollution via `api > @swc/cli`; `cross-spawn` command injection on Windows). Additionally, `apps/api/package.json` carries an **inert `overrides` block** (pnpm only honors overrides in the root manifest — the lockfile still resolves `uuid@9.0.1`, which is vulnerable), giving a false sense of patching, and the `firebase` client SDK in `apps/api` is **confirmed unused** dead weight that drags vulnerable chains into the API tree.

This is the highest-leverage, lowest-effort change from the 2026-12-08 audit: mostly mechanical lockfile work with no application code changes expected.

## What Changes

- **Re-resolution fixes**: run `pnpm audit --fix` (19 proposed re-resolutions covering ~55 advisories: `websocket-driver`, `@grpc/grpc-js`, `devalue`, `fast-uri`, `brace-expansion`, `@fastify/busboy`, `piscina`, `cross-spawn`, `js-yaml`, `vite`, among others).
- **`sharp` 0.33.5 → ^0.35.6** in `apps/web` and `apps/admin` (direct dependency, 3 HIGH libvips/libheif/librsvg CVEs). Verified: sharp is never imported in application code (Astro build-time only), so no API-compat surface.
- **Root `pnpm.overrides`**: move the inert block from `apps/api/package.json` (`uuid`, `@hono/node-server`, `multer`) to the root manifest so pnpm actually applies it, and add a `tar` override for the `openspec > skills > tar 7.5.23` chain (23 advisories) introduced by the OpenSpec 2.3.0 upgrade.
- **Remove unused `firebase` client SDK** from `apps/api` dependencies (zero imports across src/scripts/test; admin keeps its own legitimately).
- **Accepted-risk documentation**: dev-only moderate/low advisories without an in-range fix are recorded in design.md as accepted risks rather than blockers.

No application endpoints, payloads, or observable behavior change. **Not BREAKING** at the API/UX level; sharp 0.35 is an internal build-dependency major bump verified by full build + test suites.

## Capabilities

### New Capabilities
(None — this change introduces no new capabilities; it is dependency/tooling hygiene.)

### Modified Capabilities
(None — no spec-level behavior changes; this change sets `skip_specs: true`.)

## Impact

- `package.json`: root (adds `pnpm.overrides`), `apps/api` (removes `firebase`, removes inert `overrides`), `apps/web` + `apps/admin` (`sharp` bump)
- `pnpm-lock.yaml` (re-resolutions + overrides)
- No `src/` changes expected unless a sharp 0.35 breaking change surfaces during build verification (would be documented as a design decision, per audit brief)
- Verification surface: `pnpm audit`, `pnpm -r test`, `pnpm -r build`, `pnpm -r lint`, `openspec validate` (tar override touches the openspec CLI's own chain)
