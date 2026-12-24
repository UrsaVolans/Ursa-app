// "···" of a habit in All habits, on its page and on a sphere: edit, archive, delete. "Delete" turns
// the menu itself into the question. What the actions write: useHabitActions.
import { type ReactNode, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { useTimerPool } from "~/components/shell/timer";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { toast } from "~/components/ui/toast";
import { useCollection, useRecords } from "~/data/use-data";
import { habitArchiveFields, type HabitRecord, lastHabitOrder } from "~/lib/habits";

export function useHabitActions() {
  const { save, remove, cloud } = useRecords("habits");
  const habits = useCollection("habits").data ?? [];
  const ready = () => {
    if (!cloud.ok) toast(`Cloud is offline (${cloud.reason}) — not saving`);
    return cloud.ok;
  };
  return {
    archive: (h: HabitRecord) => {
      if (!ready()) return;
      save({ id: h.id, ...habitArchiveFields(h, true, h.startDate) });
      toast("Habit archived");
    },
    /** Back to its part of the day, after the others there */
    restore: (h: HabitRecord) => {
      if (!ready()) return;
      const order = lastHabitOrder(habits);
      save({ id: h.id, ...habitArchiveFields(h, false, h.startDate), order });
      toast("Habit restored");
    },
    remove: (h: HabitRecord) => {
      if (!ready()) return;
      remove(h.id);
      toast("Habit deleted");
    },
  };
}

export function HabitMenu({
  habit,
  onEdit,
  className,
  children,
}: {
  habit: HabitRecord;
  onEdit: () => void;
  /** Distance that brings the right edge of the menu to the margin of the screen */
  className: string;
  /** The button that opens the menu */
  children: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const { archive, restore, remove } = useHabitActions();
  const timing = useTimerPool().sessions.some((s) => s.kind === "habit" && s.id === habit.id);

  return (
    <Menu onOpenChange={(open) => open && setAsking(false)}>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent label="Habit actions" className={className}>
        {asking ? (
          <>
            <p data-slot="menu-ask">Delete “{habit.title.trim() || "Untitled"}”?</p>
            <MenuItem>
              <span>Cancel</span>
            </MenuItem>
            <MenuItem danger onSelect={() => remove(habit)}>
              <Icon name="trash" size={19} stroke={1.55} />
              <span>Delete habit</span>
            </MenuItem>
          </>
        ) : (
          <>
            <MenuItem onSelect={onEdit}>
              <Icon name="edit" size={19} stroke={1.55} />
              <span>Edit habit</span>
            </MenuItem>
            {habit.archived ? (
              <MenuItem onSelect={() => restore(habit)}>
                <Icon name="undo" size={19} stroke={1.55} />
                <span>Restore</span>
              </MenuItem>
            ) : (
              <MenuItem onSelect={() => archive(habit)}>
                <Icon name="archive" size={19} stroke={1.55} />
                <span>
                  Archive
                  <small>Keeps history</small>
                </span>
              </MenuItem>
            )}
            <MenuItem
              danger
              disabled={timing}
              onSelect={(e) => {
                e.preventDefault();
                setAsking(true);
              }}
            >
              <Icon name="trash" size={19} stroke={1.55} />
              <span>
                Delete
                {timing ? <small>Stop the timer first</small> : null}
              </span>
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}
