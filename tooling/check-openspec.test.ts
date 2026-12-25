import { afterEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { checkOpenSpecRepo, hasValidIssueMetadata } from "./check-openspec";

const tempDirs: string[] = [];

function createFixture(): string {
  const root = mkdtempSync(path.join(tmpdir(), "ursa-openspec-check-"));
  tempDirs.push(root);

  mkdirSync(path.join(root, "tooling/bin"), { recursive: true });
  const cli = path.join(root, "tooling/bin/openspec");
  writeFileSync(cli, "#!/bin/sh\nexit 0\n");
  chmodSync(cli, 0o755);

  writeFileSync(path.join(root, "AGENTS.md"), "# Agents\n");
  symlinkSync("AGENTS.md", path.join(root, "CLAUDE.md"));

  for (const skill of ["openspec", "openspec-propose"]) {
    mkdirSync(path.join(root, ".agents/skills", skill), { recursive: true });
    writeFileSync(path.join(root, ".agents/skills", skill, "SKILL.md"), "# skill\n");
  }
  for (const dir of [".claude/skills", ".grok/skills"]) {
    mkdirSync(path.join(root, dir), { recursive: true });
    for (const skill of ["openspec", "openspec-propose"]) {
      symlinkSync(`../../.agents/skills/${skill}`, path.join(root, dir, skill));
    }
  }

  mkdirSync(path.join(root, "openspec/changes/archive"), { recursive: true });
  mkdirSync(path.join(root, "openspec/specs"), { recursive: true });
  return root;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("hasValidIssueMetadata", () => {
  test("accepts positive integer x-issue with optional comment", () => {
    expect(hasValidIssueMetadata("schema: spec-driven\nx-issue: 682\n")).toBe(true);
    expect(hasValidIssueMetadata("x-issue: 42 # tracked issue")).toBe(true);
  });

  test("rejects missing, zero, negative, or non-numeric x-issue", () => {
    expect(hasValidIssueMetadata("schema: spec-driven\n")).toBe(false);
    expect(hasValidIssueMetadata("x-issue: 0\n")).toBe(false);
    expect(hasValidIssueMetadata("x-issue: -5\n")).toBe(false);
    expect(hasValidIssueMetadata("x-issue: #682\n")).toBe(false);
    expect(hasValidIssueMetadata("x-issue: abc\n")).toBe(false);
    expect(hasValidIssueMetadata("  x-issue: 682\n")).toBe(false);
  });
});

describe("checkOpenSpecRepo", () => {
  test("passes on a clean repository with valid links and empty archive", () => {
    const root = createFixture();
    expect(checkOpenSpecRepo(root, { requireArchived: true })).toEqual([]);
  });

  test("allows an active change locally when x-issue is valid, but blocks it with requireArchived", () => {
    const root = createFixture();
    const changeDir = path.join(root, "openspec/changes/add-filters");
    mkdirSync(changeDir, { recursive: true });
    writeFileSync(path.join(changeDir, ".openspec.yaml"), "schema: spec-driven\nx-issue: 701\n");

    expect(checkOpenSpecRepo(root, { requireArchived: false })).toEqual([]);
    const ciFindings = checkOpenSpecRepo(root, { requireArchived: true });
    expect(ciFindings).toHaveLength(1);
    expect(ciFindings[0]?.kind).toBe("archive");
    expect(ciFindings[0]?.where).toBe("openspec/changes/add-filters");
  });

  test("flags missing or invalid x-issue on active and archived changes", () => {
    const root = createFixture();
    const archivedDir = path.join(root, "openspec/changes/archive/2026-12-25-add-filters");
    mkdirSync(archivedDir, { recursive: true });
    writeFileSync(path.join(archivedDir, ".openspec.yaml"), "schema: spec-driven\n");

    const findings = checkOpenSpecRepo(root, { requireArchived: true });
    expect(findings).toHaveLength(1);
    expect(findings[0]?.kind).toBe("metadata");
    expect(findings[0]?.where).toBe(
      "openspec/changes/archive/2026-12-25-add-filters/.openspec.yaml",
    );
  });

  test("flags missing CLAUDE.md symlink and drifted skill symlinks", () => {
    const root = createFixture();
    rmSync(path.join(root, "CLAUDE.md"));
    rmSync(path.join(root, ".grok/skills/openspec-propose"));

    const findings = checkOpenSpecRepo(root, { requireArchived: true });
    expect(findings.map((f) => `${f.kind}:${f.where}`)).toEqual([
      "links:CLAUDE.md",
      "links:.grok/skills/openspec-propose",
    ]);
  });

  test("flags non-executable tooling/bin/openspec", () => {
    const root = createFixture();
    chmodSync(path.join(root, "tooling/bin/openspec"), 0o644);

    const findings = checkOpenSpecRepo(root, { requireArchived: true });
    expect(findings).toHaveLength(1);
    expect(findings[0]?.kind).toBe("cli");
  });
});
