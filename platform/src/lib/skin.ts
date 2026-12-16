// Ursa theme: Theme D ("Night Glass") is the sole active design (owner decision of 2026-12-15).
// Legacy Themes A, B, and C are retired; any stored settings.theme value resolves to "D".
// All surfaces and inks are parameterized through semantic glass tokens in tokens.css so a
// paired daytime Light Glass theme can be added later by swapping only tokens and the sky image.
import { createIsomorphicFn } from "@tanstack/react-start";

export const SKINS = ["D"] as const;
export type Skin = (typeof SKINS)[number];
export const DEFAULT_SKIN: Skin = "D";

export const isSkin = (v: unknown): v is Skin => SKINS.includes(v as Skin);

/** Resolve any stored or unknown theme value (including retired A/B/C) to an active skin. */
export const resolveSkin = (v: unknown): Skin => (isSkin(v) ? v : DEFAULT_SKIN);

// Browser chrome and splash screen color (meta theme-color, manifest) — matches --frost-sky-tint.
// <meta> cannot evaluate CSS custom properties, so the hex value lives here rather than tokens.css.
export const THEME_COLOR = "#0A0D1A";
export const THEME_COLOR_D = THEME_COLOR;

export const themeColorOf = (_skin: Skin = DEFAULT_SKIN) => THEME_COLOR;

/** Theme for this page: server reads settings; browser reads the attribute already set on <html>. */
export const currentSkin = createIsomorphicFn()
  .server(async (): Promise<Skin> => {
    const { readSkin } = await import("~/server/skin");
    return readSkin();
  })
  .client(async (): Promise<Skin> => resolveSkin(document.documentElement.dataset.skin));

/** Apply theme immediately without reload. */
export function applySkin(skin: Skin) {
  document.documentElement.dataset.skin = resolveSkin(skin);
}
