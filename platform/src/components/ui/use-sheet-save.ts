// Saving from a sheet (#661): the sheet waits for the server and stays open with everything typed
// when the save fails; it then shows SaveErrorStrip. A sheet closed while saving says so on screen.
import { useEffect, useRef, useState } from "react";
import { toastNotSaved } from "~/data/use-data";

export function useSheetSave() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** `write` says whether the server has everything. Resolves to that, or false while one runs. */
  const run = async (write: () => Promise<boolean>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setFailed(false);
    let ok = false;
    try {
      ok = await write();
    } catch (e) {
      console.error(e);
    }
    running.current = false;
    setBusy(false);
    if (!ok) {
      if (mounted.current) setFailed(true);
      else toastNotSaved();
    }
    return ok;
  };

  return { busy, failed, run };
}
