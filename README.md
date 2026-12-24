# Ursa App

![CI](https://github.com/UrsaVolans/Ursa-app/actions/workflows/platform-ci.yml/badge.svg)
![Bun](https://img.shields.io/badge/runtime-Bun-fbf0df?logo=bun&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-latest-3178c6?logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/DB-PostgreSQL-4169e1?logo=postgresql&logoColor=white)
![MCP](https://img.shields.io/badge/agents-MCP-8a63d2)

**A personal life-management app that AI agents can work with.** Tasks, projects, spheres of life, habits, and day notes live in one mobile-first app. Any AI agent that speaks MCP can read the day and, with permission, add tasks, mark habits, or reschedule work. Tasks and daily plans can also be synced to a markdown notes vault such as Obsidian.

The app is in daily production use by its author. It is built by AI coding agents working from written specifications, with every change reviewed by the author.

![Ursa screens: Today, Spheres, Projects, Menu (fictitious seed data)](docs/screenshots/overview.webp)

<sub>Screens at phone width with fictitious seed data: Today, Spheres, Projects, Menu.</sub>

## What it does

- **Today.** The day split into morning, day and evening, with a day strip and month calendar, a timer, a Timeline mode that tells the day as a story, and a pull-down day summary.
- **Spheres of life.** Every task, habit and project belongs to spheres such as health, career or family. A pull-down "stars" view shows the balance between them as a constellation, without judging.
- **Projects.** Projects by year with milestones, links, notes and photos, plus a summary of goals, routine, nearest deadlines and what needs attention.
- **Habits.** A week of dots on Today, a year map and a month calendar with "N of M days", without streaks.
- **Agent access over MCP.** One address, OAuth sign-in, and two modes: read only, or read and write. Agents can archive and restore tasks but can never erase anything. See [docs/tech-spec.md](docs/tech-spec.md#6-agent-access-mcp).
- **Vault bridge.** A vault-agnostic contract for syncing tasks, project logs and daily plans with markdown notes ([docs/tech-spec.md](docs/tech-spec.md#7-obsidian-vault-bridge)).
- **Your data stays yours.** "Download everything" and "Upload" export and restore the whole account as one file.

## How it is built

Ursa is an experiment in building a real product with AI coding agents while the author acts as product owner and reviewer.

- **Specifications first.** Three authoritative specs (product, design + design system, technical) live in [`docs/`](docs) and are the source of truth. Work outside the current scope goes to the backlog.
- **Issues as the work queue.** Every task is a GitHub issue with status and priority labels. Agents pick up issues labeled `status: ready` and follow [AGENTS.md](AGENTS.md): branch, checks, pull request, review, merge.
- **Small, reviewed steps.** Since the end of November 2026 the project has gone through about 300 merged pull requests and 185 closed issues. Nothing reaches `main` without a pull request and green CI.
- **Checks on every change.** oxlint, oxfmt, TypeScript, unit tests next to every logic module in `src/lib/`, and screen tests in WebKit at phone width.
- **Stack:** TanStack Start and React, Bun, PostgreSQL with Drizzle and Zod, Tailwind ([architectural decisions](docs/tech-spec.md#2-key-architectural-decisions)).

## Repository layout

| Path | Contents |
| --- | --- |
| [platform/](platform) | The application (TanStack Start, Bun, Drizzle, PostgreSQL) |
| [docs/product-spec.md](docs/product-spec.md) | Product specification: purpose, principles, horizons, and life modules |
| [docs/design-spec.md](docs/design-spec.md) | Design specification: Wave 1 themes, screens, states, and interactions |
| [docs/design-reference.md](docs/design-reference.md) | The approved design of every screen in both themes: geometry, colors, materials, motion |
| [docs/design-system.md](docs/design-system.md) | Design-system appendix: tokens, surfaces, shared components, and icons |
| [docs/tech-spec.md](docs/tech-spec.md) | Technical specification: stack, ADRs, data invariants, backups, MCP, and vault bridge |
| [docs/guides/local-setup.md](docs/guides/local-setup.md) | Running the application locally on a Mac |
| [docs/guides/deploy.md](docs/guides/deploy.md) | Deployment guide: Docker, PostgreSQL, HTTPS proxy, R2 backups, and rollback |
| [docs/archive/retired-specs.md](docs/archive/retired-specs.md) | Archived history (retired Themes A–C, Night Glass, standalone Diary, prototype migration) |
| [docs/screenshots/](docs/screenshots) | README overview collage with fictitious seed data |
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
- [x] **Deployment image** — Dockerfile on Bun, production server, image check in CI, [instructions](docs/guides/deploy.md) (#176)
- [x] **Production rollout** (2026-12-10) — legacy prototype replaced by the TanStack Start application on PostgreSQL (#176)
- [x] **Agent access (MCP)** (2026-12-10) — password sign-in; "read only" or "read and write" modes; [how to connect](docs/tech-spec.md#6-agent-access-mcp) (#177)
- [ ] **Comparison with the prototype** — side-by-side screenshots done (#246); remaining differences are fixed as separate tasks; check on a phone (#203)
- [ ] **Wave 1 themes: Frosted Light and Celestial Atlas** — theme foundation (#532), motion (#534), Today (#538), Projects (#540), Spheres (#543); real-phone check next
- [x] **Backups to object storage** — nightly encrypted `pg_dump` to Cloudflare R2, 14 copies ([#266](../../issues/266), [deploy guide](docs/guides/deploy.md#7-backups))

Live progress and upcoming work: [GitHub Issues](../../issues) and [Milestones](../../milestone/2).

## Running locally

No Docker: Bun and PostgreSQL (started through DBngin) run directly on a Mac. Full instructions: [docs/guides/local-setup.md](docs/guides/local-setup.md). In short:

```bash
cd platform
cp .env.example .env
bun install
bun run dev
```

Open `http://localhost:3000`; the page should report that the database is connected. Tooling in `platform/`: Bun only (no Node), **oxlint** and **oxfmt** for linting and formatting (`bun run lint`, `bun run format`), `bun audit` for dependency vulnerabilities, and the latest TypeScript.

## Deployment

Ursa runs as a Docker container built from `platform/Dockerfile` with an external PostgreSQL database and an HTTPS reverse proxy. See [docs/guides/deploy.md](docs/guides/deploy.md) for requirements, environment variables, database setup, and rollback instructions.

## Security

- What is configured and what is not: [SECURITY.md](SECURITY.md).
- Dependabot checks the dependencies of `platform/` every week.
- Secrets live only in `.env` (not in git) and in the deployment secrets.

## Notes

- **The authoritative specifications live in `docs/` in this repository**, alongside the code, technical plan, and tasks.
- **There is no real data in this repository.** The author's entries are stored on the server and only the author has access. The repository holds code and documents; tests use fictitious data.
- **Application assets only:** `platform/public/` holds the app icons and Wave 1 sky artwork (`platform/public/art/`: SVG masks and landscape pictures). `docs/screenshots/overview.webp` is the README overview collage built from fictitious seed data (`bun run db:seed`). Reference images, mood boards, personal screenshots, and PR screenshots are never committed to git.

## License

No license (all rights reserved). The source code is published for reading only.
