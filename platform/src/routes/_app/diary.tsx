import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { DiaryFeed } from "~/components/diary/diary-feed";
import { Icon } from "~/components/icons/icon";
import { YearStrip } from "~/components/projects/year-strip";
import { Round } from "~/components/ui/button";
import { collectionQuery, useCollection } from "~/data/use-data";
import { diaryYears } from "~/lib/diary";
import { currentYear } from "~/lib/projects";

// «Дневник» (#158): лента дней со свежим сверху, полоса годов как в «Проектах», запись дня и ♡.
export const Route = createFileRoute("/_app/diary")({
  staticData: { view: "diary" },
  loader: ({ context }) => context.queryClient.prefetchQuery(collectionQuery("diary")),
  component: Diary,
});

function Diary() {
  const { data } = useCollection("diary");
  const cy = currentYear();
  const [year, setYear] = useState(cy);
  const [motionNonce, setMotionNonce] = useState(0);

  const selectYear = (y: number, opts?: { pop?: boolean }) => {
    setYear(y);
    if (opts?.pop) setMotionNonce((n) => n + 1);
  };

  return (
    <section aria-label="Дневник">
      <CloudNotice colls={["diary"]} />
      <div data-slot="top">
        <h1>Дневник</h1>
        {year !== cy ? (
          <Round aria-label="Текущий год" onClick={() => selectYear(cy, { pop: true })}>
            <Icon name="undo" size={22} stroke={2} />
          </Round>
        ) : null}
      </div>
      <YearStrip
        selected={year}
        motionNonce={motionNonce}
        yearsHint={diaryYears(data ?? [])}
        onSelect={selectYear}
      />
      <DiaryFeed year={year} />
    </section>
  );
}
