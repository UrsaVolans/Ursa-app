// Notes of one project: the list, saving, deleting with "Undo". Notes are not a collection.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "~/components/ui/toast";
import {
  deleteProjectNoteFn,
  listProjectNotesFn,
  restoreProjectNoteFn,
  saveProjectNoteFn,
} from "~/data/project-note-fns";
import { CONFLICT_TEXT, RELOAD_MS, toastNotSaved } from "~/data/use-data";
import { sortProjectNotes, type ProjectNote, type ProjectNoteDraft } from "~/lib/project-notes";

export type SaveNoteInput = {
  note: ProjectNoteDraft;
  knownUpdatedAt: Date | null;
  newPhotos: { id: string; data: string }[];
};

export function useProjectNotes(projectId: string) {
  const queryKey = ["project-notes", projectId] as const;
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      listProjectNotesFn({
        data: { projectId },
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      }),
    staleTime: RELOAD_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const queryClient = useQueryClient();
  const notes = useMemo(
    () => sortProjectNotes(query.data ?? [], projectId),
    [query.data, projectId],
  );

  const put = (record: ProjectNote) =>
    queryClient.setQueryData<ProjectNote[]>(queryKey, (rows) =>
      sortProjectNotes([...(rows ?? []).filter((r) => r.id !== record.id), record], projectId),
    );

  /** false: nothing was saved; caller may show an inline failed-save strip when `silent` is true. */
  const save = async (input: SaveNoteInput, opts?: { silent?: boolean }): Promise<boolean> => {
    try {
      const result = await saveProjectNoteFn({ data: input });
      if (result.ok) {
        put(result.record);
        return true;
      }
      if (result.code === "conflict") {
        put(result.record);
        toast(CONFLICT_TEXT);
      } else if (!opts?.silent) toastNotSaved("note");
    } catch (error) {
      console.error("Project note:", error);
      if (!opts?.silent) toastNotSaved("note");
    }
    return false;
  };

  const restore = async (id: string, knownUpdatedAt: Date) => {
    try {
      const result = await restoreProjectNoteFn({ data: { id, knownUpdatedAt } });
      if (result.ok) return put(result.record);
    } catch (error) {
      console.error("Project note:", error);
    }
    toast("Could not restore note");
  };

  const remove = async (note: ProjectNote): Promise<boolean> => {
    try {
      const result = await deleteProjectNoteFn({
        data: { id: note.id, knownUpdatedAt: note.updatedAt },
      });
      if (result.ok) {
        put(result.record);
        toast("Note deleted", {
          action: { label: "Undo", run: () => void restore(note.id, result.record.updatedAt) },
        });
        return true;
      }
      if (result.code === "conflict" && result.record) {
        put(result.record);
        toast(CONFLICT_TEXT);
      } else toast("Could not delete note");
    } catch (error) {
      console.error("Project note:", error);
      toast("Could not delete note");
    }
    return false;
  };

  return { notes, isPending: query.isPending, failed: query.isError && !query.data, save, remove };
}
