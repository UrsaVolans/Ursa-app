// Menu of a sphere: a floating card at the bottom of the screen, not the small menu. Target:
// docs/design-reference.md, "Menu of a sphere"; look: styles/sphere-sheets.css.
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { useSheetDrag } from "~/components/ui/sheet";

export type SphereMenuItem = { id: string; title: string };

export function SphereMenu({
  sphere,
  onClose,
  onEdit,
  onMove,
  canUp,
  canDown,
  onRemove,
}: {
  /** null while the menu is closed */
  sphere: SphereMenuItem | null;
  onClose: () => void;
  onEdit: () => void;
  /** Absent on the sphere screen: it has no order to change */
  onMove?: (delta: -1 | 1) => void;
  canUp?: boolean;
  canDown?: boolean;
  onRemove: () => void;
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  // The name stays on the card while it slides away
  const [shown, setShown] = useState(sphere);
  if (sphere && sphere !== shown) setShown(sphere);
  useSheetDrag(el, onClose);

  const row = (
    label: string,
    run: () => void,
    extra?: { disabled?: boolean; danger?: boolean },
  ) => (
    <button
      type="button"
      disabled={extra?.disabled}
      data-danger={extra?.danger ? "" : undefined}
      onClick={() => {
        onClose();
        run();
      }}
    >
      {label}
    </button>
  );
  const title = shown?.title.trim() || "Untitled";

  return (
    <Dialog.Root open={sphere !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="smenu-scrim" />
        <Dialog.Content
          ref={setEl}
          data-slot="smenu"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            el?.focus();
          }}
        >
          <div data-slot="smenu-head">
            <Dialog.Title data-slot="smenu-title">{title}</Dialog.Title>
            <Dialog.Close data-slot="smenu-close" aria-label="Close">
              <Icon name="close" size={14} stroke={1.8} />
            </Dialog.Close>
          </div>
          <div data-slot="smenu-rows">
            {row("Edit sphere", onEdit)}
            {onMove ? (
              <>
                {row("Move up", () => onMove(-1), { disabled: !canUp })}
                {row("Move down", () => onMove(1), { disabled: !canDown })}
              </>
            ) : null}
            {row("Remove sphere", onRemove, { danger: true })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
