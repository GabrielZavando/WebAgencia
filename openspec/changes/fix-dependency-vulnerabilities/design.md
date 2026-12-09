# Design

## Context

See proposal.md — Why. Audit baseline (2026-12-09): **107 vulnerabilities (3 critical | 67 high | 29 moderate | 8 low)**. Key facts verified during planning:

- `sharp@0.33.5` is a direct dependency of `apps/web` and `apps/admin` but is **never imported in application code** (Astro build-time image service only) — no API-compat surface for the 0.35.x bump.
- The `overrides` block in `apps/api/package.json` (multer ^2.2.0, uuid ^11.1.1, @hono/node-server ^1.19.13) is **inert** (pnpm only honors overrides in the root manifest). Verified per entry:
  - `multer` — lockfile already resolves **2.5.0** (satisfies ^2.2.0); not flagged by audit → override unnecessary.
  - `@hono/node-server` — lockfile resolves **2.1.11** via the openspec CLI chain (hono 4.13.21); the claimed ^1.19.13 would be a **downgrade** that risks breaking OpenSpec 2.3.0; not flagged by audit → override must be dropped, never moved.
  - `uuid` — lockfile resolves **9.0.1** (vulnerable, flagged) via `firebase-tools > gaxios`; no application code imports uuid → root override is the right fix.
