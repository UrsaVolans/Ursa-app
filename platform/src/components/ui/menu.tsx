// Small menu: "···" actions, grouping, and sorting.
// Built on Radix DropdownMenu like shadcn/ui; closes on outside tap or Escape while keeping
// the underlying page interactive (modal={false}), matching the prototype:
//   <Menu>
//     <MenuTrigger asChild><Round aria-label="Grouping">…</Round></MenuTrigger>
//     <MenuContent label="Task grouping">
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
 * 254 px wide, sp-1 below its button. Opened inside a sheet it darkens the sheet under it
 * (parts.css); on a page nothing is darkened.
 */
export function MenuContent({
  className,
  label,
  align = "end",
  ...props
}: ComponentProps<typeof DropdownMenu.Content> & { label?: string }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        aria-label={label}
        align={align}
        sideOffset={0}
        data-slot="menu"
        className={cn(
          // Renders above the entire page: higher z-index than sheets (9), lower than toasts (11)
          "z-10 mt-sp-1 w-menu-w animate-menu-in overflow-hidden rounded-menu py-sp-2 outline-none",
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

const row =
  "flex min-h-menu-row-h w-full cursor-pointer items-center gap-sp-6 px-menu-row-px py-sp-3 text-left text-act outline-none select-none data-disabled:opacity-[0.34] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent [&>span]:flex-1 [&>svg]:size-menu-ic [&>svg]:flex-none [&_small]:text-small [&_small]:text-ink3 [&>span>small]:block";

/** Menu item; a caption goes into <small> inside the text. danger: attention color, a rule above. */
export function MenuItem({
  className,
  danger,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & { danger?: boolean }) {
  return (
    <DropdownMenu.Item
      data-slot="menu-item"
      {...(danger ? { "data-danger": "" } : {})}
      className={cn(
        row,
        danger ? "text-danger [&>svg]:text-danger" : "[&>svg]:text-ink2",
        className,
      )}
      {...props}
    />
  );
}

/** Single-select option group (grouping, sorting): the active one has a trailing checkmark. */
export const MenuRadioGroup = DropdownMenu.RadioGroup;

export function MenuRadioItem({
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem>) {
  return (
    <DropdownMenu.RadioItem
      data-slot="menu-item"
      className={cn(row, "aria-checked:font-medium [&>svg]:text-ink2", className)}
      {...props}
    >
      {children}
      <DropdownMenu.ItemIndicator asChild>
        <Icon name="check" size={18} stroke={2.4} />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  );
}
