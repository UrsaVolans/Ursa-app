// cn — склеить классы Tailwind; при споре двух классов одной группы побеждает последний.
// tailwind-merge надо научить нашим названиям, иначе он примет text-body (размер)
// и text-ink (цвет) за одно и то же и выбросит один из них.
import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["display", "title", "h2", "h3", "input", "body", "ui", "small", "tiny", "login-title"],
      spacing: [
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
      ],
      radius: ["xs", "sm", "md", "card", "sheet", "pill"],
      shadow: ["card"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
