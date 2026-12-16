# Ursa App

![CI](https://github.com/UrsaVolans/Ursa-app/actions/workflows/platform-ci.yml/badge.svg)
![Bun](https://img.shields.io/badge/runtime-Bun-fbf0df?logo=bun&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-latest-3178c6?logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/DB-PostgreSQL-4169e1?logo=postgresql&logoColor=white)

A personal life-management application: tasks, projects, spheres of life, habits, personal state, and modular everyday helpers connected into one system and optionally synced to a markdown notes vault (such as Obsidian). The project is developed with the help of AI coding agents and reviewed by its author.

- **Stack:** TanStack Start, Bun, Drizzle, and PostgreSQL ([stack decisions](docs/stack-decisions.md)).

## Goals

- A personal application that is functionally comparable to existing task and habit trackers but follows its own design.
- A basic first version with room to grow.
- Data protection from the start.

## Working principles

- Specifications first, engineering second.
- Anything outside the current scope goes to the backlog ("Later" in the product specification), not into work.
- Small steps and frequent commits. Every change goes through a pull request.

## Repository layout

| Path | Contents |
| --- | --- |
| [platform/](platform) | The application (TanStack Start, Bun, Drizzle, PostgreSQL) |
| [docs/local-setup.md](docs/local-setup.md) | Running the application locally on a Mac |
| [docs/deploy.md](docs/deploy.md) | Generic deployment guide: Docker, PostgreSQL, HTTPS proxy, backups, and rollback |
| [docs/mcp.md](docs/mcp.md) | Connecting an AI agent to the application |
| [docs/tech-plan.md](docs/tech-plan.md) | Technical plan; this repository holds the authoritative version |
| [docs/stack-decisions.md](docs/stack-decisions.md) | Why this stack was chosen |
| [docs/product-spec.md](docs/product-spec.md) | Product specification: core horizons, life modules, and roadmap |
| [docs/design-spec.md](docs/design-spec.md) | Design specification: screens, states, and visual language |
| [docs/design-system.md](docs/design-system.md) | Design tokens, Night Glass surfaces, and shared components |
| [docs/design-brief.md](docs/design-brief.md) | Visual design collaboration brief: guardrails and open creative exploration |
| [docs/archive/retired-specs.md](docs/archive/retired-specs.md) | Archived historical notes (retired Themes A–C, standalone Diary, prototype history) |
| [docs/data-schema.md](docs/data-schema.md) | Data schema |
| [docs/bridge-agreement.md](docs/bridge-agreement.md) | Vault-agnostic contract for syncing tasks, project logs, and daily plans |
| [AGENTS.md](AGENTS.md) | Guide for contributors and agents: picking up tasks, delivering work, review and merge |
| [SECURITY.md](SECURITY.md) | Security policy |
| [Issues](../../issues) | Tasks; status and priority are expressed by labels |

## Status

The prototype was replaced on 2026-12-10 and removed from the repository ([#434](../../issues/434), reachable in git history). One check on a real phone remains ([#203](../../issues/203)).

Migration tasks belong to the milestone [Migration to TanStack Start](../../milestone/1), summarized in [#175](../../issues/175). New features and ideas belong to [After migration](../../milestone/2); tasks from there that are ready for work may be taken too.

- [x] **Skeleton and local setup** — TanStack Start, Bun, PostgreSQL ([#171](../../issues/171))
- [x] **Foundation** — tests (#183), tables (#172), dates and links (#184), sign-in (#185), data layer (#186)
- [x] **Design system** — tokens and themes (#173), components (#187), icons (#188)
- ~~**Data migration** (#174)~~ — dropped: the application started from an empty database; the prototype's data stays as an archive
- [x] **Screens at parity with the prototype** — shell, spheres, Today, task sheet, groupings, inbox, projects, project screen, milestones, notes, habits, settings, "Idea or bug" (#189–#202)
- [x] **Deployment image** — Dockerfile on Bun, production server, image check in CI, [instructions](docs/deploy.md) (#176)
- [x] **Production rollout** (2026-12-10) — legacy prototype replaced by the TanStack Start application on PostgreSQL (#176)
- [x] **Agent access (MCP)** (2026-12-10) — password sign-in; "read only" or "read and write" modes; [how to connect](docs/mcp.md) (#177)
- [ ] **Comparison with the prototype** — side-by-side screenshots done (#246); remaining differences are fixed as separate tasks; check on a phone (#203)
- [ ] **Backups to object storage** — later, after the rollout

Details: [technical plan, section 6](docs/tech-plan.md).

## Running locally

No Docker: Bun and PostgreSQL (started through DBngin) run directly on a Mac. Full instructions: [docs/local-setup.md](docs/local-setup.md). In short:

```bash
cd platform
cp .env.example .env
bun install
bun run dev
```

Open `http://localhost:3000`; the page should report that the database is connected. Tooling in `platform/`: Bun only (no Node), **oxlint** and **oxfmt** for linting and formatting (`bun run lint`, `bun run format`), `bun audit` for dependency vulnerabilities, and the latest TypeScript.

## Deployment

Ursa runs as a Docker container built from `platform/Dockerfile` with an external PostgreSQL database and an HTTPS reverse proxy. See [docs/deploy.md](docs/deploy.md) for requirements, environment variables, database setup, and rollback instructions.

## Security

- What is configured and what is not: [SECURITY.md](SECURITY.md).
- Dependabot checks the dependencies of `platform/` every week.
- Secrets live only in `.env` (not in git) and in the deployment secrets.

## Notes

- **The authoritative specifications live in `docs/` in this repository**, alongside the code, technical plan, and tasks.
- **There is no real data in this repository.** The author's entries are stored on the server and only the author has access. The repository holds code and documents; tests use fictitious data.
- **Application assets only:** `platform/public/` holds the app icons and background artwork (`frost-sky.webp`). Personal screenshots and photos are kept out of the repository; tests use fictitious data and synthetic or royalty-free fixtures.

## License

No license (all rights reserved). The source code is published for reading only.
