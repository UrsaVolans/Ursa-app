import { describe, expect, test } from "bun:test";
import { linkAutoTitle, linkParse, linkSegments, linksInText } from "./links";

const title = (raw: string) => {
  const u = linkParse(raw);
  return u && linkAutoTitle(u);
};

describe("linkParse", () => {
  test("defaults missing scheme to https", () => {
    expect(linkParse("github.com/x")?.href).toBe("https://github.com/x");
    expect(linkParse(" www.Example.org ")?.href).toBe("https://www.example.org/");
  });
  test("accepts http(s) and obsidian only", () => {
    expect(linkParse("mailto:a@b.c")).toBeNull();
    expect(linkParse("javascript:alert(1)")).toBeNull();
    expect(linkParse("file:///etc/passwd")).toBeNull();
    expect(linkParse("http://")).toBeNull();
    expect(linkParse("")).toBeNull();
  });
});

describe("linkAutoTitle", () => {
  test("web link displays domain name", () => {
    expect(title("https://github.com/UrsaVolans")).toBe("GitHub");
    expect(title("https://www.my-cool_site.co.uk/x")).toBe("My Cool Site");
    expect(title("ya.ru")).toBe("Ya");
  });
  test("Obsidian link displays note title", () => {
    expect(title("obsidian://open?vault=V&file=Atlas%2FDots%2F%D0%98%D0%B4%D0%B5%D1%8F.md")).toBe(
      "Идея",
    );
    expect(title("obsidian://advanced-uri?vault=V&filepath=A/B.md")).toBe("B");
    expect(title("obsidian://MyNote")).toBe("MyNote");
    expect(title("obsidian://new")).toBe("Obsidian");
  });
});

describe("linkSegments — note text containing links", () => {
  test("trailing punctuation after links stays plain text", () => {
    expect(linkSegments("Посмотреть https://github.com/a/b, потом.")).toEqual([
      { type: "text", text: "Посмотреть " },
      { type: "link", href: "https://github.com/a/b", title: "GitHub", obsidian: false },
      { type: "text", text: ", потом." },
    ]);
  });
  test("balanced parentheses inside URLs stay part of the link", () => {
    const parts = linkSegments("(см. https://example.com/a_(b)) и ещё");
    expect(parts[1]).toEqual({
      type: "link",
      href: "https://example.com/a_(b))",
      title: "Example",
      obsidian: false,
    });
    expect(linkSegments("(см. https://example.com/a)")[1]).toMatchObject({
      href: "https://example.com/a",
    });
  });
  test("obsidian links are flagged", () => {
    expect(linkSegments("obsidian://open?vault=X&file=Папка/Заметка")).toEqual([
      {
        type: "link",
        href: "obsidian://open?vault=X&file=%D0%9F%D0%B0%D0%BF%D0%BA%D0%B0/%D0%97%D0%B0%D0%BC%D0%B5%D1%82%D0%BA%D0%B0",
        title: "Заметка",
        obsidian: true,
      },
    ]);
  });
  test("no links and empty input", () => {
    expect(linkSegments("без ссылок")).toEqual([{ type: "text", text: "без ссылок" }]);
    expect(linkSegments("")).toEqual([]);
    expect(linkSegments(null)).toEqual([]);
  });
});

test("linksInText extracts mixed links in order", () => {
  expect(
    linksInText("https://gitlab.com/a и https://GitLab.com/a, и https://ya.ru").map((u) => u.href),
  ).toEqual(["https://gitlab.com/a", "https://ya.ru/"]);
});
