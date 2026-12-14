// Экран сферы (#5): шапка — ореол цвета сферы, светящийся значок, крупное название, ‹ › к соседним
// сферам по порядку, «что входит» серым; ниже — видение, активность и проекты сферы по годам.
// Editing a sphere is a sheet opened by "…", as with a project (owner decision of 2026-12-11).
// Design: see the sphere screen in docs/design-spec.md.
import { Link, useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Glow, Icon } from "~/components/icons/icon";
import { VisionText } from "~/components/projects/vision-text";
import { SphereActivity } from "~/components/spheres/sphere-activity";
import { SphereEdit, type SphereEditTarget } from "~/components/spheres/sphere-edit";
import { SphereProjects } from "~/components/spheres/sphere-projects";
import { Round } from "~/components/ui/button";
import { useCollection } from "~/data/use-data";
import { sphereNeighbors } from "~/lib/spheres";

export function SphereScreen({ sphereId }: { sphereId: string }) {
  const { data } = useCollection("spheres");
  const spheres = data ?? [];
  const navigate = useNavigate();
  const [edit, setEdit] = useState<SphereEditTarget>(null);

  const sphere = spheres.find((s) => s.id === sphereId && !s.deletedAt);

  const back = (
    <Round asChild aria-label="Назад">
      <Link to="/spheres">
        <Icon name="back" stroke={2} />
      </Link>
    </Round>
  );

  if (!sphere) {
    // Нет сферы (убрали / битый адрес) — шапка с «Назад», как у экрана проекта.
    return (
      <section aria-label="Сфера">
        <CloudNotice colls={["spheres"]} />
        <div data-slot="phead">
          {back}
          <span data-slot="phtitle" />
        </div>
      </section>
    );
  }

  const { prev, next } = sphereNeighbors(spheres, sphere.id);
  // Листание не копит историю: «Назад» с любой сферы — сразу в список.
  const go = (id: string) =>
    void navigate({ to: "/spheres/$sphereId", params: { sphereId: id }, replace: true });
  const openEdit = () => setEdit({ id: sphere.id });

  return (
    <section
      aria-label="Сфера"
      data-sphere-screen
      style={{ "--sc": sphere.color } as CSSProperties}
    >
      <CloudNotice colls={["spheres", "projects"]} />
      {/* sky и panel — опоры темы D (theme-d.css); в темах A–C обычные блоки */}
      <div data-slot="sky">
        <div data-slot="phead">
          {back}
          <span data-slot="phtitle" />
          <Round aria-label="Настройки сферы" onClick={openEdit}>
            <Icon name="more" size={20} />
          </Round>
        </div>

        <div data-slot="sphhead">
          <Glow color={sphere.color} icon={sphere.icon} size="xl" />
          <div data-slot="sphname">
            <Round
              aria-label={prev ? `Предыдущая сфера: ${prev.title}` : "Предыдущая сфера"}
              disabled={!prev}
              onClick={() => prev && go(prev.id)}
            >
              <Icon name="back" stroke={2} />
            </Round>
            <h1>{sphere.title.trim() || "Без названия"}</h1>
            <Round
              data-slot="sphnext"
              aria-label={next ? `Следующая сфера: ${next.title}` : "Следующая сфера"}
              disabled={!next}
              onClick={() => next && go(next.id)}
            >
              <Icon name="back" stroke={2} />
            </Round>
          </div>
          {sphere.includes.trim() ? <p data-slot="sphinc">{sphere.includes}</p> : null}
        </div>
      </div>

      <div data-slot="panel">
        {sphere.vision.trim() ? (
          <VisionText text={sphere.vision} onOpenSettings={openEdit} />
        ) : (
          <button type="button" data-slot="pjaddv" onClick={openEdit}>
            <Icon name="plus" size={18} stroke={2} />
            Добавить видение
          </button>
        )}

        <SphereActivity sphereId={sphere.id} />

        <SphereProjects sphereId={sphere.id} spheres={spheres} />
      </div>

      <SphereEdit
        target={edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
        spheres={spheres}
        onRemoved={() => void navigate({ to: "/spheres" })}
      />
    </section>
  );
}
