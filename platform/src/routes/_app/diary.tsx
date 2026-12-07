import { createFileRoute } from "@tanstack/react-router";
import { Icon } from "~/components/icons/icon";
import { Card } from "~/components/ui/card";

// «Дневник» — место зарезервировано, как в прототипе (#v-diary).
export const Route = createFileRoute("/_app/diary")({
  staticData: { view: "diary" },
  component: Diary,
});

function Diary() {
  return (
    <section aria-label="Дневник">
      <div data-slot="top">
        <h1>Дневник</h1>
      </div>
      <Card className="mt-sp-8 px-sp-9 py-sp-10 text-center text-ink2">
        <Icon name="diary" size={40} stroke={1.5} className="mb-sp-5 inline-block text-ink3" />{" "}
        <strong className="text-body text-ink">Здесь будет дневник</strong>
        <p className="mt-sp-2 mb-0">Место зарезервировано — появится позже.</p>
      </Card>
    </section>
  );
}
