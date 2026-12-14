# Prototype vs. New Version Visual Comparison (P5.15a)

These scripts capture the same screens and sheets in the prototype (`app/`) and the new version
(`platform/`) using identical **fictitious** data across three themes at a 390 px width.
All generated artifacts live in `compare/.work/` (not tracked in git).

## Files

- `make-snapshot.mjs` — fictitious "Download everything" dataset (89 records).
- `setup.mjs proto|next` — signs in and uploads the file via the "Загрузить из файла" button.
  If data is already present, accepts the "уже есть" toast and still writes `state-*.json`.
- `scenarios.mjs` — scenarios (screens and sheets) matched by user-visible labels.
  Uses tap instead of click (cards have a long-press handler for drag reordering). Navigation uses `link` or `button`.
- `run.mjs proto|next [pattern]` — runs across three themes; saves screenshots and DOM metrics (`.json`) to `.work/out/<version>/<theme>/`.
  Resets `lifeapp.screen` and opens Today between scenarios.
- `metrics.mjs` — DOM metrics: position, size, color, font, border radius, and shadow on buttons, links, headings, inputs, text, and icons; 1 px tolerance.
- `diff.mjs [pattern]` — pairwise comparison across **all** scenarios: pixels (`pixelmatch`, 0.5% threshold) and metrics. Pixels at 0.1 threshold miss subtle color differences, so "matched" requires both pixels and metrics to match.
  Scenarios in `NOT_COMPARED` (`scenarios.mjs`) are neither captured nor compared: the long tap is checked by the owner on an iPhone (#203), and the scenario step mutates data.
- `create-db.mjs` — creates an empty `ursa_shots` database if it does not exist yet (deletes nothing).
- `lib.mjs` — WebKit 390×844, ports 3200/3300.

## How to Run (from `platform/`, everything local)

Ports 3200 (prototype) and 3300 (new version). Port 3000 is the maintainer's dev server; do not touch it.
The new version runs **from its own working copy** (`git worktree`).

```bash
bun install
cp <main-repo-dir>/platform/.env .env                  # Postgres URL, fictitious password
bun compare/create-db.mjs                               # empty ursa_shots DB if missing
DATABASE_URL=<url-from-output> bun --bun drizzle-kit migrate
# URSA_PASSWORD for these servers is ursa-shots-password (see lib.mjs)
bun compare/make-snapshot.mjs

mkdir -p compare/.work/proto-data
DATA_DIR=compare/.work/proto-data URSA_PASSWORD=ursa-shots-password PORT=3200 bun ../server/server.js

DATABASE_URL=<ursa_shots> URSA_PASSWORD=ursa-shots-password bun --bun vite dev --host 127.0.0.1 --port 3300 --strictPort

bun compare/setup.mjs proto && bun compare/setup.mjs next
bun compare/run.mjs proto && bun compare/run.mjs next
bun compare/diff.mjs
```

Optionally run a single scenario: `bun compare/run.mjs proto 01-today`.

Note: the prototype server sets `Secure` cookies, which WebKit does not store over HTTP, so `setup.mjs`
fetches the cookie via request and injects it into the browser manually. The new version signs in via the normal form.
