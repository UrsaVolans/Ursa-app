// Edge of the glass of Frosted Light (#701): a thick sheet of glass bends what lies behind its rounded rim.
// Safari has no backdrop-filter with a displacement map, but the lake is our own picture, so it can be
// drawn again, bent. Pure functions; components/shell/glass-edge.tsx draws them. Lengths are in px.

/** Width of the bent strip along the rim, and how far inside the picture its outer line looks */
const WIDE = 10;
const REACH = 34;

/** Every seen point of the strip, in rows from the top: where it looks and how it is lit. */
export type EdgeMap = {
  /** Points of the canvas in each direction */
  w: number;
  h: number;
  /** Index of the point on the canvas */
  at: Uint32Array;
  /** Place in the picture it shows, from the top left corner of the panel */
  x: Float32Array;
  y: Float32Array;
  /** 0–1: how much of the bent picture is seen, its brightness, the light on the rim */
  seen: Float32Array;
  tone: Float32Array;
  light: Float32Array;
};

/** Distance from the rim and the direction to the inside; the top corners are round, the sides go on down. */
export function rimAt(x: number, y: number, width: number, radius: number) {
  const cx = Math.max(radius, Math.min(width - radius, x));
  if (y >= radius || cx === x) return { depth: y, nx: 0, ny: 1 };
  const vx = x - cx;
  const vy = y - radius;
  const l = Math.hypot(vx, vy) || 1;
  return { depth: radius - l, nx: -vx / l, ny: -vy / l };
}

/** How far a point at this depth looks inside: most at the rim, nothing where the strip ends */
export const bendAt = (depth: number) => REACH * (1 - Math.min(1, depth / WIDE)) ** 2;

/** @param sun where the source of light stands, 0–1 of the width */
export function edgeMap(
  width: number,
  height: number,
  radius: number,
  dpr: number,
  sun: number,
): EdgeMap {
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  const rows: { at: number; x: number; y: number; seen: number; tone: number; light: number }[] =
    [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / dpr;
      const y = (j + 0.5) / dpr;
      const { depth, nx, ny } = rimAt(x, y, width, radius);
      if (depth < 0 || depth > WIDE || ny <= 0) continue;
      const t = depth / WIDE;
      const bend = bendAt(depth);
      const facing = Math.exp(-((x / width - sun) ** 2) / 0.09);
      rows.push({
        at: j * w + i,
        x: x + nx * bend,
        y: y + ny * bend,
        // Fades to the inside of the panel and down the corners, as the pearl edge does
        seen: Math.min(1, depth * 1.6 + 0.2) * 0.8 * (1 - t) ** 0.8 * ny ** 1.4,
        // A thin dark line where the thick rim turns into the flat glass
        tone: 1.04 - 0.16 * Math.exp(-(((depth - WIDE * 0.8) / 3.2) ** 2)),
        light: Math.exp(-depth * 1.3) * (0.12 + 0.6 * facing),
      });
    }
  }
  const pick = (key: "x" | "y" | "seen" | "tone" | "light") =>
    Float32Array.from(rows, (p) => p[key]);
  return {
    w,
    h,
    at: Uint32Array.from(rows, (p) => p.at),
    x: pick("x"),
    y: pick("y"),
    seen: pick("seen"),
    tone: pick("tone"),
    light: pick("light"),
  };
}

/** Small copy of the picture: `size` px of the screen are one point, so it is as soft as the glass blurs */
export type Lake = { data: Uint8ClampedArray; w: number; h: number; size: number };

/** Draws the strip into `out` (RGBA of the canvas) for a panel whose corner stands at left, top. */
export function drawEdge(
  map: EdgeMap,
  lake: Lake,
  left: number,
  top: number,
  out: Uint8ClampedArray,
) {
  const { data, w, h, size } = lake;
  for (let i = 0; i < map.at.length; i++) {
    // Between the four nearest points
    const u = Math.max(0, Math.min(w - 1.001, (left + map.x[i]!) / size - 0.5));
    const v = Math.max(0, Math.min(h - 1.001, (top + map.y[i]!) / size - 0.5));
    const x = Math.floor(u);
    const y = Math.floor(v);
    const a = (y * w + x) * 4;
    const b = a + w * 4;
    const fx = u - x;
    const fy = v - y;
    const q = map.at[i]! * 4;
    for (let c = 0; c < 3; c++) {
      const over = data[a + c]! * (1 - fx) + data[a + 4 + c]! * fx;
      const under = data[b + c]! * (1 - fx) + data[b + 4 + c]! * fx;
      out[q + c] = (over * (1 - fy) + under * fy) * map.tone[i]! + 255 * map.light[i]! * WARM[c]!;
    }
    out[q + 3] = 255 * map.seen[i]!;
  }
}
/** The light on the rim is slightly warm */
const WARM = [1, 0.98, 0.94];
