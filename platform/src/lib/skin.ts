// Темы Урсы: A — из прототипа; D — «Текст на стекле»: ночное небо и стеклянные панели (theme-d.css),
// она по умолчанию. Темы B и C отключены (owner decision of 2026-12-13): в настройках их нет, а у кого
// сохранена одна из них — увидит D. Токены B остаются в tokens.css: на них стоит D.
// Выбранная тема хранится в настройках (settings.theme). Сервер читает её и сразу
// отдаёт страницу с <html data-skin="…">, поэтому при загрузке ничего не мигает.
import { createIsomorphicFn } from "@tanstack/react-start";

export const SKINS = ["A", "D"] as const;
export type Skin = (typeof SKINS)[number];
export const DEFAULT_SKIN: Skin = "D";

export const isSkin = (v: unknown): v is Skin => SKINS.includes(v as Skin);

// Цвет панели браузера и экрана запуска (meta theme-color, манифест) — как в прототипе.
// Значение в <meta> не может быть переменной CSS, поэтому оно здесь, а не в tokens.css.
export const THEME_COLOR = "#F6F7F8";
/** В теме D сверху ночное небо: панель браузера — в его цвет (как --frost-sky-tint). */
export const THEME_COLOR_D = "#1D2A6E";

export const themeColorOf = (skin: Skin) => (skin === "D" ? THEME_COLOR_D : THEME_COLOR);

/** Тема для этой страницы: на сервере — из настроек, в браузере — та, что уже на <html>. */
export const currentSkin = createIsomorphicFn()
  .server(async (): Promise<Skin> => {
    const { readSkin } = await import("~/server/skin");
    return readSkin();
  })
  .client(async (): Promise<Skin> => {
    const s = document.documentElement.dataset.skin;
    return isSkin(s) ? s : DEFAULT_SKIN;
  });

/** Включить тему сразу, без перезагрузки (сохранение в настройки — экран «Настройки», П5.13). */
export function applySkin(skin: Skin) {
  document.documentElement.dataset.skin = skin;
}
