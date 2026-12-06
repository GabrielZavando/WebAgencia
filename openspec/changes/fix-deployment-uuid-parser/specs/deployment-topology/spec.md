# deployment-topology (delta fix)

## ADDED Requirements

### Requirement: Coolify response schema exposes deployment_uuid in deployments array

The system **SHALL** parse the `deployment_uuid` from Coolify's `POST /api/v1/deploy` HTTP 200 response at path `deployments[0].deployment_uuid`, not at the response root. Coolify returns a JSON object `{"deployments":[{"message":"...","resource_uuid":"...","deployment_uuid":"fxzn0..."}]}`, where `deployment_uuid` is nested inside the first element of the `deployments` array.

#### Scenario: deployment_uuid lives in deployments[0].deployment_uuid

- **WHEN** Coolify responds HTTP 200 with body `{"deployments":[{"deployment_uuid":"fxzn0..."}]}`
- **THEN** the workflow extracts `fxzn0...` via `jq -r '.deployments[0].deployment_uuid // empty'`
- **AND** the job does not fail with "Coolify did not return a deployment_uuid (HTTP 200)"

#### Scenario: missing deployments array is treated as absent uuid

- **WHEN** Coolify responds HTTP 200 with a body that lacks a `deployments` array
- **THEN** `jq -r '.deployments[0].deployment_uuid // empty'` returns empty
- **AND** the job fails with "Coolify did not return a deployment_uuid (HTTP 200)"
