// Sphere form: a new sphere and an existing one, with the card of the list as it will look. Target:
// docs/design-reference.md, "Sphere form"; look: styles/sphere-sheets.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useEffect, useId, useRef, useState } from "react";
import { sphereIcon, SPHERE_ICON_ALIASES } from "~/components/icons/sphere-icon";
import { ICON_GROUPS, type PickIconName, SPHERE_PICTOGRAMS } from "~/components/icons/paths";
import { SphereMark } from "~/components/spheres/sphere-mark";
import { useSphereRemoval } from "~/components/spheres/use-sphere-removal";
import { habitTint } from "~/components/habits/habit-tile";
import { LookColors } from "~/components/today/habit-sheet-look";
import { Input, Textarea } from "~/components/ui/field";
import { LookCard } from "~/components/ui/look-card";
import { FormHead, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import { newId } from "~/lib/id";
import {
  lastSphereOrder,
  nextSphereColor,
  SPHERE_DEFAULT_ICON,
  sphereContextLine,
} from "~/lib/spheres";

export type SphereFormTarget = { id: string; at?: "vision" } | "new" | null;

const PICTOGRAMS = Object.keys(SPHERE_PICTOGRAMS) as PickIconName[];
const QUICK: readonly PickIconName[] = [
  "pulse",
  "house",
  "family",
  "rings",
  "briefcase",
  "coins",
  "fourRays",
  "seedling",
  "crescent",
  "paperPlane",
  "book",
  "paw",
];
// The pictograms come first; an old key that is drawn as one of them is not offered again
const GROUPS: typeof ICON_GROUPS = [
  ["Spheres", PICTOGRAMS],
  ...ICON_GROUPS.map(
    ([group, keys]) => [group, keys.filter((k) => !Object.hasOwn(SPHERE_ICON_ALIASES, k))] as const,
  ),
];

type FormProps = {
  spheres: Row<"spheres">[];
  projects: ProjectRow[];
  onOpenChange: (open: boolean) => void;
  /** The sphere screen goes back to the list */
  onRemoved?: () => void;
};

export function SphereForm({ target, ...props }: FormProps & { target: SphereFormTarget }) {
  // What was open stays in the sheet while it slides away
  const [shown, setShown] = useState<{ target: SphereFormTarget; n: number }>({ target, n: 0 });
  const [wasOpen, setWasOpen] = useState(target !== null);
  if (wasOpen !== (target !== null)) {
    setWasOpen(target !== null);
    if (target !== null) setShown({ target, n: shown.n + 1 });
  }
  const at = shown.target;
  const editing =
    at && at !== "new" ? props.spheres.find((s) => s.id === at.id && !s.deletedAt) : undefined;

  return (
    <SheetFrame
      open={target !== null}
      onOpenChange={props.onOpenChange}
      split
      className="max-h-sheet-task"
    >
      {at && (at === "new" || editing) ? (
        <Form
          key={shown.n}
          editing={editing ?? null}
          atVision={at !== "new" && at.at === "vision"}
          {...props}
        />
      ) : null}
    </SheetFrame>
  );
}

function Form({
  editing,
  atVision,
  spheres,
  projects,
  onOpenChange,
  onRemoved,
}: FormProps & { editing: Row<"spheres"> | null; atVision: boolean }) {
  const { saveAsync } = useRecords("spheres");
  const { save: saveSettings } = useRecords("settings");
  const removeSphere = useSphereRemoval();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [includes, setIncludes] = useState(editing?.includes ?? "");
  const [vision, setVision] = useState(editing?.vision ?? "");
  const [color, setColor] = useState(() => editing?.color || nextSphereColor(spheres));
  /** Until an icon is tapped the stored one is kept as it is */
  const [picked, setPicked] = useState<PickIconName | null>(null);
  const [look, setLook] = useState(!editing);
  const [all, setAll] = useState(false);
  const nameId = useId();
  const includesId = useId();
  const visionId = useId();
  const body = useRef<HTMLDivElement>(null);
  useSheetGrow(body, `${look}:${all}`);

  const icon = picked ?? sphereIcon(editing?.icon || SPHERE_DEFAULT_ICON);
  const context = sphereContextLine({ id: editing?.id ?? "", includes }, projects);
  const active = sphereContextLine({ id: editing?.id ?? "" }, projects);
  const hint = includes.trim()
    ? "Your personal line always wins — project changes never overwrite it."
    : editing && active
      ? `Empty — card automatically shows active projects (${active}).`
      : "Optional. Leave empty to show active projects automatically when added.";

  // Once, when the form opens: a ref callback would run on every render and take the focus back
  const nameRef = useRef<HTMLInputElement>(null);
  const visionRef = useRef<HTMLTextAreaElement>(null);
  const [focus] = useState(() => (atVision ? "vision" : editing ? null : "name"));
  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => {
      const el = focus === "name" ? nameRef.current : visionRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 350);
    return () => window.clearTimeout(t);
  }, [focus]);

  const sheetSave = useSheetSave();
  const [madeId] = useState(newId);
  const onSave = async () => {
    const name = title.trim();
    if (!name) return;
    const values = { title: name, includes: includes.trim(), vision: vision.trim(), color };
    if (editing) {
      const patch = { id: editing.id, ...values, icon: picked ?? editing.icon };
      if (!(await sheetSave.run(() => saveAsync(patch, { silent: true })))) return;
      toast("Sphere saved");
    } else {
      const patch = {
        id: madeId,
        ...values,
        icon,
        order: lastSphereOrder(spheres),
        archived: false,
      };
      if (!(await sheetSave.run(() => saveAsync(patch, { silent: true })))) return;
      saveSettings({ id: "main", spheresSetup: true });
      toast("Sphere added");
    }
    onOpenChange(false);
  };

  return (
    <>
      <FormHead
        title={editing ? "Edit sphere" : "New sphere"}
        onSave={() => void onSave()}
        disabled={!title.trim() || sheetSave.busy}
      />
      <SheetBody ref={body} data-sphere-form="">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <p data-slot="sf-label">Card preview</p>
        <div data-slot="sf-preview">
          <SphereMark icon={icon} color={color} />
          <span>
            <b data-empty={title.trim() ? undefined : ""}>{title.trim() || "Untitled sphere"}</b>
            <small data-empty={context ? undefined : ""}>
              {context || "Shown with name alone"}
            </small>
          </span>
        </div>
        <div data-slot="sf-name">
          <button
            type="button"
            data-slot="sf-icon"
            aria-label="Icon and color"
            aria-expanded={look}
            onClick={() => setLook((v) => !v)}
          >
            <SphereMark icon={icon} color={color} size={27} />
          </button>
          <Input
            ref={nameRef}
            id={nameId}
            aria-label="Sphere name"
            placeholder="Sphere name"
            maxLength={60}
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        {look ? (
          <LookCard
            label="Icons and colors"
            quick={QUICK}
            groups={GROUPS}
            icon={icon}
            style={habitTint(color)}
            all={all}
            onIcon={setPicked}
            onAll={() => setAll((v) => !v)}
          >
            <LookColors color={color} onColor={setColor} />
          </LookCard>
        ) : null}
        <label data-slot="sf-label" htmlFor={includesId}>
          Personal context
        </label>
        <Input
          id={includesId}
          maxLength={120}
          autoComplete="off"
          placeholder="e.g. Repairs · Everyday routines"
          value={includes}
          onChange={(e) => setIncludes(e.target.value)}
        />
        <p data-slot="sf-hint">{hint}</p>
        <label data-slot="sf-label" htmlFor={visionId}>
          Vision (optional)
        </label>
        <Textarea
          ref={visionRef}
          id={visionId}
          data-sf-vision=""
          placeholder="How you want this part of life to feel"
          value={vision}
          onChange={(e) => setVision(e.target.value)}
        />
        {editing ? (
          <button
            type="button"
            data-slot="sf-remove"
            onClick={() => {
              if (!removeSphere(editing)) return;
              onOpenChange(false);
              onRemoved?.();
            }}
          >
            Remove sphere
          </button>
        ) : null}
      </SheetBody>
    </>
  );
}
