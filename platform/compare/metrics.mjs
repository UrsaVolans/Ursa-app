// DOM metrics for comparison: position, size, color, font, border radius, and shadow on matching elements.
// Captured in run.mjs at the same moment as the screenshot (one file per scenario and theme),
// and compared in diff.mjs across all scenarios, not only where pixels diverged.
export const TOL = 1; // tolerance, px

// Elements are located by role and accessible name (buttons, links, headings, inputs) and by text (text leaves).
// Covers the visible viewport, matching the screenshot. Icons (svg) are skipped: they are covered by screenshots.
export function collectMetrics(p) {
  return p.evaluate(() => {
    const out = [];
    const seen = new Set();
    const add = (key, el) => {
      if (seen.has(key)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      seen.add(key);
      out.push({
        key,
        x: Math.round(r.x * 10) / 10,
        y: Math.round(r.y * 10) / 10,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        color: cs.color,
        bg: cs.backgroundColor,
        radius: cs.borderTopLeftRadius,
        shadow: cs.boxShadow === "none" ? "" : cs.boxShadow.replace(/\s+/g, " "),
        font: `${cs.fontWeight} ${parseFloat(cs.fontSize)}px`,
        opacity: cs.opacity,
        text: (el.innerText || "").trim().slice(0, 80),
      });
    };
    const named = "button, a, [role], h1, h2, h3, input, textarea, select";
    for (const el of document.querySelectorAll(named)) {
      const role = el.getAttribute("role") || el.tagName.toLowerCase();
      const name =
        el.getAttribute("aria-label") || (el.innerText || "").trim().split("\n")[0].slice(0, 80);
      if (name) add(role + "|" + name, el);
    }
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length || el.closest("svg")) continue;
      const text = (el.innerText || "").trim();
      if (text && text.length <= 80) add("text|" + text, el);
    }
    return out;
  });
}

const GEOM = ["x", "y", "w", "h"];
const STYLE = ["color", "bg", "radius", "shadow", "font", "opacity"];

// Visually identical values are formatted differently — normalize them:
// circle is `50%` in prototype and `999px` in Tailwind; Tailwind shadows wrap transparent ring layers.
const radiusOf = (m) =>
  m.radius === "50%" || parseFloat(m.radius) >= Math.min(m.w, m.h) / 2 ? "круг" : m.radius;
const shadowOf = (m) =>
  m.shadow
    .split(/,\s(?=rgba?\()/)
    .filter((layer) => !layer.startsWith("rgba(0, 0, 0, 0)"))
    .join(", ");
// Button and link are visually equivalent (sections are buttons in prototype, links in the new version).
const keyOf = (m) => m.key.replace(/^(a|button|link)\|/, "действие|");
const VALUE = { radius: radiusOf, shadow: shadowOf };
const valueOf = (m, f) => (VALUE[f] ? VALUE[f](m) : m[f]);

// List of differences between prototype and new-version metrics. Roles and group names missing
// on one side are omitted: that is markup structure, not visual appearance. Missing or extra visible text is
// a difference.
export function compareMetrics(proto, next) {
  const diffs = [];
  const nextMap = new Map(next.map((m) => [keyOf(m), m]));
  for (const a of proto) {
    const b = nextMap.get(keyOf(a));
    if (!b) {
      if (a.key.startsWith("text|")) diffs.push({ key: a.key, kind: "нет в новой версии" });
      continue;
    }
    nextMap.delete(keyOf(a));
    const geom = {};
    for (const f of GEOM) if (Math.abs(a[f] - b[f]) > TOL) geom[f] = [a[f], b[f]];
    const style = {};
    for (const f of STYLE) {
      const [va, vb] = [valueOf(a, f), valueOf(b, f)];
      if (va !== vb) style[f] = [va, vb];
    }
    if (Object.keys(geom).length || Object.keys(style).length)
      diffs.push({ key: a.key, kind: "отличается", geom, style });
  }
  for (const m of nextMap.values())
    if (m.key.startsWith("text|")) diffs.push({ key: m.key, kind: "лишнее в новой версии" });
  return diffs;
}
