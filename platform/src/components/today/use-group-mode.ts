// Режим группировки: localStorage + settings.groupMode (curMode / setMode в app/js/today.js).
import { useCallback, useMemo, useState } from "react";
import { useCloud, useCollection, useRecords } from "~/data/use-data";
import { today } from "~/lib/dates";
import {
  curMode,
  type GroupMode,
  makeGroupMode,
  parseGroupMode,
  readLocalGroupMode,
  writeLocalGroupMode,
} from "~/lib/group-mode";
import { toast } from "~/components/ui/toast";

export function useGroupMode() {
  const settingsQ = useCollection("settings");
  const { save } = useRecords("settings");
  const cloud = useCloud(["settings"]);
  const [local, setLocal] = useState(() => readLocalGroupMode());

  const settingsMode = useMemo(
    () => parseGroupMode(settingsQ.data?.find((s) => s.id === "main")?.groupMode ?? null),
    [settingsQ.data],
  );

  const mode = curMode(settingsMode, local, today());

  const setMode = useCallback(
    (m: GroupMode) => {
      const v = makeGroupMode(m, today());
      writeLocalGroupMode(v);
      setLocal(v);
      if (cloud.ok) {
        save({ id: "main", groupMode: v });
      } else {
        toast(`Режим включён, но в облаке не сохранился (${cloud.reason})`);
      }
    },
    [cloud, save],
  );

  return { mode, setMode, cloud };
}
