# Proposal: fix-deployment-uuid-parser

## Why

The `.github/workflows/deploy-staging.yml` workflow (merged to `main` via change `add-staging-deploy-workflow`) fails in all three jobs (api, admin, web) with:
```
Coolify did not return a deployment_uuid for <app> (HTTP 200)
```
The deploy trigger itself works — Coolify accepts the request and enqueues the build — but the workflow parses the response with `jq -r '.deployment_uuid'`, looking for a top-level field that does not exist. Coolify actually returns `HTTP 200` with body `{"deployments":[{"message":"...","resource_uuid":"...","deployment_uuid":"fxzn0..."}]}` — an array at key `deployments`. The result: `jq` returns `null`, the emptiness check fails, and the job exits 1 even though Coolify accepted the deploy. This makes every automatic staging deploy look red in GitHub Actions while the underlying deploy succeeds.

## What Changes

- In `.github/workflows/deploy-staging.yml`, change the `deployment_uuid` extraction from `jq -r '.deployment_uuid // empty'` to `jq -r '.deployments[0].deployment_uuid // empty'` (the real Coolify response schema).
- Update `design.md` section D3 of change `add-staging-deploy-workflow` to document the real response schema (`deployments[]` array).
- Add a new scenario to the `deployment-topology` delta spec: the `deployment_uuid` lives at `deployments[0].deployment_uuid` in Coolify's HTTP 200 response.
- Adapt TDD tasks: red = current `jq '.deployment_uuid'` returns null on a 200 response; green = new `jq '.deployments[0].deployment_uuid // empty'` extracts the uuid successfully.

No triggers, matrix, concurrency, force=false, Bearer handling, or any other part of the workflow changes.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `deployment-topology`: add a scenario documenting that Coolify's `POST /api/v1/deploy` HTTP 200 response places `deployment_uuid` inside `deployments[0].deployment_uuid`, not at the response root.

## Impact

- **Modified**: `.github/workflows/deploy-staging.yml` (one jq line in the deploy step).
- **Modified**: `openspec/changes/add-staging-deploy-workflow/design.md` (D3 response schema).
- **Modified**: `openspec/changes/add-staging-deploy-workflow/specs/deployment-topology/spec.md` (new scenario).
- New change artifacts: `proposal.md`, `design.md`, `specs/deployment-topology/spec.md`, `tasks.md` (this change).
- No impact on app code, Dockerfiles, `ci.yml`, `deploy.yml`, or GitHub secrets/vars.
