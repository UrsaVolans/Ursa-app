# Stack Decisions and Lessons (2026-12-06)

> **Purpose of this file**
> The outcome of the discussion on the server side, the database and the platform of Ursa App: what was decided, why, and what is worth repeating (or not repeating) in the next application.
>
> Decisions are the project owner's. Lessons are the maintainers' conclusions, not decisions.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Platform | **TanStack Start** (React): screens and server in one application | The prototype stabilized the interface; it is time to replace it with a full version instead of patching it |
| Runtime | **Bun** | Owner's choice |
| Database | **PostgreSQL with real tables**, not JSON boxes | Other applications are planned and can use the same Postgres; moving away from SQLite while the application is small |
| Tables and validation | **Drizzle** (schema and migrations), **Zod** (what arrives in the API and MCP) | A schema described in code is a living schema; one set of rules for the application and for agents |
| Number of databases | **One Postgres server for all applications**, with a schema and a login per application | The database server is shared; the server parts of applications are separate |
| Server part | **Separate for each application** | How to connect a next application (shared code, one repository or not) will be decided when it appears |
| Design system | **Tailwind + shadcn/ui**, built from **our own** variables | The interface was refined on the prototype and is ported **one to one**; shadcn is adapted to the look of Ursa, not the other way round |
| Backups | **Cloudflare R2** (built-in Dokploy backups), a second copy on the owner's computer; to be set up closer to the release | Chosen among R2, Backblaze B2, Hetzner Storage Box and a local copy. R2 has a free tier and Dokploy supports it; a local copy gives "three copies, two places, one at home" |
| Local development | **No Docker:** PostgreSQL through DBngin, Bun directly on the Mac. **Docker only for deployment** | Docker is heavy on the owner's computer |
| Server | VPS with 4 GB RAM, 2 ARM cores, 64 GB disk — sufficient | About 1.7–2 GB is used (system, Dokploy, Postgres, applications). Optimizations come closer to production |
| Prototype | **Frozen**: features go to the "After migration" milestone | Otherwise the rewrite chases a moving target |
| Test address | **Not needed** — this is a replacement, not a new version | Everything is verified locally; before the replacement "Download everything" is taken, and the old database is kept until comparison is finished |

## Considered and rejected

- **Stay on SQLite with backups (Litestream).** The least work, but other applications could not connect to the database by themselves.
- **Postgres with JSON boxes.** A quick migration, but balance, time per sphere and diary analysis are inconvenient to compute, and links between tables are not checked by the database.
- **PocketBase / Supabase.** Their access rules replace ours (#43); Supabase is heavy for a small ARM server.
- **Hono / Fastify / NestJS / FastAPI as a separate server.** Hono was proposed as a light server for a shared core; the full-stack TanStack Start was chosen instead. Honest drawbacks to keep in mind: agents know Start less well than Express or Hono, and server rendering is almost unnecessary for a personal application behind a password.
- **A shared core** (one API and MCP service for all applications). Not chosen: the server parts stay separate.

## Lessons for the next development

1. **Prototype first, platform second.** A prototype in plain JavaScript refined the interface quickly on a real phone; the platform was chosen knowing what was being built.
2. **Specification before engineering.** A data schema written in advance as "boxes that are tables" went straight into Postgres.
3. **Data "as on the server" from the start:** a permanent id, an update time, deletion by marking. This makes a lossless move possible from any storage.
4. **Choose the database with future applications and agents in mind,** not only the current application.
5. **Draw the architecture as a diagram before choosing a framework.** A misunderstanding about "shared core" versus "separate servers" was resolved only when a "who talks to whom" picture appeared.
6. **Do not build shared code in advance.** Shared code and links between applications wait until a second application exists.
7. **Local setup for the real computer.** Docker on a Mac is heavy, so native Postgres and Bun are used; Docker only where it is needed (deployment).
8. **Backups outside the server and encrypted,** when the data is personal (a diary). Decide before agents get write access.
9. **Freeze before rewriting,** with a single replacement point that includes an export and a comparison of data.
10. **Decide one question at a time** and approve the plan before acting.
11. **Prototype details to carry over:** names without `ad…` / `banner` (a content blocker on a phone hid a button, #35); input fields of at least 16 px; sizes only from the design system.

## Next

- Technical plan, section 6 "Platform", tasks P1–P7: #171–#177.
- MCP and agent permissions: #43.
