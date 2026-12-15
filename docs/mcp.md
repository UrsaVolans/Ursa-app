# Agent Access (MCP)

MCP is a common standard through which AI agents (Claude, ChatGPT, Codex and others) connect to applications. Ursa exposes a single address: `https://<your-domain>/mcp`. Related issues: [#177](../../../issues/177) (the task), [#43](../../../issues/43) (agent permissions), [#272](../../../issues/272) (task archive).

Sign-in uses OAuth. No keys have to be copied.

## Connecting an agent

1. Give the agent the address `https://<your-domain>/mcp` (the exact URL configured for your instance is shown in the application: Settings → "Agents").
2. The agent opens an Ursa page in the browser. Sign in with your password.
3. Choose the access level and click "Connect".

Where to paste the address:

- **Claude** (website and app): open [claude.ai/customize/connectors](https://claude.ai/customize/connectors) → Add → Custom → Web.
- **Claude Code:** `claude mcp add --transport http ursa https://<your-domain>/mcp`, then in a session run `/mcp` → Authenticate.
- **ChatGPT:** `chatgpt.com/plugins` → Add.
- **Codex:** `codex mcp add ursa --url https://<your-domain>/mcp`, then `codex mcp login ursa`.

**Disconnecting:** Settings → "Agents" → "Disconnect". It takes effect immediately. To change the access level, disconnect the agent and connect it again.

Coding agents that develop Ursa itself are not given access: they do not need real data.

## Two modes

| | Read only | Read and write |
| --- | --- | --- |
| View tasks, habits, projects, spheres | yes | yes |
| Add a task, mark it done, reschedule it | no | yes |
| Mark a habit | no | yes |
| Archive a task and restore it | no | yes |
| Erase anything permanently | no | no |

"Read only" is preselected on the consent page.

An agent can archive and restore tasks but cannot erase them. Archiving is the same "deleted" mark that "Delete" sets in the application: the task disappears from Today, Inbox, the project and search, but the record stays in the database with all its fields. Restoring puts the task back in its former place: the same day, project and spheres. Archiving projects and habits is not available to agents.

| Tool | What it does |
| --- | --- |
| `get_day` | Tasks and habits for a day |
| `get_inbox` | Inbox and Someday |
| `search_tasks` | Tasks by words, period and status (up to 100); with `archived: true` only the archive, most recently archived last |
| `list_projects`, `get_project` | All projects, and one project in full |
| `list_spheres` | Spheres of life |
| `add_task` | A new task *(read-and-write mode only)* |
| `set_task_done` | Mark a task done or reopen it *(same)* |
| `move_task` | Move to another day, project or sphere *(same)* |
| `mark_habit` | Mark a habit for a day *(same)* |
| `archive_task` | Move a task to the archive *(same)* |
| `restore_task` | Restore a task from the archive *(same)* |

Images are not returned.

## Server configuration

The server needs two environment variables for agent connections:

- `URSA_AUTH_SECRET` — a random string of at least 32 characters used to sign tokens. Without it, the application works normally, but agents cannot be connected.
- `URSA_URL` — the public origin of the application (for example, `https://ursa.example.com`). In production, agent access stays disabled until `URSA_URL` is set. In local development (`NODE_ENV !== "production"`), it defaults to `http://localhost:3000`.

## Security review notes

**How it works**

- Better Auth 1.7.30: `mcp()`, `cimd()`, `jwt()`. Clients register through CIMD, with DCR as a fallback (at most 20 registrations per hour from one address) ([`oauth.ts`](../platform/src/server/oauth.ts)).
- The access token is a JWT valid for one hour and bound to `/mcp`. The refresh token lasts 30 days and changes on every refresh.
- Every request checks that the consent has not been revoked. Permissions are the intersection of the consent and the token ([`mcp.ts`](../platform/src/server/mcp.ts)).
- Write tools are registered only for the "read and write" mode.

**Specifics**

- There is a single user, and sign-in uses the application's existing password. A one-hour Better Auth session is opened from code, and only after an ordinary session has been verified.
- Of the library's endpoints only `authorize`, `token`, `revoke`, `register`, `jwks` and `.well-known` are exposed. The consent page is the application's own.
- There are no confirmations for individual actions: an agent cannot erase at all, and a task is restored from the archive with a single `restore_task` call.
- There is no change journal. The server log records the agent name, the tool name and the id of the record being changed.

**The diary is not exposed.** Decision of 2026-12-06: before agents can read it, the application needs a read journal in settings, key rotation and a server review (SSH, firewall).

**Also keep in mind.** Whatever an agent reads reaches the provider of that agent. There are no database backups yet ([#266](../../../issues/266)): until they exist, a mistake made by an agent in "read and write" mode has to be corrected by hand.
