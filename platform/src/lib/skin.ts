// Ursa themes: A (prototype); D ("Текст на стекле", night sky and frosted glass, theme-d.css),
// the default. Themes B and C are disabled (owner decision of 2026-12-13): omitted from Settings,
// and saved B/C falls back to D. Theme B tokens remain in tokens.css as D's foundation.
// Selected theme lives in settings (settings.theme); server reads it and renders
// <html data-skin="…"> upfront so the page never flashes on load.
import { createIsomorphicFn } from "@tanstack/react-start";

export const SKINS = ["A", "D"] as const;
export type Skin = (typeof SKINS)[number];
export const DEFAULT_SKIN: Skin = "D";

export const isSkin = (v: unknown): v is Skin => SKINS.includes(v as Skin);

// Browser chrome and splash screen colors (meta theme-color, manifest) — matching prototype.
// <meta> cannot evaluate CSS custom properties, so hex values live here rather than tokens.css.
export const THEME_COLOR = "#F6F7F8";
/** Theme D tops out with the night sky: match browser chrome to it (same as --frost-sky-tint). */
export const THEME_COLOR_D = "#1D2A6E";

export const themeColorOf = (skin: Skin) => (skin === "D" ? THEME_COLOR_D : THEME_COLOR);

/** Theme for this page: server reads settings; browser reads the attribute already set on <html>. */
export const currentSkin = createIsomorphicFn()
  .server(async (): Promise<Skin> => {
    const { readSkin } = await import("~/server/skin");
    return readSkin();
  })
  .client(async (): Promise<Skin> => {
    const s = document.documentElement.dataset.skin;
    return isSkin(s) ? s : DEFAULT_SKIN;
  });

/** Apply theme immediately without reload (persisted via Settings screen, P5.13). */
export function applySkin(skin: Skin) {
  document.documentElement.dataset.skin = skin;
}
