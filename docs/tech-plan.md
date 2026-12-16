# Technical Plan — Ursa App

> **About this plan**
> Authoritative technical plan derived from the [product](product-spec.md) and [design](design-spec.md) specifications. Tasks are tracked in [Issues](../../../issues). Historical prototype delivery tables and legacy migration notes live in [archive/retired-specs.md](archive/retired-specs.md).

## 1. Platform Stack

Ursa App runs in `platform/` as a full-stack web application deployed on a single server with PostgreSQL:

- **TanStack Start (React):** UI screens, server functions, `/api`, and `/mcp` in one application.
- **Bun:** runtime, package manager, test runner, and build tool (no Node inside `platform/`).
- **PostgreSQL + Drizzle + Zod:** relational tables in the `ursa` schema, schema-validated payloads, migrations generated via `bun run db:generate`.
- **Tailwind + shadcn/ui:** strict token-only design system ([design-system.md](design-system.md)), enforced by automated tests (`no-raw-values.test.ts`, `tokens.test.ts`).
- **Local development without Docker:** Bun and local PostgreSQL (DBngin) directly on macOS; Docker is used for production deployment ([deploy.md](deploy.md)).
- **One PostgreSQL server for future modules/apps:** dedicated `ursa` schema with a schema-limited role; future Menu modules live in the same database and connect cleanly to core tables (`tasks`, `habits`, `projects`, `spheres`, dates).

## 2. Data Model & Protection

Every domain record follows three rules: permanent `id`, `updatedAt` timestamp, and soft deletion (`deletedAt`). Details: [data-schema.md](data-schema.md).

- **Core tables:** `spheres`, `projects`, `project_spheres`, `milestones`, `tasks`, `task_spheres`, `time_entries`, `habits`, `habit_spheres`, `habit_marks`, `photos`, `project_notes`, `day_logs`, `diary` (legacy/day-state store), `settings`, `outbox`, `sessions`, `oauth_*`.
- **Computed views (not duplicated in tables):** Inbox (no sphere and no project) and Someday (no date).
- **Core + Light Modules pattern:** upcoming Menu modules (`Idea catcher`, `Events & Trips`, `Shopping`, `Subscriptions`, `Medicine`, `Pets`, `Breathing`) store only their domain-specific tables and plug into Today's tasks, habits, and calendar rather than duplicating task engines.
- **Protection & portability:**
  - Read-only fallback notice when the server is unreachable.
  - **"Download everything"** (JSON snapshot) and **"Upload from file"** (safe additive merge with preview, never overwriting existing records blindly).
  - **Off-server encrypted backups** to S3-compatible object storage are tracked in [#266](../../../issues/266).

## 3. Vault Bridge & Agent Access

- **MCP (live, #177):** OAuth sign-in with `"read only"` and `"read and write"` modes (without deletion); see [mcp.md](mcp.md).
- **Obsidian vault bridge (planned, #8):** one transport-agnostic contract in [bridge-agreement.md](bridge-agreement.md), implemented as a lightweight local script syncing project task mirrors, project logs, milestones, and daily plans without duplicating entries.

## 4. Visual System & Viewports

- **Single active theme — Night Glass (2026-12-15):** smoked-crystal frosted glass over the night aurora sky (`#441`), retiring legacy opaque Themes A, B, and C. Semantic glass tokens keep a paired daytime **Light Glass** theme easy to add later via token/sky swap.
- **Viewports:** phone-width column (`440 px`) floating over the full-viewport sky on desktop; dedicated wide-screen multi-column layout is planned for later.

## 5. Platform Delivery Status

Core platform migration (milestone **Migration to TanStack Start**, [#175](../../../issues/175)) is complete except for one final manual phone verification ([#203](../../../issues/203)):

- [x] **P1. Skeleton, local setup, and automated tests** ([#171](../../../issues/171), [#183](../../../issues/183))
- [x] **P2. Database schema, dates/links, sign-in, and data layer** ([#172](../../../issues/172), [#184](../../../issues/184), [#185](../../../issues/185), [#186](../../../issues/186))
- [x] **P3. Design tokens, base UI components, and icons** ([#173](../../../issues/173), [#187](../../../issues/187), [#188](../../../issues/188))
- [x] **P5. Core screens (P5.1–P5.14)** ([#189](../../../issues/189)–[#202](../../../issues/202))
- [ ] **P5.15. Final manual parity check on phone** ([#203](../../../issues/203))
- [x] **P6. Production deployment & replacement** (2026-12-10, [#176](../../../issues/176), [deploy.md](deploy.md))
- [x] **P7. Agent access (MCP & OAuth)** (2026-12-10, [#177](../../../issues/177), [mcp.md](mcp.md))

## 6. Next Engineering Waves (After Migration)

1. **Night Glass & Core Polish:** sole Night Glass theme & `/design` update ([#441](../../../issues/441)), Today/Habits/Spheres/Menu refinements ([#442](../../../issues/442)–[#445](../../../issues/445), [#461](../../../issues/461), [#463](../../../issues/463)), pull-down dashboards ([#465](../../../issues/465)), Photo of the day on Today ([#467](../../../issues/467)), sphere color palette ([#95](../../../issues/95)).
2. **Planning & Reflection Enhancements:** Timeline mode on Today, Day mood/energy check-in, Week overview in Calendar (`Week | Month`), Weekly Review flow, Global Search, Task rating ([#7](../../../issues/7)).
3. **Menu Life Modules:** `Shopping` (`Buy now` + `Wishlist`, [#72](../../../issues/72)), `Events & Trips` (unified feed, archive, yearly recurrence, [#83](../../../issues/83)), `Subscriptions`, `Idea catcher`, `Medicine` ([#107](../../../issues/107)), `Pets`, `Breathing`.
4. **Operations & Sync:** Vault bridge ([#8](../../../issues/8)), encrypted off-server backups ([#266](../../../issues/266)), cross-links ([#108](../../../issues/108)).
