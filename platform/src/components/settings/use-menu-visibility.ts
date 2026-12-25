// React hook for device-local Menu visibility (#597). Read during render, so nothing flashes.
import { useSyncExternalStore } from "react";
import {
  parseHiddenMenu,
  readHiddenMenuRaw,
  subscribeHiddenMenu,
  toggleHiddenMenuId,
  writeHiddenMenu,
} from "~/lib/menu-visibility";

export function useHiddenMenu() {
  const raw = useSyncExternalStore(subscribeHiddenMenu, readHiddenMenuRaw, () => null);
  const hidden = parseHiddenMenu(raw);

  const toggle = (id: string) => writeHiddenMenu(toggleHiddenMenuId(hidden, id));
  const showAll = () => writeHiddenMenu([]);

  return { hidden: new Set(hidden), hiddenCount: hidden.length, toggle, showAll };
}
