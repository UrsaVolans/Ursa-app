// Links in notes, tasks, and vision (#59, #82): web links show domain name; Obsidian links show note title.
// No network calls. Ported from prototype: linkParse, linkAutoTitle, linkifyNote, linksInText.

const SITE_NAMES: Record<string, string> = { "github.com": "GitHub", "gitlab.com": "GitLab" };
const LINK_IN_TEXT = /https?:\/\/[^\s<>"']+|obsidian:\/\/[^\s<>"']+/gi;
const PROTOCOLS = new Set(["http:", "https:", "obsidian:"]);

/** Разобрать ссылку; без схемы — считается https. Только http(s) и obsidian. */
export function linkParse(raw: string | null | undefined): URL | null {
  let value = String(raw ?? "").trim();
  if (!value) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!PROTOCOLS.has(url.protocol)) return null;
  if (url.protocol !== "obsidian:" && !url.hostname) return null;
  return url;
}

/** Короткое имя: github.com → GitHub, my-site.org → My Site, obsidian://…file=Папка/Заметка.md → Заметка. */
export function linkAutoTitle(url: URL): string {
  if (url.protocol === "obsidian:") {
    let note = ["file", "filepath", "path"].map((k) => url.searchParams.get(k)).find(Boolean) ?? "";
    if (!note && !["open", "new", "advanced-uri"].includes(url.hostname)) note = url.hostname;
    if (!note) note = url.pathname;
    try {
      note = decodeURIComponent(note);
    } catch {
      // оставляем как есть
    }
    note = note.split(/[\\/]/).filter(Boolean).pop() ?? "";
    return note.replace(/\.md$/i, "").trim() || "Obsidian";
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (SITE_NAMES[host]) return SITE_NAMES[host];
  const words = (host.split(".")[0] || host).replace(/[-_]+/g, " ").trim();
  return (
    words
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") || host
  );
}

/** Убрать с конца найденной ссылки знаки препинания и лишние скобки. */
function trimMatch(raw: string): string {
  let s = raw;
  while (/[.,;:!?]$/.test(s)) s = s.slice(0, -1);
  if (!s.includes("(")) s = s.replace(/\)+$/, "");
  return s;
}

export type NotePart =
  | { type: "text"; text: string }
  | { type: "link"; href: string; title: string; obsidian: boolean };

/** Текст заметки → куски «текст / ссылка» для показа (в прототипе — linkifyNote). */
export function linkSegments(text: string | null | undefined): NotePart[] {
  const src = String(text ?? "");
  const re = new RegExp(LINK_IN_TEXT.source, "gi");
  const out: NotePart[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const raw = trimMatch(m[0]);
    const url = raw ? linkParse(raw) : null;
    if (!url) continue;
    if (m.index > last) out.push({ type: "text", text: src.slice(last, m.index) });
    out.push({
      type: "link",
      href: url.href,
      title: linkAutoTitle(url),
      obsidian: url.protocol === "obsidian:",
    });
    last = m.index + raw.length;
    re.lastIndex = last;
  }
  if (last < src.length) out.push({ type: "text", text: src.slice(last) });
  return out;
}

/** Все разные ссылки в тексте, по порядку. */
export function linksInText(text: string | null | undefined): URL[] {
  const seen = new Set<string>();
  const out: URL[] = [];
  for (const part of linkSegments(text)) {
    if (part.type !== "link" || seen.has(part.href)) continue;
    seen.add(part.href);
    out.push(new URL(part.href));
  }
  return out;
}

const obsidian = (url: URL) => url.protocol === "obsidian:";

/** Second line of a link row: "example.com ↗", for a note "Obsidian ↗". */
export function linkSite(raw: string): string {
  const url = linkParse(raw);
  if (!url) return raw;
  return obsidian(url) ? "Obsidian" : url.hostname.toLowerCase().replace(/^www\./, "");
}

/** Name of a link that was given none: the host, for an Obsidian link the name of the note. */
export function linkDefaultTitle(url: URL): string {
  return obsidian(url) ? linkAutoTitle(url) : url.hostname.toLowerCase().replace(/^www\./, "");
}
