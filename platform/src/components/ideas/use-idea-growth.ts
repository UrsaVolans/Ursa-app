// "→ Task" of an idea (#625): one tap makes a task in Inbox and leaves the idea under "Grown", in one
// write on the server; "Undo" returns both. "→ Project" is idea-project.tsx.
import { useQueryClient } from "@tanstack/react-query";
import { useTurn } from "~/components/today/turn-into";
import { collectionQuery, draftOf, useCollection } from "~/data/use-data";
import { today } from "~/lib/dates";
import { newId } from "~/lib/id";
import { quickTaskDraft } from "~/lib/quick-add";

/** The idea and its text as they stand on the screen. */
export type GrowingIdea = { id: string; text: string };

export function useIdeaGrowth(): (id: string) => Promise<boolean> {
  const qc = useQueryClient();
  const turn = useTurn();
  const tasks = useCollection("tasks").data ?? [];
  return async (id) => {
    // Read now: the text may have been saved a moment ago
    const idea = qc.getQueryData(collectionQuery("ideas").queryKey)?.find((i) => i.id === id);
    if (!idea) return false;
    const record = quickTaskDraft({ text: idea.text, id: newId(), tasks, day: today() });
    return turn(
      {
        kind: "idea",
        entry: { coll: "ideas", record: draftOf<"ideas">(idea) },
        knownUpdatedAt: idea.updatedAt,
      },
      { coll: "tasks", record },
      { message: "Task saved · Inbox" },
    );
  };
}
