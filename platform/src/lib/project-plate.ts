// Plate of a project without a photo: which of the four drawings of the theme it takes.
// The choice looks random but comes from the id, so it never changes and is the same on every device.
// Drawings: public/art/plate-<theme>-1…4.svg, attached in styles/tokens.css (--plate-1…4).

export const PLATES = 4;

/** 1–4 from the characters of the id (FNV-1a). */
export function plateOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  return (((h ^ (h >>> 15)) >>> 0) % PLATES) + 1;
}
