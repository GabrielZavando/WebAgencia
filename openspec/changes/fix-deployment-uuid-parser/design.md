# Design: fix-deployment-uuid-parser

## Context

Change `add-staging-deploy-workflow` added `.github/workflows/deploy-staging.yml`, merged to `main`. The workflow triggers staging deploys for `api`, `admin`, `web` via `POST /api/v1/deploy` and parses the `deployment_uuid` with:

```bash
DEPLOYMENT_UUID=$(jq -r '.deployment_uuid // empty' /tmp/deploy-response.json)
```

After merge, all three matrix jobs fail with:
```
Coolify did not return a deployment_uuid for <app> (HTTP 200)
```

Root cause confirmed from real logs: Coolify answers HTTP 200 with body
`{"deployments":[{"message":"...","resource_uuid":"...","deployment_uuid":"fxzn0..."}]}` — the `deployment_uuid` is nested inside the first element of a `deployments` array, not at the response root. The current `jq` expression returns `null`, the emptiness check fails, and the job exits 1 even though Coolify accepted and enqueued the deploy.

## Goals / Non-Goals

**Goals:**

- Make the workflow correctly extract `deployment_uuid` from Coolify's real response schema so jobs go green when Coolify accepts the deploy.
- Keep the fix minimal: one `jq` line changes; triggers, matrix, concurrency, `force=false`, Bearer handling, and step summary remain untouched.
- Document the real response schema in `design.md` D3 and add a spec scenario.

**Non-Goals:**

- Changing what the workflow deploys, when it triggers, or how it authenticates.
- Waiting for Coolify builds to complete (trigger-only remains).
- Any change to app code, Dockerfiles, `ci.yml`, `deploy.yml`, or GitHub secrets/vars.

## Decisions

### D1. Fix the jq path to `.deployments[0].deployment_uuid`

**Before:**
```bash
DEPLOYMENT_UUID=$(jq -r '.deployment_uuid // empty' /tmp/deploy-response.json)
```

**After:**
```bash
DEPLOYMENT_UUID=$(jq -r '.deployments[0].deployment_uuid // empty' /tmp/deploy-response.json)
```

- *Why*: Matches the real Coolify response body `{"deployments":[{"deployment_uuid":"fxzn0..."}]}`. The `// empty` fallback is preserved so a missing/malformed array still yields empty and triggers the existing error path.
- *Alternative considered*: iterate `deployments[]` and pick the first non-null `deployment_uuid`. Rejected — over-engineered; Coolify returns a single deployment per call, so index `[0]` is correct and simpler.

### D2. Keep the non-2xx guard and emptiness check unchanged

The existing `case "${HTTP_CODE}"` guard and the `if [ -z "$DEPLOYMENT_UUID" ]; then exit 1` check stay as-is. A non-2xx still fails the step via `curl -fsS` + guard; a malformed 2xx body still fails via the emptiness check. Scope is minimal per the proposal.

## Risks / Trade-offs

- [Coolify could change the response schema again] → The emptiness check + error message surface the failure clearly; a future change adjusts the jq path again.
- [Multiple deployments in the array] → Only `[0]` is used; if Coolify ever returns more than one, additional deployment_uuids are ignored. Accepted: the API deploys one resource per call.

## Migration Plan

1. Apply the one-line jq fix to `.github/workflows/deploy-staging.yml`.
2. Merge to `main` — the next automatic push triggers a fresh run.
3. Verify the 3 matrix jobs are green and each logs its `deployment_uuid`.

## Open Questions

None.
