# Tasks: add-staging-deploy-workflow

> TDD adapted for CI/CD artifacts: there is no unit-test harness for a GitHub
> workflow, so the failing test (red) is the absence of the file plus a YAML
> lint failure; local green is lint passing; final green is the real
> post-merge run (design D6).

## 1. Red — failing test first

- [x] 1.1 Attempt YAML validation of `.github/workflows/deploy-staging.yml` (e.g. `actionlint .github/workflows/deploy-staging.yml` if available, otherwise a YAML parse of the file). Verify: the check fails because the file does not exist yet.

## 2. Green (local) — implement the workflow

- [x] 2.1 Create `.github/workflows/deploy-staging.yml` with: name, `on.push.branches: [main]` + `on.workflow_dispatch`, top-level `concurrency: { group: staging-deploy, cancel-in-progress: true }`, `runs-on: ubuntu-latest`, and one `deploy` job with `strategy.fail-fast: false` and a 3-entry matrix (`api`/`COOLIFY_UUID_API`, `admin`/`COOLIFY_UUID_ADMIN`, `web`/`COOLIFY_UUID_WEB`). Verify: YAML check from 1.1 now passes and the structure matches design D2/D5.
- [x] 2.2 Implement the deploy step per design D3: token, base URL and UUID injected via step `env` (never inline in `run:`), `curl -fsS` POST to `${COOLIFY_BASE_URL}/api/v1/deploy?uuid=${COOLIFY_UUID}&force=false` with `Authorization: Bearer`, log HTTP code + response body, extract `deployment_uuid` with `jq`, export as job output and append to `$GITHUB_STEP_SUMMARY`, and `exit 1` when missing. Verify: shell review — a non-2xx response fails the step, secrets never appear in the command line, and a fresh YAML check passes.
- [x] 2.3 Sanity-check the workflow file against the delta spec scenarios (triggers, matrix of 3, fail-fast, concurrency, trigger-only, bearer via env). Verify: every scenario in `openspec/changes/add-staging-deploy-workflow/specs/deployment-topology/spec.md` maps to a concrete workflow construct.

## 3. Documentation

- [x] 3.1 Add a section "Automatic staging deploys via GitHub Actions" to `docs/deployment.md`: what triggers it (push to `main` + `workflow_dispatch`), required GitHub secret (`COOLIFY_API_TOKEN`) and variables (`COOLIFY_BASE_URL`, `COOLIFY_UUID_API`, `COOLIFY_UUID_ADMIN`, `COOLIFY_UUID_WEB`), that green means "Coolify accepted", and how to check real deploy status with the logged `deployment_uuid`. Verify: the section is coherent with the rest of `docs/deployment.md` and no other part of the doc is altered.

## 4. Final green — post-merge verification (requires merge to main)

- [x] 4.1 Verify repo configuration: secret `COOLIFY_API_TOKEN` and the four variables exist in GitHub Settings (secrets & variables → Actions). Verify: values are present and the UUIDs match the three Coolify staging resources.
- [ ] 4.2 Run a manual `workflow_dispatch` of `deploy-staging`. Verify: the 3 matrix jobs are green, each logs an HTTP 200 and a `deployment_uuid`, and the step summary shows the three UUIDs.
- [ ] 4.3 In Coolify, confirm the three resources started a new deployment (or report "already running") and note the deployment status using the logged `deployment_uuid`s. Verify: status matches the responses seen in the Actions logs.
- [ ] 4.4 Push a real commit to `main` (this change's merge can serve). Verify: the workflow triggers automatically, runs in parallel with `ci.yml`, and completes without affecting CI.
