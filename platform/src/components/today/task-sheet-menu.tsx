// "···" of the task sheet (#655). "Delete" turns the menu itself into the question.
import { useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";

export function TaskSheetMenu({
  title,
  next,
  repeats,
  dated,
  inProject,
  timing,
  onNext,
  onRepeat,
  onUndate,
  onDelete,
}: {
  /** Title of the task, for the question */
  title: string;
  /** Next step of its project: chosen, not chosen, or null when it cannot be one */
  next: boolean | null;
  /** One day of a series: "Delete" asks in the sheet which days go */
  repeats: boolean;
  dated: boolean;
  inProject: boolean;
  /** The task has a timer, running or paused */
  timing: boolean;
  onNext: () => void;
  onRepeat: () => void;
  onUndate: () => void;
  onDelete: () => void;
}) {
  const [asking, setAsking] = useState(false);
  // The right edge of the menu stands at the right edge of "Save"
  const [shift, setShift] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  const onOpenChange = (open: boolean) => {
    if (!open) return;
    setAsking(false);
    const save = button.current?.closest('[data-slot="form-head"]')?.querySelector("[data-save]");
    if (!save || !button.current) return;
    setShift(save.getBoundingClientRect().right - button.current.getBoundingClientRect().right);
  };

  return (
    <Menu onOpenChange={onOpenChange}>
      <MenuTrigger asChild>
        <button
          ref={button}
          type="button"
          data-slot="ts-more"
          aria-label="More"
          aria-haspopup="menu"
        >
          <Icon name="more" size={20} />
        </button>
      </MenuTrigger>
      <MenuContent label="More" align="end" alignOffset={-shift}>
        {asking ? (
          <>
            <p data-slot="menu-ask">Delete “{title}”?</p>
            <MenuItem>
              <span>Cancel</span>
            </MenuItem>
            <MenuItem danger onSelect={onDelete}>
              <Icon name="trash" size={19} stroke={1.55} />
              <span>Delete task</span>
            </MenuItem>
          </>
        ) : (
          <>
            {next === null ? null : (
              <MenuItem onSelect={onNext}>
                <Icon name="flag" size={19} stroke={1.55} />
                <span>{next ? "Remove from next step" : "Make next step"}</span>
              </MenuItem>
            )}
            <MenuItem disabled={!dated} onSelect={onRepeat}>
              <Icon name="repeat" size={19} stroke={1.55} />
              <span>
                Repeat
                {dated ? null : <small>Choose a date first</small>}
              </span>
            </MenuItem>
            {dated ? (
              <MenuItem onSelect={onUndate}>
                <Icon name="tray" size={19} stroke={1.55} />
                <span>
                  {inProject ? "Remove date" : "Move to Inbox"}
                  <small>{inProject ? "Stays in the project" : "Keep project and spheres"}</small>
                </span>
              </MenuItem>
            ) : null}
            <MenuItem
              danger
              disabled={timing}
              onSelect={(e) => {
                if (repeats) return onDelete();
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
