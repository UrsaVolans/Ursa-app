// Icon picker sheet (#iconPick in prototype, openIconPick() in prototype):
// grouped icons, 6 per row; active selection circled; tap picks and closes.
import { Sheet } from "~/components/ui/sheet";
import { PickIcon } from "./icon";
import { ICON_GROUPS, type PickIconName } from "./paths";

export function IconPick({
  open,
  onOpenChange,
  value,
  onPick,
  onCloseAll,
  title = "Выбор иконки",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Currently selected icon key */
  value: string | null | undefined;
  onPick: (icon: PickIconName) => void;
  /** Tapping backdrop scrim also closes the parent sheet that opened the picker (closeSheets in prototype) */
  onCloseAll?: () => void;
  title?: string;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      className="z-10"
      scrim={false}
      onPointerDownOutside={() => {
        onOpenChange(false);
        onCloseAll?.();
      }}
    >
      {ICON_GROUPS.map(([group, keys]) => (
        <div key={group}>
          <p className="mt-sp-3 mb-sp-5 text-small text-ink2">{group}</p>
          <div className="mb-sp-4 grid grid-cols-6 gap-sp-4 py-sp-2">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                // Accessible label uses group name, matching prototype
                aria-label={group}
                aria-pressed={value === k}
                onClick={() => {
                  onPick(k);
                  onOpenChange(false);
                }}
                className="grid aspect-square place-items-center rounded-pill text-ink2 aria-pressed:text-ink aria-pressed:inset-ring-2 aria-pressed:inset-ring-sel-strong"
              >
                <PickIcon name={k} size={24} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  );
}
