# Security Policy

Ursa App is a personal project. The production site holds the author's real data and is protected by a password.

## Reporting a vulnerability

If you find a vulnerability, do **not** open a public issue. Use **Report a vulnerability** on the [Security tab](https://github.com/UrsaVolans/Ursa-app/security/advisories/new) of this repository (private vulnerability reporting). The report is visible only to the project owner.

## What is configured

- **Dependabot alerts** and **automatic security updates** are enabled for the repository.
- **Dependabot** checks the dependencies of `platform/` weekly and opens update pull requests (label `dependencies`).
- `platform/`: `bun audit` checks for known vulnerabilities in dependencies and runs in CI ([.github/workflows/platform-ci.yml](.github/workflows/platform-ci.yml)).
- The `main` branch is protected: direct pushes, force-pushes and deletion are blocked for everyone, including the owner; all changes go through pull requests (no approvals are required, so any contributor may merge, see [AGENTS.md](AGENTS.md)). Required status checks are not set, because the CI workflow runs only for changes in `platform/`.
- **Secret scanning** and **push protection** are enabled: a push that contains a recognised key or token is blocked.
- **Private vulnerability reporting** is enabled (see above).
- Secrets (keys, tokens, passwords) are never stored in code: only in `.env` (not in git) or in the deployment platform's secrets.
