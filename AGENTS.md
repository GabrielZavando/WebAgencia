# Zavando — Agent Instructions

This file is read automatically by OpenCode, Codex, and other compatible agents.

> **Monorepo:** único repo con contexto SDD compartido en la raíz.
> - `apps/api/` → API NestJS (`@webastro/api`)
> - `apps/web/` → Frontend Astro (`@webastro/web`)
> - Contexto agentico (fuente de verdad): `docs/`, `ai-specs/`, `openspec/`, `.opencode/` en la raíz.
> - No duplicar `docs/`, `ai-specs/`, `opencode.json`, `AGENTS.md` ni `openspec/` dentro de `apps/*`.

## Context to load

Always read these files before starting any work:

- `docs/base-standards.md` — core principles, single source of truth
- `docs/backend-standards.md` — for any backend task
- `docs/frontend-standards.md` — for any frontend task
- `docs/documentation-standards.md` — for docs, API spec, or data model changes
- `docs/api-spec.yml` — API contracts (update before implementing API changes)
- `docs/data-model.md` — domain entities and database conventions

For implementation, adopt the relevant agent role:
- Backend work → `ai-specs/agents/backend-developer.md`
- Frontend work → `ai-specs/agents/frontend-developer.md`

Use `ai-specs/skills/` for workflow guidance when applicable (enrich-us, commit, code-auditing, using-git-worktrees).

## Skills

Skills live in `ai-specs/skills/`. When a request matches a skill's description, load and follow the corresponding `SKILL.md` automatically before continuing.

Available skills:
- `ai-specs/skills/enrich-us/SKILL.md` — enrich a vague user story before planning
- `ai-specs/skills/using-git-worktrees/SKILL.md` — isolated workspace per feature
- `ai-specs/skills/code-auditing/SKILL.md` — systematic 7-phase code audit
- `ai-specs/skills/commit/SKILL.md` — conventional commits and PR creation

## Custom commands (OpenCode)

The following custom commands are defined in `opencode.json` for the SSD workflow:

| Command | Description |
|---------|-------------|
| `/enrich-us TICKET-ID` | Enrich a vague user story before planning |
| `/opsx-explore [tema]` | Explore mode — thinking partner for ideas and problems |
| `/opsx-propose <nombre>` | Propose a new OpenSpec change with all artifacts |
| `/opsx-apply [nombre]` | Implement tasks from OpenSpec artifacts following TDD |
| `/verify [nombre]` | Validate implementation against OpenSpec scenarios |
| `/adversarial-review` | Systematic 7-phase code quality audit |
| `/opsx-archive [nombre]` | Archive a completed change and sync delta specs |
| `/opsx-sync [nombre]` | Sync delta specs from a change to main specs |
| `/commit` | Create conventional commits and pull request |

**Agent behavior (important):** Commands bound to an agent switch the current session to that agent, and the selection stays after the command finishes. `/enrich-us`, `/opsx-explore`, and `/opsx-propose` run on the read-only `plan` agent, so any plain instruction typed afterwards also runs in Plan (no edits). To return to Build, press `Tab` → Switch agent, or run a build-bound command (`/opsx-apply`, `/verify`, `/commit`, `/opsx-archive`, `/opsx-sync`). New sessions always start on `build` (`default_agent` in `opencode.json`).

## Non-negotiable rules

1. One task at a time. Never skip ahead.
2. Write the failing test first. Never write production code before a failing test exists.
3. All code fully typed. No `any` without explicit justification.
4. If a fix or change appears after `/opsx-apply` and before `/opsx-archive`: update OpenSpec artifacts first, then code. Never code-only fixes.
5. If anything is ambiguous in the specs, ask before assuming.
6. Documentation is the source of truth — specs before code, always.
7. Project uses `openspec/` (not `.openspec/`) for OpenSpec artifacts.
8. This project uses **OpenSpec 2.3.0+** — ensure the CLI is installed (`npm install --save-dev @fission-ai/openspec`) before running SSD commands.
9. **Archiving**: Always archive changes with the native CLI, never manually:
   `pnpm exec openspec archive <change-name> --yes`
   This bypasses the interactive prompt that the generated skill tries to trigger manually. Do NOT hand-edit specs to "sync" them before archiving — the CLI with `--yes` syncs deltas to main specs automatically. If the change has no spec deltas (e.g., only tooling/docs), the archive still runs cleanly.
