// Spheres and project in the task sheet (#655), spheres of a habit: the chosen ones and up to three suggestions; "All"
// opens the full list in place. Which chips are suggested: lib/task-sheet.ts.
import { Icon } from "~/components/icons/icon";
import { SheetGroup } from "~/components/today/task-sheet-when";
import { Chip } from "~/components/ui/chip";

export type ChipItem = { id: string; title: string; color?: string };

export function ChipGroup({
  title,
  name,
  items,
  ids,
  chosen,
  open,
  onToggle,
  onOpen,
  Group = SheetGroup,
}: {
  title: string;
  name: string;
  items: ReadonlyMap<string, ChipItem>;
  /** Chips to show, in order */
  ids: readonly string[];
  chosen: readonly string[];
  /** The full list is open */
  open: boolean;
  onToggle: (id: string) => void;
  onOpen: () => void;
  /** Heading and spacing of the sheet it stands in */
  Group?: typeof SheetGroup;
}) {
  if (!items.size) return null;
  return (
    <Group
      name={name}
      title={title}
      link={
        open || ids.length < items.size ? (
          <button type="button" data-slot="ts-all" aria-expanded={open} onClick={onOpen}>
            {open ? "Less" : `All ${items.size}`}
            {open ? <Icon name="chevronUp" size={13} stroke={1.55} /> : " ›"}
          </button>
        ) : null
      }
    >
      <div data-slot="ts-chips">
        {ids.map((id) => {
          const item = items.get(id);
          return item ? (
            <Chip key={id} on={chosen.includes(id)} color={item.color} onClick={() => onToggle(id)}>
              {item.title}
            </Chip>
          ) : null;
        })}
      </div>
    </Group>
  );
}
