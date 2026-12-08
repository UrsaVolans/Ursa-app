// Автоперенос при открытии в новый день (#195). Клиент, как app/js/autoshift.js.
import { useEffect, useRef } from "react";
import { toast } from "~/components/ui/toast";
import { autoshiftToast, planAutoshift } from "~/lib/autoshift";
import { today } from "~/lib/dates";
import type { BoardProject } from "~/lib/today-board";
import { useCloud, useCollection, useRecords } from "./use-data";

/** Один прогон на «сегодня» за жизнь вкладки — как carriedFor в прототипе. */
let carriedFor: string | null = null;

/**
 * Когда коллекции на связи — переносит просроченные открытые дела.
 * Где считается: на клиенте при открытии (и после возврата во вкладку, когда
 * TanStack Query перечитает данные). Не крон на сервере — как в прототипе
 * и docs/data-schema.md («при первом открытии в новый день»).
 */
export function useAutoshift() {
  const tasksQ = useCollection("tasks");
  const projectsQ = useCollection("projects");
  const cloud = useCloud(["tasks", "projects"]);
  const { save } = useRecords("tasks");
  const running = useRef(false);

  useEffect(() => {
    if (!cloud.ok || !tasksQ.data || !projectsQ.data || running.current) return;
    const day = today();
    if (carriedFor === day) return;

    const projects = new Map<string, BoardProject>(
      projectsQ.data.map((p) => [
        p.id,
        { id: p.id, title: p.title, status: p.status, deletedAt: p.deletedAt },
      ]),
    );
    const patches = planAutoshift(tasksQ.data, projects, day);
    carriedFor = day;
    if (!patches.length) return;

    running.current = true;
    for (const p of patches) {
      save({
        id: p.id,
        date: p.date,
        firstPlannedDate: p.firstPlannedDate,
        carriedCount: p.carriedCount,
        nowDay: p.nowDay,
        dayPart: p.dayPart as "morning" | "day" | "evening" | "any",
      });
    }
    const text = autoshiftToast(patches);
    if (text) toast(text);
    running.current = false;
  }, [cloud.ok, tasksQ.data, projectsQ.data, save]);
}

/** Сброс дня автопереноса: тесты и возврат проекта «В процессе» (setProjStatus). */
export function resetAutoshiftForTests() {
  carriedFor = null;
}

/** После разморозки/возврата проекта — снова прогнать автоперенос в этот день. */
export function requestAutoshiftAgain() {
  carriedFor = null;
}
