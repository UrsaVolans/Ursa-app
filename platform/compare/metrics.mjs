// Метрики DOM для сверки: положение, размер, цвет, шрифт, скругление, тень у одинаковых элементов.
// Снимаются в run.mjs в тот же момент, что и скриншот (по одному файлу на сценарий и тему),
// сравниваются в diff.mjs для всех сценариев, а не только для тех, где пиксели разошлись.
export const TOL = 1; // допуск, px

// Элементы ищутся по роли и подписи (кнопки, ссылки, заголовки, поля) и по тексту (листья с текстом).
// Видимая часть окна — как на скриншоте. Значки (svg) не берём: их видно на снимках.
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

// Одно и то же глазами записывается по-разному — приводим к общему виду:
// круг — `50%` в прототипе и `999px` в Tailwind; тень в Tailwind обёрнута в прозрачные слои кольца.
const radiusOf = (m) =>
  m.radius === "50%" || parseFloat(m.radius) >= Math.min(m.w, m.h) / 2 ? "круг" : m.radius;
const shadowOf = (m) =>
  m.shadow
    .split(/,\s(?=rgba?\()/)
    .filter((layer) => !layer.startsWith("rgba(0, 0, 0, 0)"))
    .join(", ");
// Кнопка и ссылка — одно и то же для глаза (разделы в прототипе кнопки, в новой версии ссылки).
const keyOf = (m) => m.key.replace(/^(a|button|link)\|/, "действие|");
const VALUE = { radius: radiusOf, shadow: shadowOf };
const valueOf = (m, f) => (VALUE[f] ? VALUE[f](m) : m[f]);

// Список расхождений между метриками прототипа и новой версии. Про роли и названия групп, которых нет
// с одной из сторон, не пишем: это устройство разметки, а не вид. Пропавший или лишний видимый текст —
// расхождение.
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
