// Notice: a dark card in the list with a line about the state of the screen, e.g. "No connection".
// Icon in the attention color, title, caption, and an optional action on the right.
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
import { cn } from "~/lib/utils";

export function Notice({
  className,
  role = "status",
  icon,
  title,
  text,
  action,
  ...props
}: Omit<ComponentProps<"div">, "title" | "children"> & {
  icon?: UiIconName;
  title: ReactNode;
  text?: ReactNode;
  action?: { label: string; run: () => void };
}) {
  return (
    <div
      data-slot="notice"
      role={role}
      className={cn(
        "mb-sp-7 flex min-h-notice-h items-center gap-sp-6 rounded-card px-sp-7 py-sp-5",
        className,
      )}
      {...props}
    >
      {icon ? <Icon name={icon} size={20} className="flex-none text-danger" /> : null}
      <div className="flex-1">
        <div className="text-body leading-[1.3]">{title}</div>
        {text ? <div className="text-small leading-[1.4] text-ink2">{text}</div> : null}
      </div>
      {action ? (
        <button
          type="button"
          data-slot="notice-action"
          className="h-btn-m flex-none text-body font-medium text-accent"
          onClick={action.run}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
