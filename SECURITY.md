# Security Policy

Ursa App is a personal project. The production site holds the author's real data and is protected by a password.

## Reporting a vulnerability

If you find a vulnerability, do **not** open a public issue. Contact the project owner directly through the contact details on the owner's GitHub profile.

## What is configured

- **Dependabot alerts** and **automatic security updates** are enabled for the repository.
- **Dependabot** checks the dependencies of `platform/` weekly and opens update pull requests (label `dependencies`).
- `platform/`: `bun audit` checks for known vulnerabilities in dependencies and runs in CI ([.github/workflows/platform-ci.yml](.github/workflows/platform-ci.yml)).
- The `main` branch is protected by the policy in [AGENTS.md](AGENTS.md): direct pushes to `main` are forbidden, and all work goes through pull requests.
- Secrets (keys, tokens, passwords) are never stored in code: only in `.env` (not in git) or in the deployment platform's secrets.

## What is not available, and why

- **Branch protection and rulesets on `main`** are not available: GitHub requires a paid plan for this feature on private repositories. They can be enabled when the repository is public or the plan changes.
- **Secret scanning** for private repositories is part of the paid GitHub Advanced Security and is not enabled. It is available for free on public repositories.
