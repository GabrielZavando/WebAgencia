# Proposal: add-staging-deploy-workflow

## Why

Staging deploys currently require manual triggering in the Coolify panel for each of the three applications (`api`, `admin`, `web`) after every merge to `main`. This is slow, error-prone (an app can be forgotten), and breaks the CI feedback loop: `ci.yml` already validates every push to `main`, but nothing propagates a passing commit to the staging environment automatically.

## What Changes

- Add a new GitHub Actions workflow `.github/workflows/deploy-staging.yml` that:
  - Triggers on `push` to `main` and on `workflow_dispatch` (manual test runs).
  - Deploys the three Coolify resources via `POST {COOLIFY_BASE_URL}/api/v1/deploy`, one job per app (matrix), authenticated with `Authorization: Bearer` using the `COOLIFY_API_TOKEN` secret.
  - Runs trigger-only: it does **not** wait for Coolify builds to finish; it logs the `deployment_uuid` returned by the API as the handle for tracking status.
  - Uses `strategy.fail-fast: false` so a failing app does not cancel the other two, and marks the run failed if any app's deploy request fails (non-2xx).
  - Uses `concurrency` (group `staging-deploy`, `cancel-in-progress: true`) so rapid pushes to `main` do not pile up stale deploys.
- Document the workflow in `docs/deployment.md` (new section: trigger, required secrets/vars, how to check deploy status with the `deployment_uuid`).
- No changes to `ci.yml`, the existing tag-based `deploy.yml`, Dockerfiles, or app code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `deployment-topology`: add a requirement for automated staging deploys — the workflow SHALL exist, trigger on push to `main`, deploy all three Coolify resources, log the returned `deployment_uuid`, and fail on non-2xx responses.

## Impact

- **New file**: `.github/workflows/deploy-staging.yml`.
- **Modified**: `docs/deployment.md` (documentation only).
- **External systems**: Coolify staging instance (3 resource UUIDs provided via GitHub repo `vars`; API token via repo `secret`, already created).
- **No impact** on app code, Dockerfiles, `ci.yml`, or the existing `deploy.yml` placeholder.