- `tar@7.5.23` comes from `@fission-ai/openspec 2.3.0 > skills 1.9.0` (root devDependency chain; never enters deployed images — Dockerfiles install app-level deps only).
- `firebase` (client SDK) in `apps/api`: zero imports across src/scripts/test — dead weight dragging `@grpc/grpc-js` and (with admin's copy) `websocket-driver` chains.

## Goals / Non-Goals

**Goals:**
- 0 critical and 0 high in **runtime chains** (`pnpm audit --prod` view) after the fix.
- All suites green: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint`; `openspec validate` still works (its own chain is touched by the tar override).
- Every dev-only advisory left without an in-range fix is **documented as an accepted risk**, not silently ignored.

**Non-Goals:**
- Major framework upgrades unrelated to vulnerabilities (TypeScript 7, `@astrojs/react` 7, `helmet` 9, `@types/node` 26) — separate upgrade changes.
- Any application-code refactor; any CI/CD change; the other audit findings (blog contract, newsletter, BEM migration).
- Pruning the unused `@types/uuid` devDep in `apps/api` (harmless; left for a future hygiene change).
- No commits — working tree left ready.

## Decisions

1. **Order of operations — shrink surface before fixing.** First remove the unused `firebase` dep and the inert overrides block from `apps/api`, then re-resolve, then apply targeted fixes. Alternative (fix first, clean later) rejected: removing dead chains first means fewer advisories to re-resolve and a smaller final lockfile diff.
2. **Override refinement (differs from the audit brief's literal step).** Only `uuid: ^11.1.1` moves to the root `pnpm.overrides`. `multer` and `@hono/node-server` are **dropped**, not moved: multer's range is already satisfied and it is not flagged; forcing @hono/node-server to ^1.19.13 would downgrade openspec's own runtime and likely break the CLI. The brief's intent — "uuid patched for real" — is fully preserved.
3. **`uuid` root override.** *Amended during implementation (2026-12-09):* the range-scoped override `uuid@<11.1.1: >=11.1.1` (written by `audit --fix`, superseding the planned bare `uuid: ^11.1.1`) resolves the gaxios/firebase-tools chain to **uuid@14.0.3** — ESM-only, no CJS `main`. Empirically verified safe on this project's runtime: Node 26 supports `require(esm)`, `require('uuid')` from the gaxios context returns a usable namespace (`v4` callable), and `firebase --version` loads. The chain is dev-only (firebase-tools is a devDep; no prod image carries uuid). Pinning down to ^11.1.1 was rejected: it would fight pnpm's own fix, and v11 sits in a deprecation window anyway. Verification: API test suite + `firebase-tools` loads.
4. **`tar` override with a decision tree.** Try root override `tar@^8.1.5` → verify the openspec CLI (`validate`, `list`, `status`, `instructions`). tar 8 has breaking API changes vs 7, so if `skills` breaks: fall back to `tar@7.5.24` (latest 7.x) → if advisories persist even then, revert the override and record as accepted risk (root dev-tooling chain only, never in deployed images).
5. **`sharp` `^0.33.5 → ^0.35.6` in web + admin.** Safe bump: no direct imports (verified by grep), Astro consumes it as its build-time image service. Regression net = full builds + web validation tests (they run against `dist/`, exercising the built output).
6. **Re-resolutions via `pnpm audit --fix`.** *Amended during implementation (2026-12-09):* pnpm 10.28's `audit --fix` does not perform lockfile-only re-resolution — it writes **range-scoped overrides** into the root manifest (`pnpm.overrides`, e.g. `js-yaml@>=3.0.0 <3.15.2: >=3.15.2`), 70 entries covering the advisory set. This mechanism is *better* than the original assumption: the floors are in-major patches, so previously "accepted risk" chains (js-yaml 3.x via jest/istanbul, terser, glob, minimatch, fast-uri, brace-expansion) become fixable without major upgrades. The uuid and tar overrides from Decisions 3–4 arrive in this range-scoped form (`uuid@<11.1.1: >=11.1.1`, `tar@<8.0.0: >=8.0.0`), which supersedes the planned bare `uuid: ^11.1.1` entry — the range form only touches vulnerable resolutions instead of pinning the whole tree. Trade-off accepted: 70 lines of manifest policy; each entry is self-documenting (vulnerable range → fixed floor) and inert once resolutions move past the floor. The direct-dependency bump for `sharp` (Decision 5) remains a separate manifest edit so apps declare what they actually resolve, rather than hiding it behind override policy.
7. **TDD adaptation (per brief).** Red = the recorded audit baseline (107 / 3C / 67H) serves as the failing state; each task's own verification is the test. Green = runtime-clean audit + suites green. No new application tests are written because no application behavior changes.

## Risks / Trade-offs

- [Root override `uuid@^11` forced onto the gaxios CJS chain] → verify API suite green and `firebase-tools` still loads; uuid v11 keeps CJS support; rollback = remove override line + `pnpm install`.
- [`tar@^8` override may break the `skills` CLI inside openspec] → decision tree in Decision 4; rollback = remove override, restore lockfile.
- [`sharp` 0.35 major bump] → no app-code imports; builds + validation suites are the net; rollback = revert manifest to `^0.33.5` + `pnpm install`.
- [`pnpm audit --fix` pulls unexpected transitive versions] → review the lockfile diff before accepting; suites as regression net.
- [Dev-only leftovers without in-range fixes: `js-yaml@3.x` via jest/istanbul, `@opentelemetry/core` via firebase-tools, `@types/node@22`, minimatch/glob/terser/postcss stragglers] → *Ledger closed 2026-12-09:* **superseded — empty ledger.** pnpm's range-scoped overrides turned out to patch every one of these in-major (js-yaml 3.15.x, terser 5.51.4, glob 14.0.6+, minimatch 11.0.12 pinned, postcss 8.5.23+); the full audit now reports 0 advisories including dev chains. Two documented non-advisory warts remain: (1) the uuid@14.0.3 ESM-only resolution (Decision 3 amendment — verified consumable on Node 26 via `require(esm)`, dev-only chain); (2) a cosmetic **unmet peer warning** in the dev-only firebase-tools chain (`@opentelemetry/core 3.1.1` wants `@opentelemetry/api >=1.10.0 <1.11.0`, tree has 1.9.1) — not a vulnerability advisory; `firebase --version` loads and the API suite is green; revisit only if firebase-tools runtime misbehaves during index deploys.
- [Audit noise returns over time] → out of scope; CI security automation belongs to the `harden-ci-pipeline` change recommended by the audit.

## Migration Plan

1. Baseline: record current `pnpm audit --json` output (red state).
2. `apps/api/package.json`: remove `firebase` from dependencies; delete the inert `overrides` block.
3. `pnpm install` (sync tree) → confirm `websocket-driver`/`@grpc` chains shrink in the API view.
4. `pnpm audit --fix` (writes range-scoped `pnpm.overrides` into root manifest, including uuid and tar) → review lockfile diff → `pnpm install`.
5. `apps/web/package.json` + `apps/admin/package.json`: bump `sharp` to `^0.35.6` (direct deps declare reality; the override floor alone is not sufficient hygiene) → `pnpm install`.
6. Full gate: `pnpm -r test` && `pnpm -r build` && `pnpm -r lint` && `pnpm audit --prod` (0 critical / 0 high) && `openspec validate` (CLI healthy after tar override).
7. Update this design.md with the final accepted-risk list if any new leftover appears.

**Rollback:** `git checkout -- package.json apps/api/package.json apps/web/package.json apps/admin/package.json pnpm-lock.yaml && pnpm install`. No data, schema, or runtime state involved. No commits are made by this change (working tree left ready, per brief).
