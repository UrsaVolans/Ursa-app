// First run of Spheres: choosing the first ones, and the quiet state after "Skip for now" or the
// removal of the last sphere. Target: docs/design-reference.md, "First run"; look:
// styles/sphere-sheets.css.
import { type CSSProperties, useState } from "react";
import { SphereMark } from "~/components/spheres/sphere-mark";
import { PickIcon } from "~/components/icons/icon";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/field";
import { toast } from "~/components/ui/toast";
import { useCloud, useRecords } from "~/data/use-data";
import { newId } from "~/lib/id";
import { addOwnArea, firstRunAreas, type SphereArea, SPHERE_COLORS } from "~/lib/spheres";

export function FirstRun({ onDone }: { onDone: () => void }) {
  const { save } = useRecords("spheres");
  const { save: saveSettings } = useRecords("settings");
  const cloud = useCloud(["spheres", "settings"]);
  const [areas, setAreas] = useState<SphereArea[]>(firstRunAreas);
  const [own, setOwn] = useState("");
  const chosen = areas.filter((a) => a.on);
  const n = chosen.length;

  const online = () => {
    if (!cloud.ok) toast(`Cloud offline (${cloud.reason}) — nothing saved`);
    return cloud.ok;
  };
  const add = () => {
    if (!own.trim()) return;
    setAreas((list) => addOwnArea(list, own));
    setOwn("");
  };
  const done = () => {
    saveSettings({ id: "main", spheresSetup: true });
    onDone();
  };
  const start = () => {
    if (!online()) return;
    chosen.forEach((a, i) =>
      save({
        id: newId(),
        title: a.title,
        icon: a.icon,
        color: a.color,
        includes: "",
        vision: "",
        order: i + 1,
        archived: false,
      }),
    );
    done();
  };

  return (
    <div data-slot="first-run">
      <div data-slot="fr-body">
        <h2>Where to start</h2>
        <p data-slot="fr-text">
          Pick only the areas that fit your life right now, or type your own. Nothing is
          preselected.
        </p>
        <div data-slot="fr-chips">
          {areas.map((a) => (
            <button
              key={a.title}
              type="button"
              aria-pressed={a.on}
              style={{ "--c": a.color } as CSSProperties}
              onClick={() =>
                setAreas((list) => list.map((x) => (x === a ? { ...x, on: !x.on } : x)))
              }
            >
              <PickIcon name={a.icon} size={17} stroke={1.75} />
              <span>{a.title}</span>
            </button>
          ))}
        </div>
        <form
          data-slot="fr-own"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input
            aria-label="Add your own sphere"
            placeholder="Add your own (e.g. Pets, Garden)"
            maxLength={60}
            autoComplete="off"
            value={own}
            onChange={(e) => setOwn(e.target.value)}
          />
          <Button type="submit" variant="ghost">
            Add
          </Button>
        </form>
        <p data-slot="fr-line" aria-live="polite">
          {n
            ? `${n} ${n === 1 ? "sphere" : "spheres"} selected — you can add more or rename anytime.`
            : "Tap any areas above or add your own."}
        </p>
      </div>
      <div data-slot="fr-foot">
        <button type="button" data-slot="fr-skip" onClick={() => online() && done()}>
          Skip for now
        </button>
        <Button disabled={!n} onClick={start}>
          {n ? `Start with ${n}` : "Choose at least one"}
        </Button>
      </div>
    </div>
  );
}

export function NoSpheres({ onChoose }: { onChoose: () => void }) {
  return (
    <div data-slot="no-spheres">
      <SphereMark icon="seedling" color={SPHERE_COLORS[1]} size={36} />
      <h2>No spheres yet</h2>
      <p>You can start using Today and Inbox right away, and add spheres whenever you like.</p>
      <Button onClick={onChoose}>Choose spheres</Button>
    </div>
  );
}
