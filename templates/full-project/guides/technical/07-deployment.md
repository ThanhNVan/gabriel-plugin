# Guide: Deployment

Target: `docs/technical/07-deployment.md`

## Purpose
Explain how code builds and runs in each environment. Developers and operators use this page.

## When to make it
Always.

## Sections
- Environments: list verified environment names and differences.
- Build and release: map pipeline files to outputs.
- Runtime configuration: link settings without exposing secrets.
- Operations: describe deploy and rollback steps found in code.

## Table format
Use these environment and release tables:
| Environment | Build source | Deploy source | Runtime service | Config keys | Confidence |
|---|---|---|---|---|---|
| Production | `Dockerfile` | `deploy.yaml` | `OrderApi` | `DB_URL` | High |

| Stage | Trigger | Pipeline file:line | Input | Output | Rollback path | Confidence |
|---|---|---|---|---|---|---|
| Release | Main branch update | `.ci/release.yml, line 12` | Container image | `OrderApi` | Previous image | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find Dockerfiles, compose files, and service manifests.
- Find pipeline definitions, release scripts, and artifacts.
- Find `appsettings*`, `.env.example`, and config key names.
- Find deploy, health check, rollback, and migration commands.
- Find environment-specific settings and secret references without values.

## Done when
- Every environment lists its build, deploy, runtime, and config sources.
- Every release stage names its trigger, input, output, and rollback path.
- Operational commands cite their source file and line.
- Config keys appear without secret values and have confidence labels.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow code from build input to runtime and rollback.

## Diagrams
Use a flowchart. Nodes are real pipeline files, artifacts, and runtime services.

## Evidence
- [confirmed] with commit: Check deployment files, scripts, and configuration names. Never include secret values.
- [unverified]: label claims without code proof.
- Use stable ids: D01 for deployment facts.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`deploy/app.yaml` starts the `OrdersApi` container.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
