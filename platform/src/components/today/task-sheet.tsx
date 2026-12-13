// Шторка дела (#taskEd) — создание и правка (П5.5 / #193).
// Образец: app/js/task-card.js. Календарь «С датой» — showPicker (#94).
// Повтор (#84): «Повторять» в «…»; правка серии меняет только будущие разы (src/lib/repeat.ts).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
import { Button, Round } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input, Textarea } from "~/components/ui/field";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { CREATE_KINDS } from "~/components/today/day-logs";
import { SheetFrame } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { RepeatPicker } from "~/components/today/repeat-picker";
import type { Draft, Row } from "~/data/collections";
import { saveRecordFn, splitTaskSeriesFn } from "~/data/server-fns";
import { listProjectSphereLinks, setTaskSpent, setTaskSphereLinks } from "~/data/today-data";
import {
  CONFLICT_TEXT,
  collectionQuery,
  draftOf,
  errorCode,
  RELOAD_MS,
  useCloud,
  useCollection,
  useRecords,
} from "~/data/use-data";
import { dayTimeQuery, taskSpheresQuery } from "~/data/use-today-board";
import { addDays, type Day, timeOf, today } from "~/lib/dates";
import { fmtMin } from "~/lib/format";
import { newId } from "~/lib/id";
import { linkAutoTitle, linksInText } from "~/lib/links";
import { openDatePicker } from "~/lib/show-picker";
import { liveSpheres } from "~/lib/spheres";
import { inInboxSheet } from "~/lib/inbox";
import {
  cleanRule,
  editFromDay,
  editedSeriesState,
  planRepeatEdit,
  repeatLabel,
  type RepeatRule,
  retargetRule,
  sameRule,
  toggleDay,
} from "~/lib/repeat";
import {
  dateForWhen,
  nextOrderInPart,
  orderSheetSpheres,
  PART_KEYS,
  PART_NAMES,
  visibleSheetSpheres,
  whenKeyOf,
  type WhenKey,
} from "~/lib/task-sheet";
import type { PartKey, TimeEntry } from "~/lib/today-board";
import { cn } from "~/lib/utils";

export type TaskSheetTarget =
  | null
  | {
      mode: "new";
      day: Day;
      part?: PartKey;
      sphereIds?: string[];
      projectId?: string | null;
      /** Новое дело сразу в «Сейчас» (режим now, «+» в блоке). */
      now?: boolean;
      /** null — «когда-нибудь» (из входящих). */
      date?: Day | null;
      from?: "inbox";
      /** Текст из другой шторки при переключении на «Дело» (#338). */
      title?: string;
      note?: string;
    }
  | { mode: "edit"; taskId: string; day: Day; from?: "inbox" };

/** Сколько минут записано у дела среди записей одного дня. */
function spentOf(rows: TimeEntry[] | undefined, taskId: string): number {
  return rows?.find((e) => e.taskId === taskId && !e.deletedAt)?.minutes ?? 0;
}

/** Дело с повтором: есть правило и начало серии. */
type SeriesRow = Row<"tasks"> & { repeat: RepeatRule; date: Day };

export type TaskSheetSaveInfo = {
  from?: "inbox";
  editing: boolean;
  /** После сохранения: ещё во входящих / когда-нибудь? */
  stillInInbox: boolean;
};

export type TaskSheetHabitSwitch = {
  title: string;
  part: PartKey;
  sphereIds: string[];
  projectId: string | null;
};

const WHEN_ICONS: Record<WhenKey, UiIconName> = {
  today: "whenToday",
  tomorrow: "tomorrow",
  none: "whenNone",
  custom: "whenCustom",
};

const PART_ICONS: Record<PartKey, UiIconName> = {
  morning: "whenMorning",
  day: "whenDay",
  evening: "whenEvening",
  any: "whenAny",
};

const projectSpheresQuery = {
  queryKey: ["project-spheres"] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    listProjectSphereLinks({
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    }),
  staleTime: RELOAD_MS,
  refetchOnWindowFocus: true,
  retry: false,
};

