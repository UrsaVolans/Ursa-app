// Popover dropdown menu for task "…" actions, grouping, and sorting (.modepop / .pop in prototype).
// Built on Radix DropdownMenu like shadcn/ui; closes on outside tap or Escape while keeping
// the underlying page interactive (modal={false}), matching the prototype:
//   <Menu>
//     <MenuTrigger asChild><Round aria-label="Группировка">…</Round></MenuTrigger>
//     <MenuContent label="Группировка дел">
//       <MenuItem onSelect={…}>…</MenuItem>
//     </MenuContent>
//   </Menu>
import { DropdownMenu } from "radix-ui";
import type { ComponentProps } from "react";
import { Icon } from "~/components/icons/icon";
import { cn } from "~/lib/utils";

export function Menu(props: ComponentProps<typeof DropdownMenu.Root>) {
  return <DropdownMenu.Root modal={false} {...props} />;
}

export const MenuTrigger = DropdownMenu.Trigger;

/**
 * size="m" — menu triggered from screen/sheet header (grouping, sorting), 270 px;
 * size="s" — menu inside a sheet (task "…" actions), 250 px.
 * Offset from trigger is sp-5 matching the prototype.
 */
export function MenuContent({
  className,
  label,
  size = "m",
  align = "end",
  ...props
}: ComponentProps<typeof DropdownMenu.Content> & { label?: string; size?: "m" | "s" }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        aria-label={label}
        align={align}
        sideOffset={0}
        data-slot="menu"
        className={cn(
          // Renders above the entire page: higher z-index than sheets (9), lower than toasts (11)
          "z-10 mt-sp-5 overflow-hidden rounded-md bg-white shadow-pop outline-none",
          size === "m"
            ? "w-[min(var(--menu-w),calc(100vw-var(--sp-8)*2))] animate-pop-in"
            : "w-menu-w-s",
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

const row =
  "flex min-h-btn-l w-full cursor-pointer items-center gap-sp-5 border-t border-soft px-sp-7 text-left text-ui outline-none select-none first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent [&>span]:flex-1 [&>svg]:flex-none [&_small]:text-ink3";

/** Menu item; danger renders in red. */
export function MenuItem({
  className,
  danger,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & { danger?: boolean }) {
  return (
    <DropdownMenu.Item
      data-slot="menu-item"
      className={cn(
        row,
        danger ? "text-danger [&>svg]:text-danger" : "[&>svg]:text-ink2",
        className,
      )}
      {...props}
    />
  );
}

/** Single-select option group (grouping, sorting): active item is bold with a trailing checkmark. */
export const MenuRadioGroup = DropdownMenu.RadioGroup;

export function MenuRadioItem({
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem>) {
  return (
    <DropdownMenu.RadioItem
      data-slot="menu-item"
      className={cn(row, "aria-checked:font-bold [&>svg]:text-ink2", className)}
      {...props}
    >
      {children}
      <DropdownMenu.ItemIndicator asChild>
        <Icon name="check" size={18} stroke={2.4} />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  );
}
