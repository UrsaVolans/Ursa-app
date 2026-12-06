import { describe, expect, test } from "bun:test";
import { linkAutoTitle, linkParse, linkSegments, linksInText } from "./links";

const title = (raw: string) => {
  const u = linkParse(raw);
  return u && linkAutoTitle(u);
};

describe("linkParse", () => {
  test("без схемы — https", () => {
    expect(linkParse("github.com/x")?.href).toBe("https://github.com/x");
    expect(linkParse(" www.Example.org ")?.href).toBe("https://www.example.org/");
  });
  test("только http(s) и obsidian", () => {
    expect(linkParse("mailto:a@b.c")).toBeNull();
    expect(linkParse("javascript:alert(1)")).toBeNull();
    expect(linkParse("file:///etc/passwd")).toBeNull();
    expect(linkParse("http://")).toBeNull();
    expect(linkParse("")).toBeNull();
  });
});

describe("linkAutoTitle", () => {
  test("сайт — из домена", () => {
    expect(title("https://github.com/UrsaVolans")).toBe("GitHub");
    expect(title("https://www.my-cool_site.co.uk/x")).toBe("My Cool Site");
    expect(title("ya.ru")).toBe("Ya");
  });
  test("Obsidian — имя заметки", () => {
    expect(title("obsidian://open?vault=V&file=Atlas%2FDots%2F%D0%98%D0%B4%D0%B5%D1%8F.md")).toBe(
      "Идея",
    );
    expect(title("obsidian://advanced-uri?vault=V&filepath=A/B.md")).toBe("B");
    expect(title("obsidian://MyNote")).toBe("MyNote");
    expect(title("obsidian://new")).toBe("Obsidian");
  });
});

describe("linkSegments — текст заметки с ссылками", () => {
  test("знаки препинания после ссылки остаются текстом", () => {
    expect(linkSegments("Посмотреть https://github.com/a/b, потом.")).toEqual([
      { type: "text", text: "Посмотреть " },
      { type: "link", href: "https://github.com/a/b", title: "GitHub", obsidian: false },
      { type: "text", text: ", потом." },
    ]);
  });
  test("скобки: свои внутри ссылки сохраняются", () => {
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
  test("obsidian помечается", () => {
    expect(linkSegments("obsidian://open?vault=X&file=Папка/Заметка")).toEqual([
      {
        type: "link",
        href: "obsidian://open?vault=X&file=%D0%9F%D0%B0%D0%BF%D0%BA%D0%B0/%D0%97%D0%B0%D0%BC%D0%B5%D1%82%D0%BA%D0%B0",
        title: "Заметка",
        obsidian: true,
      },
    ]);
  });
  test("без ссылок и пусто", () => {
    expect(linkSegments("без ссылок")).toEqual([{ type: "text", text: "без ссылок" }]);
    expect(linkSegments("")).toEqual([]);
    expect(linkSegments(null)).toEqual([]);
  });
});

test("linksInText — разные ссылки по порядку", () => {
  expect(
    linksInText("https://gitlab.com/a и https://GitLab.com/a, и https://ya.ru").map((u) => u.href),
  ).toEqual(["https://gitlab.com/a", "https://ya.ru/"]);
});
