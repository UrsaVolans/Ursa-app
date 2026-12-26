// Thickness of the glass on Today, Projects and Spheres (#701, Frosted Light): along its top edge the panel
// bends the lake behind it. The still picture of the lake is read once, small and soft; the strip is
// drawn when the panel appears, changes its size or moves, and costs nothing while it stands still.
// The maths is in lib/glass-edge.ts, the place in styles/main-screens.css.
import { useEffect, useRef } from "react";
import { type EdgeMap, type Lake, drawEdge, edgeMap } from "~/lib/glass-edge";

/** Points of the canvas per px; more is not seen in a picture as soft as this */
const MAX_DPR = 2;

const px = (value: string) => parseFloat(value) || 0;

/** The lake as it lies on the screen, one point for `soft` px */
async function readLake(soft: number): Promise<Lake | null> {
  const el = document.querySelector<HTMLElement>('[data-slot="landscape"]');
  const style = el && getComputedStyle(el);
  const src = style?.backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
  if (!el || !style || !src || !el.offsetWidth) return null;
  const picture = new Image();
  picture.src = src;
  await picture.decode();
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.ceil(el.offsetWidth / soft) + 1);
  const h = (canvas.height = Math.ceil(el.offsetHeight / soft) + 1);
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) return null;
  c.imageSmoothingQuality = "high";
  c.fillStyle = style.backgroundColor;
  c.fillRect(0, 0, w, h);
  const wide = el.offsetWidth / soft;
  const tall = (wide * picture.naturalHeight) / picture.naturalWidth;
  c.drawImage(picture, 0, px(style.backgroundPositionY) / soft, wide, tall);
  // Sample the same fixed reflection that lies behind the list. Only resize
  // rebuilds the composite; a drag merely changes the lookup coordinates.
  const reflection = el.querySelector<HTMLElement>('[data-slot="lake-reflection"]');
  if (reflection) {
    const material = getComputedStyle(reflection);
    const url = material.backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
    if (url) {
      const mirror = new Image();
      mirror.src = url;
      try {
        await mirror.decode();
        c.globalAlpha = Number(material.opacity);
        c.drawImage(mirror, 0, reflection.offsetTop / soft, wide, reflection.offsetHeight / soft);
      } catch {
        // If only the reflection fails, the lake still supplies the rim.
      }
    }
  }
  return { data: c.getImageData(0, 0, w, h).data, w, h, size: soft };
}

/** Today samples a softer lake than the thin edges of Projects and Spheres. */
export function GlassEdge({ today = false }: { today?: boolean }) {
  const soft = today ? 14 : 1;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const glass = el?.parentElement;
    const c = el?.getContext("2d");
    if (!el || !glass || !c) return;
    let generation = 0;
    let lake: Lake | null = null;
    let map: EdgeMap | null = null;
    let image: ImageData | null = null;
    const draw = () => {
      if (!lake || !map || !image) return;
      const box = el.getBoundingClientRect();
      const sky = document.querySelector('[data-slot="landscape"]')?.getBoundingClientRect();
      drawEdge(map, lake, box.left - (sky?.left ?? 0), box.top - (sky?.top ?? 0), image.data);
      c.putImageData(image, 0, 0);
    };
    const measure = async () => {
      // Not displayed in Celestial Atlas and with reduced transparency
      const current = ++generation;
      if (!el.clientWidth) return;
      const root = getComputedStyle(document.documentElement);
      const sun = 0.5 + 0.45 * px(root.getPropertyValue("--az"));
      const radius = px(getComputedStyle(glass).borderTopLeftRadius);
      map = edgeMap(
        el.clientWidth,
        el.clientHeight,
        radius,
        Math.min(MAX_DPR, devicePixelRatio),
        sun,
        today ? "today" : "list",
      );
      el.width = map.w;
      el.height = map.h;
      image = c.createImageData(map.w, map.h);
      // The picture may fail to load: the glass stays without its bent edge
      const next = await readLake(soft).catch(() => null);
      if (current !== generation) return;
      lake = next;
      draw();
    };
    const size = new ResizeObserver(() => void measure());
    size.observe(el);
    // Pulldown writes the way of the panel into the style of [data-pull]
    const move = new MutationObserver(draw);
    move.observe(glass, { attributes: true, attributeFilter: ["style"] });
    return () => {
      generation++;
      size.disconnect();
      move.disconnect();
    };
  }, [soft, today]);
  return <canvas ref={ref} data-slot="glass-edge" />;
}
