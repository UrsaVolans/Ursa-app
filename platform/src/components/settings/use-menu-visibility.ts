// React hook for device-local Menu visibility (study 139, #597).
import { startTransition, useEffect, useState } from "react";
import {
  MENU_HIDDEN_KEY,
  MENU_VIS_EVENT,
  readHiddenMenu,
  toggleHiddenMenuId,
  writeHiddenMenu,
} from "~/lib/menu-visibility";

export function useHiddenMenu() {
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => startTransition(() => setHidden(readHiddenMenu()));
    sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === MENU_HIDDEN_KEY || e.key === null) sync();
    };
    window.addEventListener(MENU_VIS_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(MENU_VIS_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggle = (id: string) => {
    const next = toggleHiddenMenuId(hidden, id);
    setHidden(next);
    writeHiddenMenu(next);
  };

  const showAll = () => {
    setHidden([]);
    writeHiddenMenu([]);
  };

  return { hidden: new Set(hidden), hiddenCount: hidden.length, toggle, showAll };
}
