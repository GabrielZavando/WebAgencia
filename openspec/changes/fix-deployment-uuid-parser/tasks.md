# Tasks: fix-deployment-uuid-parser

> TDD adapted for CI/CD artifacts: the failing test (red) is running the
> current `jq -r '.deployment_uuid'` against a real Coolify HTTP 200 body and
> confirming it returns null/empty; local green is the new `jq` expression
> extracting the uuid from `deployments[0].deployment_uuid`.

## 1. Red — reproduce the failure first

- [x] 1.1 Save a sample Coolify HTTP 200 response body
  `{"deployments":[{"message":"Deployment started.","resource_uuid":"...","deployment_uuid":"fxzn0..."}]}` to a temp file.
  Verify: reading the sample body confirms the `deployment_uuid` is nested under `deployments[0]`.
- [x] 1.2 Run the CURRENT parser `jq -r '.deployment_uuid // empty'` against the sample body.
  Verify: it returns empty (null), reproducing the job failure "Coolify did not return a deployment_uuid (HTTP 200)".

## 2. Green (local) — apply the fix

- [x] 2.1 In `.github/workflows/deploy-staging.yml`, change the uuid extraction line from:
  `DEPLOYMENT_UUID=$(jq -r '.deployment_uuid // empty' /tmp/deploy-response.json)`
  to:
  `DEPLOYMENT_UUID=$(jq -r '.deployments[0].deployment_uuid // empty' /tmp/deploy-response.json)`
  Verify: no other line in the file changes (triggers, matrix, concurrency, force=false, Bearer env, step summary intact).
- [x] 2.2 Run the NEW parser `jq -r '.deployments[0].deployment_uuid // empty'` against the sample body.
  Verify: it returns `fxzn0...` (a non-empty uuid).
- [x] 2.3 Validate the workflow YAML still parses (python yaml or actionlint).
  Verify: YAML check passes.
- [x] 2.4 Sanity-check against the delta spec scenario "deployment_uuid lives in deployments[0].deployment_uuid".
  Verify: the workflow construct matches the scenario.

## 3. Post-fix verification (requires merge to main)

- [ ] 3.1 Confirm all three matrix jobs (api, admin, web) go green on the next automatic push to `main` or a manual `workflow_dispatch`.
- [ ] 3.2 Confirm each job logs a `deployment_uuid` instead of the "did not return a deployment_uuid (HTTP 200)" error.
- [ ] 3.3 Confirm the deploy was actually enqueued in Coolify for each resource (trigger worked; parser was the only failure).