export function TaskSheet({
  target,
  onOpenChange,
  onSaved,
  onOpenHabit,
  onOpenNote,
}: {
  target: TaskSheetTarget;
  onOpenChange: (open: boolean) => void;
  /** После успешного «Готово» — чтобы вернуть во входящие (#195). */
  onSaved?: (info: TaskSheetSaveInfo) => void;
  /** Переключатель «Дело / Привычка» при создании на Сегодня (П5.12). */
  onOpenHabit?: (preset: TaskSheetHabitSwitch) => void;
  /** Третья кнопка «Заметка» в том же переключателе (#48). */
  onOpenNote?: (preset: TaskSheetHabitSwitch) => void;
}) {
  const open = target !== null;
  const formKey =
    target === null
      ? "closed"
      : target.mode === "new"
        ? `new:${target.day}:${target.part ?? "any"}:${target.date === null ? "none" : ""}:${(target.sphereIds ?? []).join(",")}:${target.projectId ?? ""}:${target.now ? "1" : "0"}:${target.from ?? ""}`
        : `edit:${target.taskId}:${target.from ?? ""}`;

  return (
    <SheetFrame open={open} onOpenChange={onOpenChange}>
      <Dialog.Title data-slot="sheet-title-hidden">Дело</Dialog.Title>
      {open && target ? (
        <TaskSheetForm
          key={formKey}
          target={target}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
          onOpenHabit={onOpenHabit}
          onOpenNote={onOpenNote}
        />
      ) : null}
    </SheetFrame>
  );
}

