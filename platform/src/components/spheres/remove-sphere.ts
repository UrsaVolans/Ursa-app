// Confirmation before removing a sphere, shared by the sphere sheet and the list row menu.
import { confirm } from "~/components/ui/confirm";

export const confirmRemoveSphere = (title: string) =>
  confirm({
    title: `Remove sphere “${title}”?`,
    text: "The sphere will leave the list. Tasks and projects stay; they will simply lose this sphere. You can restore it from a backup or file.",
    yes: "Remove",
    danger: true,
  });
