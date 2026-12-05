# Design: add-staging-deploy-workflow

## Context

The monorepo deploys three apps (`api`, `admin`, `web`) to a Coolify-managed staging VPS. Coolify builds each image directly from the repository (build context = repo root, Dockerfile per app — see `docs/deployment.md`). Today there is no automated path from a push to `main` to a Coolify deploy: deploys are triggered manually in the Coolify panel, except for `web`, which is redeployed by the API's internal revalidation webhook (`apps/api/src/webhooks/rebuild.service.ts`).

Existing workflows that constrain this change:

- `.github/workflows/ci.yml` — runs on push/PR to `main` (validation, build, lint, test). Untouched.
- `.github/workflows/deploy.yml` — placeholder triggered on tags `v*` and manual dispatch; only builds, no deploy steps. Untouched.

GitHub repo configuration already exists: secret `COOLIFY_API_TOKEN`; variables `COOLIFY_BASE_URL`, `COOLIFY_UUID_API`, `COOLIFY_UUID_ADMIN`, `COOLIFY_UUID_WEB`.

## Goals / Non-Goals

**Goals:**

- Automatic staging deploy of the three Coolify resources on every push to `main`.
- Visible per-app status in the Actions run logs (matrix jobs) with the `deployment_uuid` as the traceable handle.
- Fast, deterministic runs: trigger-only, idempotent (`force=false`), no queued stale runs.
- Failure isolation: one app failing does not cancel the others, but marks the run red.

**Non-Goals:**

- Waiting for (or reporting) the actual Coolify build outcome — status is checked manually in Coolify or via API using the logged `deployment_uuid`.
- Gating deploys on CI success.
- Production deploys (the tag-based `deploy.yml` remains untouched for that future use).
- Any change to Dockerfiles, app code, `ci.yml` or `deploy.yml`.

## Decisions

### D1. Trigger-only (Option A), not poll-to-completion

The workflow performs `POST /api/v1/deploy` and completes in seconds. Coolify responds `200` with a JSON body containing `deployment_uuid`; the actual build happens on the Coolify runner afterwards.

- *Why*: Polling `GET /api/v1/deployments/{deployment_uuid}` until `finished/failed` would hold Actions runners for 10+ minutes per deploy (monorepo Docker builds) and burn CI minutes just to display status that the Coolify panel already shows. Staging is a "deploy early, watch there" environment.
- *Alternative rejected*: trigger + poll with timeout (~30 min). More honest signal, much slower and costlier. The `deployment_uuid` log makes manual/API status checking trivial, which covers the debugging need.

### D2. Matrix of 3 jobs with `fail-fast: false`

```
jobs:
  deploy:
    strategy:
      fail-fast: false
      matrix:
        include:
          - app: api
            uuid_var: COOLIFY_UUID_API
          - app: admin
            uuid_var: COOLIFY_UUID_ADMIN
          - app: web
            uuid_var: COOLIFY_UUID_WEB
```

- *Why*: Matches the requirement "a failing app marks the job failed but the others continue" with a native GitHub Actions mechanism, gives one clean log per app, and avoids hand-rolled error accumulation in a single job.
- *Alternative rejected*: single job with 3 sequential curls and an error counter — mixed logs, more fragile shell logic.

### D3. Deploy call: `curl` with query-param UUID, Bearer token via step `env`

Each matrix job runs a single step like:

```yaml
- name: Trigger deploy (api)
  env:
    COOLIFY_BASE_URL: ${{ vars.COOLIFY_BASE_URL }}
    COOLIFY_UUID: ${{ vars[matrix.uuid_var] }}
    COOLIFY_API_TOKEN: ${{ secrets.COOLIFY_API_TOKEN }}
  run: |
    HTTP_CODE=$(curl -fsS -w '%{http_code}' -o /tmp/deploy-response.json \
      -X POST \
      -H "Authorization: Bearer ${COOLIFY_API_TOKEN}" \
      -H "Content-Type: application/json" \
      "${COOLIFY_BASE_URL}/api/v1/deploy?uuid=${COOLIFY_UUID}&force=false")
    echo "HTTP ${HTTP_CODE}"
    cat /tmp/deploy-response.json

    DEPLOYMENT_UUID=$(jq -r '.deployment_uuid // empty' /tmp/deploy-response.json)
    if [ -z "$DEPLOYMENT_UUID" ]; then
      echo "::error::Coolify did not return a deployment_uuid (HTTP ${HTTP_CODE})"
      exit 1
    fi
    echo "deployment_uuid=${DEPLOYMENT_UUID}" >> "$GITHUB_OUTPUT"
```

- Token is injected via the step `env` block, never interpolated inline into `run:` — inline interpolation leaks secrets into the shell command line and (in error contexts) into logs.
- `curl -fsS` makes non-2xx responses fail the step (with `-f`), satisfying the "fail on non-2xx" requirement; the extra `-w '%{http_code}'`/`jq` check on `deployment_uuid` also catches a malformed 2xx body.
- `deployment_uuid` is logged, exported as job output, and the job summary (`$GITHUB_STEP_SUMMARY`) includes it for easy copy/paste.
- Query parameters (`?uuid=...&force=false`) instead of a JSON body: supported by Coolify and avoids quoting JSON in shell.

### D4. Triggers: `push` to `main` (parallel with CI) + `workflow_dispatch`

No gate on CI for staging. Fast feedback is the priority for a staging environment; CI runs concurrently and both finish independently.

### D5. Concurrency group with `cancel-in-progress`

```yaml
concurrency:
  group: staging-deploy
  cancel-in-progress: true
```

Rapid successive pushes would otherwise queue multiple runs; with `force=false`, queued runs either collide with an in-progress Coolify build (noisy failures) or deploy stale SHAs. Cancelling superseded runs keeps staging on the latest `main` with minimal noise.

### D6. YAML syntax validation as the local "red → green" test

Full semantic validation of a workflow only exists on GitHub (workflow_dispatch run). Locally, the failing-test step is YAML validity + workflow structure lint:

- Preferred: `actionlint` if available locally; otherwise a YAML parse check (e.g. `python3 -c "import yaml; yaml.safe_load(...)"` or an equivalent parser available in the environment).
- The authoritative green is post-merge: `workflow_dispatch` run with 3 green matrix jobs and logged `deployment_uuid` values, followed by an automatic trigger from a real push to `main`.

## Risks / Trade-offs

- [Green run means "Coolify accepted", not "build succeeded"] → Document in `docs/deployment.md` how to check real status with the logged `deployment_uuid` (Coolify panel or `GET /api/v1/deployments/{uuid}`).
- [Staging may receive code that fails CI] → Accepted trade-off for staging (decided D4). If it becomes a problem, a future change can gate on `workflow_run` CI success.
- [Coolify deploys the SHA it has tracked, not the SHA that triggered the workflow] → Both refer to `main` seconds apart; in practice identical. Documented awareness, no mitigation needed.
- [`force=false` returns 200 without starting a new build when one is already running] → Concurrency cancellation (D5) minimizes the case; the logged response body still surfaces the state.
- [Variables/secrets misconfigured in repo settings] → First `workflow_dispatch` run after merge doubles as the manual verification of vars/secrets.

## Migration Plan

1. Add the workflow file and documentation (this change).
2. Merge to `main` — the push itself triggers the first automatic deploy.
3. Verify the 3 matrix jobs are green and note the `deployment_uuid`s.
4. Confirm the deploys appear in the Coolify panel for the three resources.
5. Rollback: delete the workflow file; Coolify manual deploys remain the fallback.

## Open Questions

None — all decisions were closed during exploration.
