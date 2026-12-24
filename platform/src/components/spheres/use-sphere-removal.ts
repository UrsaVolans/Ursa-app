// "Remove sphere" from the list, the sphere screen and the form: at once, without a question, with
// "Undo" in the toast. Links stay in the database, so restoring brings everything back.
import { toast } from "~/components/ui/toast";
import { useCloud, useRecords, useRestoreSphere } from "~/data/use-data";

export function useSphereRemoval() {
  const { remove } = useRecords("spheres");
  const { save: saveSettings } = useRecords("settings");
  const restore = useRestoreSphere();
  const cloud = useCloud(["spheres", "settings"]);

  /** false, and the reason told, when nothing can be saved */
  return (sphere: { id: string; title: string }): boolean => {
    if (!cloud.ok) {
      toast(`Cloud offline (${cloud.reason}) — nothing saved`);
      return false;
    }
    // Whoever removes spheres has made the first choice: without any left, it is not offered again.
    saveSettings({ id: "main", spheresSetup: true });
    remove(sphere.id);
    toast(`${sphere.title.trim() || "Untitled"} removed (tasks & projects kept)`, {
      action: {
        label: "Undo",
        run: () => {
          restore(sphere.id);
          toast("Restored");
        },
      },
    });
    return true;
  };
}
