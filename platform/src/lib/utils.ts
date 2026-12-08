// cn — склеить классы Tailwind; при споре двух классов одной группы побеждает последний.
// tailwind-merge надо научить нашим названиям, иначе он примет text-body (размер)
// и text-ink (цвет) за одно и то же и выбросит один из них.
// Списки сверяет с app.css автотест (utils.test.ts): новый токен — дописать и сюда.
import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

export const THEME_NAMES = {
  text: ["display", "title", "h2", "h3", "input", "body", "ui", "small", "tiny", "login-title"],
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
    "btn-m",
    "btn-l",
    "btn-xl",
    "nav-btn",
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
    "menu-w-s",
    "ms-more",
    "mspop-w",
    "mscard-w",
    "mspop-offset-x",
    "mspop-offset-y",
    "add-dot",
    "chk",
  ],
  radius: ["xs", "sm", "md", "card", "sheet", "pill", "grab"],
  shadow: ["card", "lift", "pop", "drag", "swatch"],
};

const twMerge = extendTailwindMerge({ extend: { theme: THEME_NAMES } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
