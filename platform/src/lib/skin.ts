// Ursa Wave 1 themes (#532): Frosted Light ("frosted", default) and Celestial Atlas ("atlas").
// Legacy stored theme values (A–D) resolve to "frosted" so existing accounts upgrade seamlessly.
// All surfaces, typography, lighting, and inks are parameterized through tokens in tokens.css.
import { createIsomorphicFn } from "@tanstack/react-start";

export const SKINS = ["frosted", "atlas"] as const;
export type Skin = (typeof SKINS)[number];
export const DEFAULT_SKIN: Skin = "frosted";

export const SKIN_LABELS: Record<Skin, string> = {
  frosted: "Frosted Light",
  atlas: "Celestial Atlas",
};

export const isSkin = (v: unknown): v is Skin => SKINS.includes(v as Skin);

/** Resolve any stored or unknown theme value (including legacy A–D) to an active Wave 1 skin. */
export const resolveSkin = (v: unknown): Skin => (isSkin(v) ? v : DEFAULT_SKIN);

// Browser chrome and splash screen colors (meta theme-color, manifest) — match --frost-sky-tint.
// <meta> cannot evaluate CSS custom properties, so the hex values live here rather than tokens.css.
export const THEME_COLORS: Record<Skin, string> = {
  frosted: "#324B6D",
  atlas: "#101B2B",
};
export const THEME_COLOR = THEME_COLORS[DEFAULT_SKIN];

export const themeColorOf = (skin: Skin = DEFAULT_SKIN) => THEME_COLORS[resolveSkin(skin)];

/** Theme for this page: server reads settings; browser reads the attribute already set on <html>. */
export const currentSkin = createIsomorphicFn()
  .server(async (): Promise<Skin> => {
    const { readSkin } = await import("~/server/skin");
    return readSkin();
  })
  .client(async (): Promise<Skin> => resolveSkin(document.documentElement.dataset.skin));

/** Apply theme immediately without reload, keeping browser status-bar chrome in sync. */
export function applySkin(skin: Skin) {
  const resolved = resolveSkin(skin);
  document.documentElement.dataset.skin = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", themeColorOf(resolved));
}

export const CLOUD_SHADOW_KEY = "ursa.cloudShadow";
export const MOVING_LIGHT_EVENT = "ursa:moving-light";

/** Device preference for all slow ambient movement of the theme (defaults to enabled). */
export function readMovingLight(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(CLOUD_SHADOW_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Apply and persist the slow ambient movement preference on this device. */
export function applyMovingLight(enabled: boolean) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.cloud = enabled ? "on" : "off";
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CLOUD_SHADOW_KEY, enabled ? "on" : "off");
    }
  } catch {
    /* Private browsing may block localStorage */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(MOVING_LIGHT_EVENT));
  }
}

/** Alias kept for callers that predate the unified Moving light switch. */
export const readCloudShadow = readMovingLight;
export const applyCloudShadow = applyMovingLight;
