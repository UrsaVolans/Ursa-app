// Пробный фрост «Ночное небо · Frosted» на «Сегодня» (стили — src/styles/frost.css).
// Флаг только на этом устройстве (localStorage), как другие «Пример: …» в настройках:
// включить — переключатель в настройках или адрес с ?frost=1, выключить — ?frost=0.
// Флаг — атрибут data-frost на <html>; без него вид прежний.

export const FROST_KEY = "lifeapp.frost";

/** ?frost=1 / ?frost=on → true, ?frost=0 / ?frost=off → false, иначе null (не трогать). */
export function frostFromSearch(search: string): boolean | null {
  const v = new URLSearchParams(search).get("frost");
  if (v === null) return null;
  if (v === "1" || v === "on" || v === "") return true;
  if (v === "0" || v === "off") return false;
  return null;
}

export function readFrost(): boolean {
  try {
    return localStorage.getItem(FROST_KEY) === "on";
  } catch {
    return false;
  }
}

export function applyFrost(on: boolean) {
  if (on) document.documentElement.dataset.frost = "";
  else delete document.documentElement.dataset.frost;
}

/** Включить или выключить и запомнить на этом устройстве. */
export function setFrost(on: boolean) {
  try {
    localStorage.setItem(FROST_KEY, on ? "on" : "off");
  } catch {
    /* приватный режим: флаг только до перезагрузки */
  }
  applyFrost(on);
}

/** При запуске: адрес с ?frost важнее сохранённого. */
export function initFrost() {
  const fromUrl = frostFromSearch(location.search);
  if (fromUrl !== null) setFrost(fromUrl);
  else applyFrost(readFrost());
}
