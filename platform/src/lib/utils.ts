// cn — merge Tailwind classes cleanly; when two classes conflict in the same group, the last wins.
// tailwind-merge must know our custom theme scales, otherwise it treats text-body (size)
// and text-ink (color) as conflicting and drops one of them.
// utils.test.ts verifies these lists against app.css; add any new custom token here too.
import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

export const THEME_NAMES = {
  text: [
    "display",
    "hero",
    "title",
    "h2",
    "h3",
    "input",
    "body",
    "ui",
    "small",
    "tiny",
    "login-title",
    "sheet",
    "form",
    "act",
    "btn",
    "toast",
  ],
  spacing: [
    "0",
    "sp-1",
    "sp-2",
    "sp-3",
    "sp-4",
    "sp-5",
    "sp-6",
    "sp-7",
    "sp-8",
    "sp-9",
    "sp-10",
    "btn-s",
    "btn-m",
    "btn-l",
    "btn-xl",
    "app-width",
    "toast-lift",
    "login-width",
    "login-pad",
    "login-icon",
    "login-field-pad",
    "sheet",
    "sheet-inbox",
    "sheet-inbox-min",
    "grab-w",
    "grab-h",
    "menu-w",
    "grab-zone",
    "form-head-h",
    "save-px",
    "menu-row-h",
    "menu-row-px",
    "menu-ic",
    "notice-h",
    "field-px",
    "seg-h",
    "seg-pad",
    "chip-h",
    "chip-dot",
    "step-btn",
    "step-min",
    "toast-px",
    "toast-py",
    "ms-more",
    "mscard-w",
    "mspop-offset-x",
    "mspop-offset-y",
    "add-dot",
    "chk",
  ],
  radius: ["xs", "sm", "md", "card", "sheet", "ctl", "thumb", "menu", "pill", "grab"],
  shadow: ["card", "lift", "pop", "drag", "swatch"],
};

const twMerge = extendTailwindMerge({ extend: { theme: THEME_NAMES } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
