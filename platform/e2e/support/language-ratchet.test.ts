// Language-independence ratchet for platform/e2e (#438).
// Fails if any non-allowlisted e2e file uses Cyrillic or literal strings in text-based Playwright
// locators/assertions, or if an allowlisted file is already clean and should be removed.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const E2E_DIR = join(import.meta.dir, "..");

const EXCLUDED = new Set(["support/copy.ts", "support/language-ratchet.test.ts"]);

// Legacy files awaiting migration in stages 1-9 of #438.
// Remove files from this set as each stage completes; the ratchet fails if a clean file stays listed.
const ALLOWLIST = new Set([
  "calendar.webkit.test.ts",
  "data.test.ts",
  "day-logs.webkit.test.ts",
  "day-summary.webkit.test.ts",
  "diary.webkit.test.ts",
  "feedback.webkit.test.ts",
  "habit-page.webkit.test.ts",
  "habits-list.webkit.test.ts",
  "habits.webkit.test.ts",
  "inbox.webkit.test.ts",
  "login.test.ts",
  "mcp.webkit.test.ts",
  "menu.webkit.test.ts",
  "milestones.webkit.test.ts",
  "project-notes.webkit.test.ts",
  "project-screen.webkit.test.ts",
  "projects.webkit.test.ts",
  "repeat-lists.webkit.test.ts",
  "repeat.webkit.test.ts",
  "run.ts",
  "settings.webkit.test.ts",
  "shell.webkit.test.ts",
  "sphere-dash.webkit.test.ts",
  "sphere-icons.webkit.test.ts",
  "spheres.webkit.test.ts",
  "task-sheet.webkit.test.ts",
  "theme-d.webkit.test.ts",
  "timer.webkit.test.ts",
  "today-days.webkit.test.ts",
  "today-groups.webkit.test.ts",
  "today-tasks.webkit.test.ts",
  "variants.webkit.test.ts",
]);

const CYRILLIC_RE = /[\u0410-\u042f\u0430-\u044f\u0401\u0451]/g;

const LITERAL_LOCATOR_RULES: { label: string; pattern: RegExp }[] = [
  {
    label: "literal argument to getByText/getByPlaceholder/getByLabel",
    pattern: /\bgetBy(?:Text|Placeholder|Label)\s*\(\s*["'`]/g,
  },
  {
    label: "literal name in getByRole",
    pattern: /\bgetByRole\s*\(\s*[^,;{}]+\s*,\s*\{[^}]*\bname\s*:\s*["'`]/g,
  },
  {
    label: "literal hasText filter",
    pattern: /\bhasText\s*:\s*["'`]/g,
  },
  {
    label: "text= selector literal",
    pattern: /["'`]text=/g,
  },
  {
    label: "literal argument to toContainText",
    pattern: /\.toContainText\s*\(\s*["'`]/g,
  },
];

type Violation = {
  file: string;
  line: number;
  rule: string;
  snippet: string;
};

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      const rel = relative(E2E_DIR, full).replaceAll("\\", "/");
      if (!EXCLUDED.has(rel)) out.push(rel);
    }
  }
  return out.sort();
}

function lineAt(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

function scanSource(file: string, source: string): Violation[] {
  const violations: Violation[] = [];
  const lines = source.split("\n");

  for (let i = 0; i < lines.length; i++) {
    CYRILLIC_RE.lastIndex = 0;
    if (CYRILLIC_RE.test(lines[i]!)) {
      violations.push({
        file,
        line: i + 1,
        rule: "Cyrillic character",
        snippet: lines[i]!.trim(),
      });
    }
  }

  for (const { label, pattern } of LITERAL_LOCATOR_RULES) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const line = lineAt(source, match.index);
      violations.push({
        file,
        line,
        rule: label,
        snippet: (lines[line - 1] ?? "").trim(),
      });
    }
  }

  return violations;
}

function formatViolations(violations: Violation[]): string {
  return violations.map((v) => `${v.file}:${v.line} [${v.rule}] ${v.snippet}`).join("\n");
}

describe("e2e language ratchet (#438)", () => {
  const files = walkTsFiles(E2E_DIR);

  test("non-allowlisted e2e files have no Cyrillic or literal text locators", () => {
    const failures: Violation[] = [];
    for (const file of files) {
      if (ALLOWLIST.has(file)) continue;
      const source = readFileSync(join(E2E_DIR, file), "utf8");
      failures.push(...scanSource(file, source));
    }
    expect(formatViolations(failures)).toBe("");
  });

  test("every allowlisted file still exists and still needs migration", () => {
    const fileSet = new Set(files);
    const missing = [...ALLOWLIST].filter((file) => !fileSet.has(file));
    expect(missing.map((file) => `Remove missing file from ALLOWLIST: ${file}`)).toEqual([]);

    const nowClean: string[] = [];
    for (const file of ALLOWLIST) {
      const source = readFileSync(join(E2E_DIR, file), "utf8");
      if (scanSource(file, source).length === 0) nowClean.push(file);
    }
    expect(nowClean.map((file) => `Remove migrated file from ALLOWLIST: ${file}`)).toEqual([]);
  });

  test("shared support/session.ts and clean files are enforced outside the allowlist", () => {
    expect(ALLOWLIST.has("support/session.ts")).toBe(false);
    expect(ALLOWLIST.has("security-headers.test.ts")).toBe(false);
    expect(files).toContain("support/session.ts");
    expect(files).toContain("security-headers.test.ts");
  });

  test("scanner flags literal locators and Cyrillic while allowing copy.* and variables", () => {
    const clean = [
      "await page.getByPlaceholder(copy.login.passwordPlaceholder).fill(password);",
      'await page.getByRole("button", { name: copy.login.submit }).click();',
      'await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();',
      "await page.getByText(TITLE, { exact: true }).waitFor();",
      'await page.getByLabel(fieldLabel).fill("ASCII test text");',
      'await page.locator("[data-slot=card]").filter({ hasText: TITLE }).click();',
      "await expect(card).toContainText(copy.common.save);",
    ].join("\n");
    expect(scanSource("clean.ts", clean)).toEqual([]);

    const dirty = [
      'await page.getByText("Save").click();',
      "await page.getByPlaceholder('Password').fill('x');",
      "await page.getByLabel(`Date`).fill('2026-01-01');",
      'await page.getByRole("button", { level: 2, name: "Save" }).click();',
      'await page.locator("div").filter({ hasText: "Item" }).click();',
      'await page.locator("text=Next").click();',
      'await expect(card).toContainText("Done");',
      "// Russian comment: \u041f\u0440\u0438\u0432\u0435\u0442",
    ].join("\n");
    expect(scanSource("dirty.ts", dirty).length).toBe(8);
  });
});
