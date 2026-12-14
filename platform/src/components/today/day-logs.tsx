// Day notes (#48): subtle "Заметки дня" (Day notes) section below the day total and the note sheet.
// Text-only entry: uses the day selected on Today and the current time in Finland.
// Entry point: third "Заметка" (Note) option in the Task / Habit segmented switch on Today's "+".
import { useEffect, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Button, Round } from "~/components/ui/button";
import { Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { clockTime, type Day } from "~/lib/dates";
import { dayLogsOf, firstLine, hasMore } from "~/lib/day-logs";
import { newId } from "~/lib/id";

/** What to create from "+" on Today — shared switcher across the three sheets. */
export type CreateKind = "task" | "habit" | "note";

export const CREATE_KINDS: { value: CreateKind; label: string }[] = [
  { value: "task", label: "Дело" },
  { value: "habit", label: "Привычка" },
  { value: "note", label: "Заметка" },
];

/** Draft values from the task or habit sheet, preserved when switching back. */
export type CreatePreset = {
  title: string;
  part?: "morning" | "day" | "evening" | "any";
  sphereIds?: string[];
  projectId?: string | null;
};

export type DayLogTarget =
  | null
  | ({ mode: "new"; day: Day } & Partial<CreatePreset>)
  | { mode: "edit"; id: string };

/** Section below the day total: "HH:MM text" rows, newest at the bottom; hidden when empty. */
export function DayLogs({
  day,
  hidden,
  onOpen,
}: {
  day: Day;
  hidden?: boolean;
  onOpen: (id: string) => void;
}) {
  const logs = dayLogsOf(useCollection("dayLogs").data ?? [], day);
  if (hidden || !logs.length) return null;
  return (
    <section data-slot="daylogs" aria-label="Заметки дня">
      <p data-slot="daylogs-title">Заметки дня</p>
      {logs.map((l) => (
        <button key={l.id} type="button" data-slot="daylog" onClick={() => onOpen(l.id)}>
          <span data-slot="daylog-time">{l.time}</span>
          <span data-slot="daylog-text">{l.text}</span>
        </button>
      ))}
    </section>
  );
}

/**
 * "Заметки" (Notes) filter on Today (Variant 2): shows day notes instead of tasks and habits.
 * Section header matches day parts with "+"; rows show time and first line; tap opens note sheet.
 */
export function DayNotesList({
  day,
  onOpen,
  onNew,
}: {
  day: Day;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const logs = dayLogsOf(useCollection("dayLogs").data ?? [], day);
  return (
    <div data-slot="parts" data-mode="notes">
      <div data-slot="part" data-g="notes">
        <div data-slot="parthead">
          <h2>
            ЗАМЕТКИ ДНЯ
            <span data-slot="count">{logs.length || ""}</span>
          </h2>
          <Round size="m" data-slot="part-new" aria-label="Новая заметка" onClick={onNew}>
            <Icon name="plus" size={18} stroke={2} />
          </Round>
        </div>
        {logs.length ? (
          <div data-slot="daynotes" role="list">
            {logs.map((l) => (
              <button
                key={l.id}
                type="button"
                role="listitem"
                data-slot="daynote"
                onClick={() => onOpen(l.id)}
              >
                <span data-slot="daylog-time">{l.time}</span>
                <span data-slot="daynote-text">
                  {firstLine(l.text)}
                  {hasMore(l.text) ? "…" : ""}
                </span>
                <Icon name="chevronDown" size={16} className="-rotate-90 text-ink3" />
              </button>
            ))}
          </div>
        ) : (
          <p data-slot="nowhint">Заметок за этот день нет — добавь через «+»</p>
        )}
      </div>
    </div>
  );
}

export function DayLogSheet({
  target,
  onOpenChange,
  onSwitchKind,
}: {
  target: DayLogTarget;
  onOpenChange: (open: boolean) => void;
  /** Switch from "Заметка" (Note) to "Дело" (Task) or "Привычка" (Habit) when creating. */
  onSwitchKind?: (kind: Exclude<CreateKind, "note">, preset: CreatePreset) => void;
}) {
  const open = target !== null;
  const editing = target?.mode === "edit";
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Заметка" : "Новая заметка"}>
      {target ? (
        <DayLogForm
          key={target.mode === "edit" ? `edit:${target.id}` : `new:${target.day}`}
          target={target}
          onClose={() => onOpenChange(false)}
          onSwitchKind={onSwitchKind}
        />
      ) : null}
    </Sheet>
  );
}

function DayLogForm({
  target,
  onClose,
  onSwitchKind,
}: {
  target: Exclude<DayLogTarget, null>;
  onClose: () => void;
  onSwitchKind?: (kind: Exclude<CreateKind, "note">, preset: CreatePreset) => void;
}) {
  const rows = useCollection("dayLogs").data ?? [];
  const logs = useRecords("dayLogs");
  const editing = target.mode === "edit" ? rows.find((r) => r.id === target.id) : undefined;
  const [text, setText] = useState(
    target.mode === "new" ? (target.title ?? "") : (editing?.text ?? ""),
  );
  const empty = !text.trim();

  // Focus input once on opening a new note after the sheet slide-in finishes (matches task sheet).
  const textRef = useRef<HTMLTextAreaElement>(null);
  const isNew = target.mode === "new";
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => textRef.current?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const onSave = () => {
    if (empty) return;
    if (target.mode === "new") {
      logs.save({ id: newId(), day: target.day, time: clockTime(), text: text.trim() });
      toast("Заметка добавлена");
    } else if (editing) {
      if (text.trim() !== editing.text) {
        logs.save({ id: editing.id, text: text.trim() });
        toast("Сохранено");
      }
    }
    onClose();
  };

  // Delete immediately with "Вернуть" (Undo) in the toast (Variant 2): restores as a copy with the
  // same day, time, and text — the server does not un-delete day log records.
  const onDelete = () => {
    if (!editing) return;
    onClose();
    const { day, time, text: was } = editing;
    logs.remove(editing.id);
    toast("Заметка удалена", {
      action: {
        label: "Вернуть",
        run: () => logs.save({ id: newId(), day, time, text: was }),
      },
    });
  };

  return (
    <div data-slot="daylog-ed">
      {target.mode === "new" && onSwitchKind ? (
        <div className="mb-sp-7" data-slot="kindsw">
          <Segmented
            label="Что создать"
            value="note"
            onChange={(v) => {
              if (v === "note") return;
              onSwitchKind(v, {
                title: text.trim(),
                part: target.part,
                sphereIds: target.sphereIds,
                projectId: target.projectId,
              });
            }}
            options={CREATE_KINDS}
          />
        </div>
      ) : null}

      {editing ? (
        <div className="mb-sp-5 flex items-center gap-sp-5">
          <p data-slot="daylog-when" className="m-0 flex-1 text-small text-ink3">
            {editing.time}
          </p>
          <Menu>
            <MenuTrigger asChild>
              <Round size="sm" aria-label="Ещё" aria-haspopup="menu">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Ещё" size="s" align="end">
              <MenuItem danger onSelect={onDelete}>
                <Icon name="trash" size={20} />
                <span>Удалить</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      ) : null}

      <Textarea
        ref={textRef}
        rows={3}
        placeholder="Заметка"
        maxLength={2000}
        aria-label="Текст заметки"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <Button className="mt-sp-5 w-full" disabled={empty} onClick={onSave}>
        Готово
      </Button>
    </div>
  );
}
