// Verifies OpenSpec workflow invariants for Ursa App:
// 1. Strict OpenSpec validation (`openspec validate --all --strict`) and archived task completion (`openspec validate --archived`).
// 2. Every active or archived change declares a positive integer `x-issue` in `.openspec.yaml`.
// 3. `CLAUDE.md` links to `AGENTS.md`, `.claude/skills/*` and `.grok/skills/*` mirror `.agents/skills/*`, and `tooling/bin/openspec` is executable.
// 4. With `--require-archived` (CI gate), no unarchived change directories remain under `openspec/changes/`.

import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, statSync } from "node:fs";
import path from "node:path";

export type Finding = {
  kind: "archive" | "metadata" | "links" | "cli";
  where: string;
  detail: string;
};

export type CheckOptions = {
  requireArchived?: boolean;
};

const LINKED_SKILL_DIRS = [".claude/skills", ".grok/skills"] as const;
const X_ISSUE_LINE = /^x-issue:\s*([1-9]\d*)(?:\s*(?:#.*)?)?$/;

export function hasValidIssueMetadata(yamlText: string): boolean {
  for (const rawLine of yamlText.split(/\r?\n/)) {
    if (X_ISSUE_LINE.test(rawLine)) return true;
  }
  return false;
}

function checkChangeDir(rootDir: string, relDir: string, findings: Finding[]): void {
  const metaRel = path.posix.join(relDir, ".openspec.yaml");
  const metaAbs = path.join(rootDir, metaRel);
  if (!existsSync(metaAbs)) {
    findings.push({
      kind: "metadata",
      where: metaRel,
      detail: "Missing .openspec.yaml (must declare x-issue: <number>)",
    });
    return;
  }
  const text = readFileSync(metaAbs, "utf8");
  if (!hasValidIssueMetadata(text)) {
    findings.push({
      kind: "metadata",
      where: metaRel,
      detail: "Missing or invalid x-issue (expected a positive integer, e.g. x-issue: 682)",
    });
  }
}

export function checkOpenSpecRepo(rootDir: string, options: CheckOptions = {}): Finding[] {
  const findings: Finding[] = [];
  const requireArchived = options.requireArchived ?? false;

  // 1. Wrapper script exists and is executable
  const cliRel = "tooling/bin/openspec";
  const cliAbs = path.join(rootDir, cliRel);
  if (!existsSync(cliAbs)) {
    findings.push({ kind: "cli", where: cliRel, detail: "OpenSpec wrapper script is missing" });
  } else {
    const mode = statSync(cliAbs).mode;
    if ((mode & 0o111) === 0) {
      findings.push({
        kind: "cli",
        where: cliRel,
        detail: "OpenSpec wrapper script is not executable",
      });
    }
  }

  // 2. CLAUDE.md symlink points to AGENTS.md
  const claudeRel = "CLAUDE.md";
  const claudeAbs = path.join(rootDir, claudeRel);
  const agentsAbs = path.join(rootDir, "AGENTS.md");
  if (!existsSync(claudeAbs)) {
    findings.push({
      kind: "links",
      where: claudeRel,
      detail: "CLAUDE.md is missing (must symlink to AGENTS.md)",
    });
  } else {
    const stat = lstatSync(claudeAbs);
    if (!stat.isSymbolicLink()) {
      findings.push({
        kind: "links",
        where: claudeRel,
        detail: "CLAUDE.md must be a symlink to AGENTS.md",
      });
    } else {
      const target = readlinkSync(claudeAbs);
      const resolved = path.resolve(rootDir, target);
      if (resolved !== agentsAbs || !existsSync(resolved)) {
        findings.push({
          kind: "links",
          where: claudeRel,
          detail: `CLAUDE.md links to '${target}', expected 'AGENTS.md'`,
        });
      }
    }
  }

  // 3. Skill symlinks in .claude/skills and .grok/skills mirror .agents/skills
  const canonicalSkillsAbs = path.join(rootDir, ".agents/skills");
  const canonicalSkills = existsSync(canonicalSkillsAbs)
    ? readdirSync(canonicalSkillsAbs, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];

  if (canonicalSkills.length === 0) {
    findings.push({
      kind: "links",
      where: ".agents/skills",
      detail: "No skill directories found under .agents/skills",
    });
  } else {
    for (const linkedDirRel of LINKED_SKILL_DIRS) {
      const linkedDirAbs = path.join(rootDir, linkedDirRel);
      if (!existsSync(linkedDirAbs)) {
        findings.push({
          kind: "links",
          where: linkedDirRel,
          detail: `Missing skill link directory (expected symlinks to .agents/skills/*)`,
        });
        continue;
      }

      const expected = new Set(canonicalSkills);
      const actualEntries = readdirSync(linkedDirAbs, { withFileTypes: true });
      const actualNames = new Set<string>();

      for (const entry of actualEntries) {
        if (entry.name.startsWith(".")) continue;
        actualNames.add(entry.name);
        const linkRel = path.posix.join(linkedDirRel, entry.name);
        const linkAbs = path.join(linkedDirAbs, entry.name);

        if (!expected.has(entry.name)) {
          findings.push({
            kind: "links",
            where: linkRel,
            detail: `Extra entry not present in .agents/skills/`,
          });
          continue;
        }

        const stat = lstatSync(linkAbs);
        if (!stat.isSymbolicLink()) {
          findings.push({
            kind: "links",
            where: linkRel,
            detail: `Expected a symlink to ../../.agents/skills/${entry.name}`,
          });
          continue;
        }

        const target = readlinkSync(linkAbs);
        const resolved = path.resolve(linkedDirAbs, target);
        const expectedAbs = path.join(canonicalSkillsAbs, entry.name);
        if (resolved !== expectedAbs || !existsSync(resolved)) {
          findings.push({
            kind: "links",
            where: linkRel,
            detail: `Symlink points to '${target}', expected '../../.agents/skills/${entry.name}'`,
          });
        }
      }

      for (const skill of canonicalSkills) {
        if (!actualNames.has(skill)) {
          findings.push({
            kind: "links",
            where: path.posix.join(linkedDirRel, skill),
            detail: `Missing symlink to ../../.agents/skills/${skill}`,
          });
        }
      }
    }
  }

  // 4. Active and archived changes: check x-issue metadata and (in CI) forbid unarchived changes
  const changesAbs = path.join(rootDir, "openspec/changes");
  if (existsSync(changesAbs)) {
    for (const entry of readdirSync(changesAbs, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (!entry.isDirectory()) continue;
      if (entry.name === "archive") continue;
      const rel = path.posix.join("openspec/changes", entry.name);
      checkChangeDir(rootDir, rel, findings);
      if (requireArchived) {
        findings.push({
          kind: "archive",
          where: rel,
          detail:
            "Unarchived OpenSpec change: archive it in the same PR (openspec-archive-change) before merging",
        });
      }
    }

    const archiveAbs = path.join(changesAbs, "archive");
    if (existsSync(archiveAbs)) {
      for (const entry of readdirSync(archiveAbs, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      )) {
        if (!entry.isDirectory()) continue;
        checkChangeDir(rootDir, path.posix.join("openspec/changes/archive", entry.name), findings);
      }
    }
  }

  return findings;
}

function runCli(rootDir: string, args: string[]): boolean {
  const cliAbs = path.join(rootDir, "tooling/bin/openspec");
  const result = Bun.spawnSync([cliAbs, ...args], {
    cwd: rootDir,
    stdout: "inherit",
    stderr: "inherit",
  });
  return result.exitCode === 0;
}

if (import.meta.main) {
  const requireArchived = process.argv.includes("--require-archived");
  const rootDir = path.resolve(import.meta.dir, "..");

  // Run strict OpenSpec validation first so active changes still report spec/delta errors clearly.
  const strictOk = runCli(rootDir, ["validate", "--all", "--strict"]);
  const archivedOk = runCli(rootDir, ["validate", "--archived"]);
  const findings = checkOpenSpecRepo(rootDir, { requireArchived });

  if (findings.length > 0) {
    console.error("\nOpenSpec workflow checks failed:");
    for (const finding of findings) {
      console.error(`- [${finding.kind}] ${finding.where}: ${finding.detail}`);
    }
  }

  if (!strictOk || !archivedOk || findings.length > 0) {
    process.exit(1);
  }
}
