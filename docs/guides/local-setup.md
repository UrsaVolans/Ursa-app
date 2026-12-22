# Running Ursa Locally on a Mac

For the project owner and for contributors. The application lives in `platform/`. **Docker is not needed.**

## One-time setup

1. **DBngin** (database manager): https://dbngin.com/download. Drag it to Applications and open it.
   - Click "+" → PostgreSQL → version `18.4_arm` → port `5432` → Create → Start. A green indicator means the database is running.
2. **Bun** (runs the application). In a terminal:
   ```bash
   curl -fsSL https://bun.com/install | bash
   ```
   Close the terminal, open it again and check: `bun --version`.

## Starting the application

In a terminal, in the project folder:

```bash
cd platform
cp .env.example .env
bun install
bun run db:migrate
bun run db:seed
bun run dev
```

- `cp .env.example .env` is done once. If `.env` already exists, append any new variables from `.env.example`.
- `bun run db:migrate` creates the Ursa tables (schema `ursa`); repeat it whenever new migrations appear. `bun run db:seed` loads fictitious test data; running it again duplicates nothing.
- To start the database from scratch (**local only**): open the database in DBngin and run `drop schema ursa cascade;`, then run `db:migrate` and `db:seed` again.
- When the terminal shows `Local: http://localhost:3000/`, open that address on the Mac.
- The sign-in page ("Ursa App") opens first. The password is the `URSA_PASSWORD` line in `platform/.env` (on the author's Mac a fictitious `ursa-local-dev`).
- After sign-in, the Today screen opens with the fictitious seed data from `db:seed` (spheres, projects, tasks, habits, and notes). A session lasts a year; signing out goes through `POST /logout`.
- Unit tests: `bun run test`.
- Full local check (`lint`, `format --check`, `typecheck`, unit tests): `bun run check`.
- End-to-end and screen tests: `bun run test:e2e`. There is no need to run `bun run dev` separately: the command creates a test database `ursa_e2e` (the working database is untouched), fills it with fictitious data, starts the application on port 3100 and checks it in WebKit at phone width (390 px). Install the browser once before the first run: `bunx playwright install webkit`.
- To check an application that is already running: `E2E_URL=http://127.0.0.1:3000 bun run test:e2e` (the password comes from `.env`).

## Opening it on a phone

1. The phone and the Mac must be on the same Wi-Fi network.
2. In the terminal, next to `Local` there is a line `Network: http://192.168.…:3000/`. If it is missing, find the Mac's address: System Settings → Wi-Fi → Details → IP address.
3. Enter that address in the phone's browser.

To stop the application, press `Ctrl + C` in the terminal.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Notice *"The cloud did not respond (…). You can still browse, but changes will not save — reload the page a little later."* or an error instead of the page | Check that the server in DBngin is green, the port is `5432`, and the file `.env` exists in `platform/` |
| *"Sign-in is not configured: no password on the server."* | `platform/.env` has no `URSA_PASSWORD` line, or the password is shorter than 10 characters. Add it and restart `bun run dev` |
| *"Too many attempts. Wait 15 minutes."* | Five wrong passwords in a row lock sign-in from that address for 15 minutes. Restart `bun run dev` to clear the in-memory counter |
| `command not found: bun` | Close and reopen the terminal. If that does not help, repeat the Bun step |
| Does not open on the phone | Check Wi-Fi (same network); try turning off the VPN on the Mac and the phone |
| Port 3000 is busy | Stop the other run (`Ctrl + C`) or restart the terminal |

## Rules

- Real keys are written only to `.env`. That file is in `.gitignore` and never reaches git. `.env.example` holds fictitious values only.
- The local database has an empty password. That is acceptable for work on a personal Mac; the server is different.
