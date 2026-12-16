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

// Diary (#158): newest-first day feed, year strip matching Projects, daily entry, and ♡.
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
    <section aria-label="Diary">
      <CloudNotice colls={["diary"]} />
      <div data-slot="sky">
        <div data-slot="top">
          <h1>Diary</h1>
          {year !== cy ? (
            <Round aria-label="Current year" onClick={() => selectYear(cy, { pop: true })}>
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
      </div>
      <div data-slot="panel">
        <DiaryFeed year={year} />
      </div>
    </section>
  );
}