function TaskSheetForm({
  target,
  onClose,
  onSaved,
  onOpenHabit,
  onOpenNote,
}: {
  target: Exclude<TaskSheetTarget, null>;
  onClose: () => void;
  onSaved?: (info: TaskSheetSaveInfo) => void;
  onOpenHabit?: (preset: TaskSheetHabitSwitch) => void;
  /** Третья кнопка «Заметка» в том же переключателе (#48). */
  onOpenNote?: (preset: TaskSheetHabitSwitch) => void;
}) {
  const qc = useQueryClient();
  const tasksQ = useCollection("tasks");
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const linksQ = useQuery(taskSpheresQuery);
  const projLinksQ = useQuery(projectSpheresQuery);
  const { remove } = useRecords("tasks");
  const projectsRec = useRecords("projects");
  const cloud = useCloud(["tasks", "projects", "spheres"]);
  const day = target.day;

  const editing =
    target.mode === "edit"
      ? (tasksQ.data ?? []).find((t) => t.id === target.taskId && !t.deletedAt)
      : null;

  const sphereIdsOf = (taskId: string) =>
    (linksQ.data ?? [])
      .filter((l) => l.taskId === taskId)
      .sort((a, b) => a.position - b.position)
      .map((l) => l.sphereId);

  const live = liveSpheres(spheresQ.data ?? []);
  const liveIds = live.map((s) => s.id);
  const sphereById = new Map(live.map((s) => [s.id, s]));

  const initialSelected =
    editing != null
      ? sphereIdsOf(editing.id).filter((id) => sphereById.has(id))
      : (target.mode === "new" ? (target.sphereIds ?? []) : []).filter((id) => sphereById.has(id));

  const recentFromTasks: string[] = [];
  const seen = new Set<string>();
  for (const t of [...(tasksQ.data ?? [])]
    .filter((x) => !x.deletedAt)
    .sort((a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt))) {
    for (const id of sphereIdsOf(t.id)) {
      if (seen.has(id)) continue;
      seen.add(id);
      recentFromTasks.push(id);
    }
  }

  const ordered0 = orderSheetSpheres(liveIds, new Set(initialSelected), recentFromTasks);

  const [kind, setKind] = useState<"task" | "habit">("task");
  const [title, setTitle] = useState(
    editing?.title ?? (target.mode === "new" ? (target.title ?? "") : ""),
  );
  const [note, setNote] = useState(
    editing?.note ?? (target.mode === "new" ? (target.note ?? "") : ""),
  );
  const [part, setPart] = useState<PartKey>(
    (editing?.dayPart as PartKey | undefined) ||
      (target.mode === "new" ? target.part : undefined) ||
      "any",
  );
  const [date, setDate] = useState<Day | null>(() => {
    if (editing) return editing.date;
    if (target.mode === "new" && "date" in target && target.date !== undefined) return target.date;
    return day;
  });
  const [grow, setGrow] = useState<string | null>(null);
  const [spheres, setSpheres] = useState(() => new Set(initialSelected));
  const [softSphere, setSoftSphere] = useState<string | null>(
    target.mode === "new" && initialSelected.length === 1 ? initialSelected[0]! : null,
  );
  const [projectId, setProjectId] = useState<string | null>(
    editing?.projectId ?? (target.mode === "new" ? (target.projectId ?? null) : null),
  );
  const [allSpheres, setAllSpheres] = useState(false);
  const [shown, setShown] = useState(() => ordered0.shown);
  const [order, setOrder] = useState(() => ordered0.order);
  const [timeOpen, setTimeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [repeat, setRepeat] = useState<RepeatRule | null>(editing?.repeat ?? null);
  const [view, setView] = useState<"form" | "repeat">("form");
  // Уже повторяющееся дело: его дата — начало серии, а шторка открыта на одном разе (day).
  const series = editing?.repeat && editing.date ? (editing as SeriesRow) : null;

  const spentDay = (series ? day : editing?.date || date || day) as Day;
  // Минуты этого дня. Из проекта и «Входящих» их в кэше может не быть, поэтому загружаем,
  // а до загрузки время не правится — иначе «+15м» записался бы поверх записанного (#335).
  const timeQ = useQuery({ ...dayTimeQuery(spentDay), enabled: !!editing });
  const timeReady = !editing || timeQ.data !== undefined;
  const baseSpent = editing ? spentOf(timeQ.data, editing.id) : 0;
  const [delta, setDelta] = useState(0);
  const spent = Math.max(0, baseSpent + delta);

  const dateRef = useRef<HTMLInputElement>(null);
  // Фокус в название — один раз при открытии новой шторки (#273). Раньше ref был новой
  // функцией на каждый рисунок: каждая буква в заметке снова ставила фокус в название.
  const titleRef = useRef<HTMLInputElement>(null);
  const isNew = !editing;
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => titleRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const now = today();
  const when = whenKeyOf(date, now);
  const custom = when === "custom";
  // «Дело / Привычка» — только из «+» на «Сегодня», не из входящих (#80): там экран даёт onOpenHabit.
  // На экране проекта переключателя нет — «Привычка» там ничего бы не открыла.
  const showKind = !editing && target.from !== "inbox" && !!onOpenHabit;
  const fromInbox = target.from === "inbox";

  const projects = useMemo(() => {
    const year = Number(day.slice(0, 4));
    const list = (projectsQ.data ?? [])
      .filter(
        (p) =>
          !p.deletedAt &&
          (!p.status || p.status === "active") &&
          (p.year == null || p.year === year),
      )
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const selected = projectId ? (projectsQ.data ?? []).find((p) => p.id === projectId) : null;
    if (selected && !selected.deletedAt && !list.some((p) => p.id === selected.id)) {
      list.push(selected);
    }
    return list;
  }, [projectsQ.data, projectId, day]);

  const projectSphereIds = (pid: string) =>
    (projLinksQ.data ?? [])
      .filter((l) => l.projectId === pid)
      .sort((a, b) => a.position - b.position)
      .map((l) => l.sphereId);

  const visible = visibleSheetSpheres(liveIds, spheres, shown, allSpheres, order);
  const noteLinks = linksInText(note);
  const project = projectId
    ? (projectsQ.data ?? []).find((p) => p.id === projectId && !p.deletedAt)
    : null;
  const isNextStep = !!(editing && project && project.nextTaskId === editing.id);
  const canSetNext = !!editing && editing.status === "open" && !!project && cloud.ok;

  const onNextStep = () => {
    if (!editing || !project || !cloud.ok) return;
    onClose();
    if (isNextStep) {
      projectsRec.save({ id: project.id, nextTaskId: null });
    } else {
      projectsRec.save({ id: project.id, nextTaskId: editing.id });
      toast(`Следующий шаг: ${editing.title || ""}`);
    }
  };

  /** Новая дата: простой повтор «как в этот день» переезжает вместе с ней (#336). */
  const changeDate = (next: Day | null) => {
    if (!series) setRepeat((rule) => retargetRule(rule, date, next));
    setDate(next);
  };

  const setWhen = (key: Exclude<WhenKey, "custom">) => {
    changeDate(dateForWhen(key, now));
    setGrow(key);
  };

  const toggleSphere = (id: string) => {
    setSpheres((prev) => {
      const next = new Set(prev);
      if (softSphere && id !== softSphere && next.size === 1 && next.has(softSphere)) {
        next.clear();
      }
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSoftSphere(null);
  };

  const refreshBoard = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: collectionQuery("tasks").queryKey }),
      qc.invalidateQueries({ queryKey: taskSpheresQuery.queryKey }),
      qc.invalidateQueries({ queryKey: ["day-time"] }),
      qc.invalidateQueries({ queryKey: ["project-time"] }),
      qc.invalidateQueries({ queryKey: ["time-range"] }), // минуты активности сферы (#5)
      qc.invalidateQueries({ queryKey: ["planned-days"] }),
    ]);
  };

  const onSave = async () => {
    const trimmed = title.trim();
    if (!trimmed && !editing) {
      onClose();
      return;
    }
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    if (busy) return;
    setBusy(true);
    if (series) {
      await saveSeries(series, trimmed);
      return;
    }
    const id = editing?.id ?? newId();
    const dayPart = part;
    const needOrder = !editing || editing.dayPart !== dayPart || editing.date !== date;
    const orderVal = needOrder
      ? nextOrderInPart(tasksQ.data ?? [], date, dayPart, id)
      : (editing?.order ?? null);

    const draft: Draft<"tasks"> = {
      id,
      title: trimmed || editing!.title,
      note: note.trim(),
      projectId: projectId || null,
      dayPart,
      date,
      order: orderVal,
      status: editing?.status ?? "open",
      firstPlannedDate: !editing || editing.date !== date ? date : editing.firstPlannedDate,
      carriedCount: !editing || editing.date !== date ? 0 : editing.carriedCount,
      doneAt: editing?.doneAt ?? null,
      rating: editing?.rating ?? null,
      nowDay: editing?.nowDay ?? (target.mode === "new" && target.now && date ? date : null),
      orderS: editing?.orderS ?? null,
      orderP: editing?.orderP ?? null,
      orderN: editing?.orderN ?? null,
    };
    if (repeat) {
      // Дело становится повторяющимся: начало серии — его дата (без даты — этот день).
      draft.repeat = cleanRule(repeat);
      draft.date = date ?? day;
      draft.firstPlannedDate = draft.date;
      if (editing?.status === "done") {
        // Сделанное дело — сделанный первый раз серии.
        draft.status = "open";
        draft.doneAt = null;
        draft.repeatDone = editing.date ? [editing.date] : [];
      }
    }

    try {
      const known = editing?.updatedAt ?? null;
      const res = await saveRecordFn({
        data: { coll: "tasks", record: draft, knownUpdatedAt: known },
      });
      if (!res.ok) {
        if (res.code === "conflict") toast(CONFLICT_TEXT);
        else toast(`Не получилось сохранить: запись (код: ${res.code})`);
        await refreshBoard();
        return;
      }

      await setTaskSphereLinks({ data: { taskId: id, sphereIds: [...spheres] } });
      await saveSpent(id);
      await refreshBoard();

      const sphereMap = new Map(
        live.map((s) => [s.id, { id: s.id, deletedAt: s.deletedAt ?? null }]),
      );
      const projectMap = new Map(
        (projectsQ.data ?? []).map((p) => [
          p.id,
          { id: p.id, title: p.title, status: p.status, deletedAt: p.deletedAt },
        ]),
      );
      const stillInInbox = inInboxSheet(
        {
          id,
          title: trimmed || editing!.title,
          note: note.trim(),
          date,
          dayPart,
          status: editing?.status ?? "open",
          order: orderVal,
          projectId: projectId || null,
          deletedAt: null,
          createdAt: editing?.createdAt ?? new Date(),
          sphereIds: [...spheres],
        },
        sphereMap,
        projectMap,
      );

      onClose();
      if (fromInbox) {
        onSaved?.({ from: "inbox", editing: !!editing, stillInInbox });
        if (!stillInInbox) toast("Разложено — ушло из входящих");
      } else {
        onSaved?.({ editing: !!editing, stillInInbox });
        if (!editing) toast(date ? "Добавлено" : "Добавлено в «когда-нибудь»");
      }
    } catch (e) {
      console.error(e);
      toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** Минуты дела за день прямо с сервера: в кэше они могли отстать. */
  const freshSpent = async (d: Day, taskId: string) =>
    spentOf(await qc.fetchQuery({ ...dayTimeQuery(d), staleTime: 0 }), taskId);

  /** Записать время: добавка — к тому, что уже есть за этот день, а не поверх (#335). */
  const saveSpent = async (taskId: string) => {
    if (!delta) return;
    const had = editing ? await freshSpent(spentDay, editing.id) : 0;
    const minutes = Math.min(24 * 60, Math.max(0, had + delta));
    await setTaskSpent({ data: { taskId, day: spentDay, minutes } });
    // Серию разделили: минуты этого дня переехали к новому делу, у старого их не остаётся.
    if (editing && taskId !== editing.id && had > 0) {
      await setTaskSpent({ data: { taskId: editing.id, day: spentDay, minutes: 0 } });
    }
  };

  /** Сохранить запись дела; false — не получилось (тост уже показан). */
  const put = async (record: Draft<"tasks">, known: Date | null) => {
    const res = await saveRecordFn({ data: { coll: "tasks", record, knownUpdatedAt: known } });
    if (res.ok) return true;
    if (res.code === "conflict") toast(CONFLICT_TEXT);
    else toast(`Не получилось сохранить: запись (код: ${res.code})`);
    await refreshBoard();
    return false;
  };

  /**
   * Правка дела с повтором (#84): название, заметка, часть дня, проект, сферы и повтор меняются
   * у будущих разов. Если у серии есть прошлое, она делится: старое дело заканчивается накануне
   * и остаётся с прошлыми и сделанными разами, будущее — новое дело с правкой.
   */
  const saveSeries = async (task: SeriesRow, trimmed: string) => {
    try {
      const rule = repeat ? cleanRule(repeat) : null;
      const fields = {
        title: trimmed || task.title,
        note: note.trim(),
        dayPart: part,
        projectId: projectId || null,
      };
      const sameSpheres =
        spheres.size === initialSelected.length && initialSelected.every((sid) => spheres.has(sid));
      const changed =
        fields.title !== task.title ||
        fields.note !== task.note ||
        fields.dayPart !== task.dayPart ||
        fields.projectId !== task.projectId ||
        !sameSpheres ||
        !sameRule(rule, task.repeat);

      let timeTaskId = task.id;
      if (changed) {
        const todayTime = (await freshSpent(now, task.id)) > 0;
        const todayTouched = todayTime || (spentDay === now && delta !== 0);
        const plan = planRepeatEdit(task, rule, editFromDay(task, now, todayTouched));

        if (plan.kind === "inPlace") {
          const ok = await put(
            {
              ...draftOf<"tasks">(task),
              ...fields,
              repeat: rule,
              // Кончившаяся серия после правки названия не открывается снова.
              ...editedSeriesState(task, rule, now, new Date()),
              order:
                part !== task.dayPart
                  ? nextOrderInPart(tasksQ.data ?? [], task.date, part, task.id)
                  : task.order,
            },
            task.updatedAt,
          );
          if (!ok) return;
          await setTaskSphereLinks({ data: { taskId: task.id, sphereIds: [...spheres] } });
        } else {
          // Прошлое — у старого дела: серия кончилась, дело «сделано» целиком. Будущее — новое
          // дело. Оба — одной транзакцией на сервере (#336): иначе при сбое будущие разы пропадут.
          const nextId = newId();
          const res = await splitTaskSeriesFn({
            data: {
              old: {
                ...draftOf<"tasks">(task),
                repeat: plan.old.repeat,
                repeatDone: plan.old.repeatDone,
                repeatSkip: plan.old.repeatSkip,
                status: "done",
                doneAt: task.doneAt ?? new Date(),
              },
              oldKnownUpdatedAt: task.updatedAt,
              next: {
                ...draftOf<"tasks">(task),
                ...fields,
                id: nextId,
                date: plan.next.date,
                repeat: plan.next.repeat,
                repeatDone: plan.next.repeatDone,
                repeatSkip: plan.next.repeatSkip,
                status: "open",
                doneAt: null,
                rating: null,
                nowDay: null,
                firstPlannedDate: plan.next.date,
                carriedCount: 0,
                order: nextOrderInPart(tasksQ.data ?? [], plan.next.date, part, nextId),
              },
              nextSphereIds: [...spheres],
            },
          });
          if (!res.ok) {
            if (res.code === "conflict") toast(CONFLICT_TEXT);
            else toast(`Не получилось сохранить: запись (код: ${res.code})`);
            await refreshBoard();
            return;
          }
          if (spentDay >= plan.from) timeTaskId = nextId;
        }
      }
      await saveSpent(timeTaskId);
      await refreshBoard();
      onClose();
      onSaved?.({ from: target.from, editing: true, stillInInbox: false });
    } catch (e) {
      console.error(e);
      toast(`Не получилось сохранить: запись (код: ${errorCode(e)})`);
    } finally {
      setBusy(false);
    }
  };

  /** «Перенести на завтра» у раза повтора: раз уходит из своего дня, на завтра — разовое дело. */
  const moveOccurrence = async (task: Row<"tasks">) => {
    const tom = addDays(now, 1);
    const copyId = newId();
    try {
      // Сначала раз уходит из своего дня, потом — копия на завтра: если серию уже поменяли
      // на другом устройстве (конфликт), копии нет и раз не виден дважды.
      const okSkip = await put(
        { ...draftOf<"tasks">(task), repeatSkip: toggleDay(task.repeatSkip, day) },
        task.updatedAt,
      );
      if (!okSkip) return;
      const okCopy = await put(
        {
          ...draftOf<"tasks">(task),
          id: copyId,
          date: tom,
          repeat: null,
          repeatDone: [],
          repeatSkip: [],
          status: "open",
          doneAt: null,
          rating: null,
          nowDay: null,
          firstPlannedDate: tom,
          carriedCount: 0,
          order: nextOrderInPart(tasksQ.data ?? [], tom, task.dayPart, copyId),
        },
        null,
      );
      if (!okCopy) return;
      await setTaskSphereLinks({ data: { taskId: copyId, sphereIds: sphereIdsOf(task.id) } });
      await refreshBoard();
      onClose();
      toast("Этот раз перенесён на завтра");
    } catch (e) {
      console.error(e);
      toast(`Не получилось перенести (код: ${errorCode(e)})`);
    }
  };

  const onDelete = async () => {
    if (!editing) return;
    const snapshot = editing;
    onClose();
    const ok = await confirm({
      title: `Удалить «${snapshot.title || ""}»?`,
      text: snapshot.repeat
        ? "Дело с повтором уйдёт из всех дней, и из прошлых тоже. Вернуть можно из бэкапа или файла."
        : "Дело уйдёт из всех списков. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
      danger: true,
    });
    if (!ok) return;
    remove(snapshot.id);
    toast("Удалено");
  };

  const onTomorrow = async () => {
    if (!editing || !cloud.ok) return;
    if (series) {
      await moveOccurrence(series);
      return;
    }
    const tom = addDays(now, 1);
    try {
      const res = await saveRecordFn({
        data: {
          coll: "tasks",
          record: {
            id: editing.id,
            title: editing.title,
            note: editing.note,
            projectId: editing.projectId,
            dayPart: editing.dayPart,
            date: tom,
            // Как при обычной смене даты (#331): в конец своей части дня на завтра,
            // а «сейчас» — отметка сегодняшнего дня, на завтра она не переходит.
            order: nextOrderInPart(
              tasksQ.data ?? [],
              tom,
              (editing.dayPart as PartKey) || "any",
              editing.id,
            ),
            status: editing.status,
            firstPlannedDate: tom,
            carriedCount: 0,
            doneAt: editing.doneAt,
            rating: editing.rating,
            nowDay: null,
            orderS: editing.orderS,
            orderP: editing.orderP,
            orderN: editing.orderN,
          },
          knownUpdatedAt: editing.updatedAt,
        },
      });
      if (res.ok) {
        await refreshBoard();
        onClose();
        toast("Перенесено на завтра");
      } else if (res.code === "conflict") {
        toast(CONFLICT_TEXT);
      } else {
        toast(`Не получилось перенести (код: ${res.code})`);
      }
    } catch (e) {
      console.error(e);
      toast(`Не получилось перенести (код: ${errorCode(e)})`);
    }
  };

  if (view === "repeat") {
    return (
      <RepeatPicker
        value={repeat}
        day={series ? day : (date ?? day)}
        onDone={(rule) => {
          setRepeat(rule);
          if (rule && !date) setDate(day);
          setView("form");
        }}
      />
    );
  }

  return (
    <div data-slot="task-ed">
      {showKind ? (
        <div className="mb-sp-7" data-slot="kindsw">
          <Segmented
            label="Что создать"
            value={kind}
            onChange={(v) => {
              const preset = { title: title.trim(), part, sphereIds: [...spheres], projectId };
              if (v === "habit") onOpenHabit?.(preset);
              else if (v === "note") onOpenNote?.(preset);
              else setKind(v);
            }}
            // «Заметка» — только там, где её есть куда открыть (из «+» на «Сегодня»).
            options={onOpenNote ? CREATE_KINDS : CREATE_KINDS.filter((k) => k.value !== "note")}
          />
        </div>
      ) : null}

      <div data-slot="tbar" className="relative mb-sp-6 flex flex-wrap items-center gap-sp-3">
        <button
          type="button"
          data-slot="chip"
          className="flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3"
          disabled={!timeReady}
          onClick={() => setDelta((d) => Math.max(-baseSpent, d - 15))}
        >
          −15м
        </button>
        <button
          type="button"
          data-slot="chip"
          aria-expanded={timeOpen}
          aria-controls="task-time"
          aria-label={
            timeReady
              ? `Затрачено ${fmtMin(spent)}, ввести вручную`
              : timeQ.isError
                ? "Время не загрузилось"
                : "Время загружается"
          }
          disabled={!timeReady}
          className={cn(
            "flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3",
            timeOpen && "bg-sel text-white",
          )}
          onClick={() => setTimeOpen((o) => !o)}
        >
          {timeReady ? fmtMin(spent) : timeQ.isError ? "—" : "…"}
        </button>
        <button
          type="button"
          data-slot="chip"
          className="flex min-h-btn-m flex-none items-center rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold disabled:text-ink3"
          disabled={!timeReady}
          onClick={() => setDelta((d) => d + 15)}
        >
          +15м
        </button>
        <span className="flex-1" />
        <Round
          size="sm"
          aria-label="Во входящие"
          aria-pressed={!spheres.size && !projectId}
          onClick={() => {
            setSpheres(new Set());
            setProjectId(null);
            setSoftSphere(null);
          }}
        >
          <Icon name="inbox" size={20} />
        </Round>
        {editing ? (
          <Menu>
            <MenuTrigger asChild>
              <Round size="sm" aria-label="Ещё" aria-haspopup="menu">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Ещё" size="s" align="end">
              {canSetNext ? (
                <MenuItem onSelect={() => onNextStep()}>
                  <Icon name="flag" size={20} />
                  <span>
                    {isNextStep ? "Убрать из следующего шага" : "Сделать следующим шагом"}
                  </span>
                </MenuItem>
              ) : null}
              <MenuItem onSelect={() => setView("repeat")}>
                <Icon name="repeat" size={20} />
                <span>Повторять</span>
              </MenuItem>
              {!series || day <= now ? (
                <MenuItem onSelect={() => void onTomorrow()}>
                  <Icon name="tomorrow" size={20} />
                  <span>{series ? "Перенести этот раз на завтра" : "Перенести на завтра"}</span>
                </MenuItem>
              ) : null}
              <MenuItem danger onSelect={() => void onDelete()}>
                <Icon name="trash" size={20} />
                <span>Удалить</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
        <Button
          type="button"
          className="min-h-btn-m w-auto bg-sel px-sp-7"
          disabled={busy}
          onClick={() => void onSave()}
        >
          Готово
        </Button>
      </div>

      {timeOpen && timeReady ? (
        <div
          id="task-time"
          data-slot="ttime"
          // Как .hm в прототипе: снизу 6 px отступа внутри строки и без внешнего (#295).
          className="flex items-center gap-sp-3 px-sp-1 pt-sp-2 pb-sp-3"
        >
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={23}
            aria-label="Часы"
            data-slot="hm"
            value={Math.floor(spent / 60) || ""}
            onChange={(e) => {
              const h = parseInt(e.target.value, 10) || 0;
              setDelta(Math.max(0, h * 60 + (spent % 60)) - baseSpent);
            }}
          />
          <small className="mr-sp-2 text-ink3">ч</small>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            aria-label="Минуты"
            data-slot="hm"
            value={spent % 60 || ""}
            onChange={(e) => {
              const m = parseInt(e.target.value, 10) || 0;
              setDelta(Math.max(0, Math.floor(spent / 60) * 60 + m) - baseSpent);
            }}
          />
          <small className="text-ink3">мин</small>
        </div>
      ) : null}

      <Input
        ref={titleRef}
        placeholder="Что сделать?"
        maxLength={200}
        autoComplete="off"
        enterKeyHint="done"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void onSave();
          }
        }}
      />
      <Textarea
        placeholder="Заметка — ссылка, подробности…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {noteLinks.length ? (
        <div data-slot="notelinks" className="mb-sp-4 flex flex-wrap gap-sp-4">
          {noteLinks.map((url) => (
            <a
              key={url.href}
              href={url.href}
              className="inline-flex min-h-btn-m items-center rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold text-ink no-underline"
              target={url.protocol === "obsidian:" ? undefined : "_blank"}
              rel="noopener noreferrer"
              title={url.href}
            >
              {linkAutoTitle(url)}
            </a>
          ))}
        </div>
      ) : null}

      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Когда</p>
      {repeat ? (
        <div data-slot="whenrow" className="mb-sp-4 flex flex-wrap gap-sp-4">
          <button
            type="button"
            data-slot="repeat-chip"
            aria-label={`Повтор: ${repeatLabel(repeat, series ? series.date : (date ?? day))}`}
            className="flex min-h-btn-m max-w-full items-center gap-sp-4 rounded-pill bg-sel px-sp-7 text-ui font-semibold text-white"
            onClick={() => setView("repeat")}
          >
            <Icon name="repeat" size={20} className="text-white" />
            <span className="truncate">
              {repeatLabel(repeat, series ? series.date : (date ?? day))}
            </span>
          </button>
        </div>
      ) : null}
      <div
        data-slot="whenrow"
        className={cn("mb-sp-4 flex flex-wrap gap-sp-4", series && "hidden")}
      >
        {(
          [
            ["today", "Сегодня"],
            ["tomorrow", "Завтра"],
            ["none", "Без даты"],
          ] as const
        ).map(([key, label]) => (
          <IconChip
            key={key}
            icon={WHEN_ICONS[key]}
            label={label}
            pressed={when === key}
            grow={grow === key}
            onClick={() => setWhen(key)}
          />
        ))}
        <label
          data-slot="datechip"
          className={cn(
            "relative inline-flex min-h-btn-m flex-none items-center justify-center overflow-hidden rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold",
            custom && "bg-sel text-white",
          )}
        >
          <Icon name="whenCustom" size={20} className={custom ? "text-white" : undefined} />
          <span
            className={cn(
              "max-w-0 overflow-hidden whitespace-nowrap",
              custom && "ml-sp-4 max-w-[60vw]",
            )}
          >
            С датой
          </span>
          <input
            ref={dateRef}
            type="date"
            aria-label="Выбрать дату"
            value={date ?? ""}
            data-slot="date-input"
            onPointerDown={() => openDatePicker(dateRef.current)}
            onClick={() => openDatePicker(dateRef.current)}
            onChange={(e) => {
              changeDate(e.target.value || null);
              setGrow("custom");
            }}
          />
        </label>
        {custom && date ? (
          <p data-slot="whenline" className="basis-full text-small text-ink2">
            {new Date(date + "T12:00").toLocaleDateString("ru-RU", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        ) : null}
      </div>

      <div data-slot="whenrow" className="mb-sp-4 flex flex-wrap gap-sp-4">
        {PART_KEYS.map((k) => (
          <IconChip
            key={k}
            icon={PART_ICONS[k]}
            label={PART_NAMES[k]}
            pressed={part === k}
            grow={grow === k}
            className="px-sp-6"
            onClick={() => {
              setPart(k);
              setGrow(k);
            }}
          />
        ))}
      </div>

      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Сферы</p>
      <div data-slot="chips" className="flex flex-wrap gap-sp-4">
        {visible.map((id) => {
          const sp = sphereById.get(id)!;
          const on = spheres.has(id);
          return (
            <button
              key={id}
              type="button"
              data-slot="chip"
              aria-pressed={on}
              className={cn(
                "flex min-h-btn-m items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                on && "bg-sel text-white",
              )}
              onClick={() => toggleSphere(id)}
            >
              <i aria-hidden="true" data-slot="sphere-dot" style={{ background: sp.color }} />
              <span>{sp.title}</span>
            </button>
          );
        })}
        {!allSpheres && visible.length < liveIds.length ? (
          <button
            type="button"
            data-slot="chip"
            className="min-h-btn-m rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
            onClick={() => setAllSpheres(true)}
          >
            ещё…
          </button>
        ) : null}
        {allSpheres && liveIds.some((id) => !shown.has(id)) ? (
          <button
            type="button"
            data-slot="chip"
            className="min-h-btn-m rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold"
            onClick={() => {
              const next = orderSheetSpheres(liveIds, spheres, recentFromTasks);
              setShown(next.shown);
              setOrder(next.order);
              setAllSpheres(false);
            }}
          >
            свернуть
          </button>
        ) : null}
        {!liveIds.length ? (
          <p className="m-0 text-small text-ink2">Сфер пока нет — дело попадёт во входящие</p>
        ) : null}
      </div>

      <p className="mb-sp-5 mt-sp-3 text-small text-ink2">Проект</p>
      <div data-slot="task-project" className="relative">
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              data-slot="chip"
              aria-pressed={!!project}
              className={cn(
                "flex max-w-full min-h-btn-m items-center gap-sp-4 rounded-pill bg-gray-soft px-sp-7 text-ui font-semibold",
                project && "bg-sel text-white",
              )}
            >
              <Icon name="navProjects" size={20} />
              <span className="truncate">
                {project ? project.title.trim() || "Без названия" : "Без проекта"}
              </span>
              <span aria-hidden="true">⌄</span>
            </button>
          </MenuTrigger>
          <MenuContent label="Проект дела" size="s" align="start">
            <MenuRadioGroup
              value={projectId ?? ""}
              onValueChange={(v) => {
                if (!v) {
                  setProjectId(null);
                  return;
                }
                setProjectId(v);
                const ids = projectSphereIds(v).filter((id) => sphereById.has(id));
                if (ids.length) {
                  setSpheres((prev) => new Set([...prev, ...ids]));
                  setSoftSphere(null);
                }
              }}
            >
              <MenuRadioItem value="">Без проекта</MenuRadioItem>
              {projects.map((p) => {
                const sps = projectSphereIds(p.id)
                  .map((id) => sphereById.get(id))
                  .filter(Boolean);
                return (
                  <MenuRadioItem key={p.id} value={p.id}>
                    <span className="flex flex-col">
                      <span>{p.title.trim() || "Без названия"}</span>
                      {sps.length ? <small>{sps.map((s) => s!.title).join(" · ")}</small> : null}
                    </span>
                  </MenuRadioItem>
                );
              })}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}

function IconChip({
  icon,
  label,
  pressed,
  grow,
  onClick,
  className,
}: {
  icon: UiIconName;
  label: string;
  pressed: boolean;
  grow?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={pressed}
      aria-label={label}
      className={cn(
        "flex min-h-btn-m flex-none items-center justify-center gap-0 rounded-pill bg-gray-soft px-sp-5 text-ui font-semibold",
        // Отступ у выбранного тот же, px-sp-5: в прототипе .chips .chip.icchip сильнее .icchip[aria-pressed] (#294).
        pressed && "bg-sel text-white",
        grow && pressed && "data-grow",
        className,
      )}
      onClick={onClick}
    >
      <Icon name={icon} size={20} className={pressed ? "text-white" : undefined} />
      <span data-slot="icchip-label" className={cn(pressed && "on")}>
        {label}
      </span>
    </button>
  );
}
