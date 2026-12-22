// Sphere edit sheet (#sphereEd) — title, includes, vision (sphere screen, #5), color, icon,
// save / delete.
import { useId, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { IconPick } from "~/components/icons/icon-pick";
import type { PickIconName } from "~/components/icons/paths";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input, Textarea } from "~/components/ui/field";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import { newId } from "~/lib/id";
import { SPHERE_COLORS, liveSpheres, nextSphereColor } from "~/lib/spheres";
import { cn } from "~/lib/utils";

export type SphereEditTarget = { id: string } | "new" | null;

export function SphereEdit({
  target,
  onOpenChange,
  spheres,
  onRemoved,
}: {
  target: SphereEditTarget;
  onOpenChange: (open: boolean) => void;
  spheres: Row<"spheres">[];
  /** Sphere was deleted — navigate back from the sphere screen to the list (#5). */
  onRemoved?: () => void;
}) {
  const open = target !== null;
  const editing = target && target !== "new" ? spheres.find((s) => s.id === target.id) : null;
  // key resets fields on every open without setState inside an effect
  const formKey =
    target === null
      ? "closed"
      : target === "new"
        ? "new"
        : `${target.id}:${editing?.updatedAt?.getTime() ?? 0}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Sphere" : "New sphere"}>
      {open ? (
        <SphereEditForm
          key={formKey}
          editing={editing ?? null}
          spheres={spheres}
          onClose={() => onOpenChange(false)}
          onRemoved={onRemoved}
        />
      ) : null}
    </Sheet>
  );
}

function SphereEditForm({
  editing,
  spheres,
  onClose,
  onRemoved,
}: {
  editing: Row<"spheres"> | null;
  spheres: Row<"spheres">[];
  onClose: () => void;
  onRemoved?: () => void;
}) {
  const { save, remove } = useRecords("spheres");
  const { save: saveSettings } = useRecords("settings");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [includes, setIncludes] = useState(editing?.includes ?? "");
  const [vision, setVision] = useState(editing?.vision ?? "");
  const [color, setColor] = useState(editing?.color || nextSphereColor(spheres));
  const [icon, setIcon] = useState<PickIconName>(
    (editing?.icon as PickIconName | undefined) || "star",
  );
  const [iconPick, setIconPick] = useState(false);
  const nameId = useId();
  const incId = useId();
  const visionId = useId();

  // Auto-focus title for a new sphere — matches setTimeout 350 in the prototype
  const nameRef = (el: HTMLInputElement | null) => {
    if (el && !editing) {
      window.setTimeout(() => el.focus(), 350);
    }
  };

  const onSave = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      toast("Name required");
      document.getElementById(nameId)?.focus();
      return;
    }
    const live = liveSpheres(spheres);
    if (editing) {
      save({
        id: editing.id,
        title: trimmed,
        includes: includes.trim(),
        vision: vision.trim(),
        color,
        icon,
      });
      toast("Saved");
    } else {
      save({
        id: newId(),
        title: trimmed,
        includes: includes.trim(),
        color,
        icon,
        order: live.length + 1,
        vision: vision.trim(),
        archived: false,
      });
      toast("Sphere added 🌿");
      saveSettings({ id: "main", spheresSetup: true });
    }
    onClose();
  };

  const onDelete = async () => {
    if (!editing) return;
    onClose();
    const yes = await confirm({
      title: `Remove sphere “${editing.title}”?`,
      text: "The sphere will leave the list. Tasks and projects stay; they will simply lose this sphere. You can restore it from a backup or file.",
      yes: "Remove",
      danger: true,
    });
    if (!yes) return;
    remove(editing.id);
    toast("Sphere removed");
    onRemoved?.();
  };

  return (
    <>
      {/* Matches .label in the prototype: without display:block, vertical margins on inline
          labels have no effect and the label sits right against the input (#260). */}
      <label className="mt-sp-3 mb-sp-5 text-small text-ink2" htmlFor={nameId}>
        Name
      </label>
      <Input
        id={nameId}
        ref={nameRef}
        aria-label="Sphere name"
        maxLength={60}
        autoComplete="off"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <label className="mt-sp-3 mb-sp-5 text-small text-ink2" htmlFor={incId}>
        Includes
      </label>
      <Input
        id={incId}
        maxLength={120}
        autoComplete="off"
        placeholder="for example: hobbies, creativity, games"
        value={includes}
        onChange={(e) => setIncludes(e.target.value)}
      />
      <label className="mt-sp-3 mb-sp-5 text-small text-ink2" htmlFor={visionId}>
        Vision
      </label>
      <Textarea
        id={visionId}
        rows={3}
        placeholder="How you want this part of life to feel"
        value={vision}
        onChange={(e) => setVision(e.target.value)}
      />
      <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Color</p>
      <div className="grid w-fit grid-cols-5 gap-sp-5" role="radiogroup" aria-label="Color">
        {SPHERE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={`Color ${c}`}
            onClick={() => setColor(c)}
            className={cn("size-btn-m rounded-pill", c === color && "shadow-swatch")}
            style={{ background: c }}
          />
        ))}
      </div>
      <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Icon</p>
      {/* Full set of project icons in the same groups (#95) — shared picker sheet with projects */}
      <button
        type="button"
        data-slot="picbtn"
        aria-label="Choose icon"
        onClick={() => setIconPick(true)}
        className="mb-sp-3"
      >
        <PickIcon name={icon} size={26} />
        <span className="badge">
          <Icon name="editBadge" size={12} stroke={2} />
        </span>
      </button>
      <IconPick
        open={iconPick}
        onOpenChange={setIconPick}
        value={icon}
        onPick={setIcon}
        onCloseAll={onClose}
        title="Choose icon"
      />
      <div className="mt-sp-8 flex gap-sp-5">
        {editing ? (
          <Button variant="danger" onClick={onDelete}>
            Remove
          </Button>
        ) : null}
        <Button onClick={onSave}>Save</Button>
      </div>
    </>
  );
}
