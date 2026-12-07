# deployment-topology (delta)

## ADDED Requirements

### Requirement: Automated staging deploy via GitHub Actions

The system **SHALL** provide a GitHub Actions workflow at `.github/workflows/deploy-staging.yml` that automatically triggers staging deploys in Coolify for all three applications (`api`, `admin`, `web`) when code is pushed to `main`. The workflow SHALL trigger the deploys via the Coolify API (`POST /api/v1/deploy`) authenticated with a Bearer token stored in the `COOLIFY_API_TOKEN` secret, and SHALL be trigger-only: it **MUST NOT** wait for Coolify builds to complete.

#### Scenario: Workflow triggers on push to main

- **WHEN** a commit is pushed to the `main` branch
- **THEN** the `deploy-staging` workflow starts automatically
- **AND** it runs in parallel with the existing CI workflow, without waiting for CI to pass

#### Scenario: Manual trigger for testing

- **WHEN** the workflow is dispatched manually via `workflow_dispatch`
- **THEN** the same deploy steps execute as on an automatic push trigger

#### Scenario: One deploy job per application

- **WHEN** the workflow runs
- **THEN** it deploys exactly three Coolify resources: `api`, `admin` and `web`, one job per application via a matrix strategy
- **AND** the resource UUIDs are taken from the repository variables `COOLIFY_UUID_API`, `COOLIFY_UUID_ADMIN` and `COOLIFY_UUID_WEB`, and the Coolify instance URL from the variable `COOLIFY_BASE_URL`

#### Scenario: Deployment request is authenticated and idempotent

- **WHEN** each deploy job calls `POST {COOLIFY_BASE_URL}/api/v1/deploy`
- **THEN** the request includes an `Authorization: Bearer` header whose value comes from the `COOLIFY_API_TOKEN` secret, injected via the step environment and never inlined in the command
- **AND** the request sends `force=false` so Coolify does not start a duplicate build when a deployment is already running for that resource

#### Scenario: Deploy status is traceable from the run logs

- **WHEN** Coolify accepts a deploy request with HTTP 200
- **THEN** the job logs the `deployment_uuid` from the response body
- **AND** the run does not wait for the corresponding Coolify build to finish before completing

#### Scenario: Non-2xx response fails only that application's job

- **WHEN** the deploy request for one application returns a non-2xx HTTP status
- **THEN** that application's job is marked as failed
- **AND** the deploy jobs of the other two applications still run to completion (`fail-fast: false`)

#### Scenario: Concurrent pushes do not queue stale deploys

- **WHEN** multiple pushes to `main` occur in quick succession
- **THEN** only the most recent run executes to completion
- **AND** superseded runs are cancelled via a concurrency group with `cancel-in-progress: true`
