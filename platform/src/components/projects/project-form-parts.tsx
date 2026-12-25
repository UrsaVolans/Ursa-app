// Parts shared by "New project" and "Project settings": the cover square, the photo picker, the
// sphere chips and the small label of a field. Look: styles/project-sheets.css.
import { type ComponentProps, type ReactNode, useEffect, useRef } from "react";
import { PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { MonthPicker } from "~/components/today/month-picker";
import { Chip } from "~/components/ui/chip";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { shrinkCover } from "~/lib/cover";
import { plateOf } from "~/lib/project-plate";
import { okCover } from "~/lib/projects";
import { liveSpheres } from "~/lib/spheres";

/** The photo, or the plate of the project with its icon. */
export function CoverSquare({
  projectId,
  cover,
  icon,
}: {
  projectId: string;
  cover: string | null;
  icon: PickIconName;
}) {
  const photo = okCover(cover) ? cover : null;
  return (
    <span
      data-slot="pf-cover"
      aria-hidden="true"
      {...(photo ? {} : { "data-plate": plateOf(projectId) })}
    >
      {photo ? <img src={photo} alt="" /> : <PickIcon name={icon} size={26} stroke={1.45} />}
    </span>
  );
}

/** A file chosen as the cover, made small; the children are what is seen of the control. */
export function PhotoPick({
  label,
  slot,
  onPhoto,
  children,
}: {
  label: string;
  slot: string;
  onPhoto: (cover: string) => void;
  children: ReactNode;
}) {
  const read = async (file: File | undefined) => {
    if (!file) return;
    try {
      onPhoto(await shrinkCover(file));
    } catch (error) {
      console.error("Project cover:", error instanceof Error ? error.message : "read");
      toast("Could not read image");
    }
  };
  return (
    <label data-slot={slot}>
      {children}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void read(file);
        }}
      />
    </label>
  );
}

/** The calendar opens under its field; what is below the edge of the sheet is scrolled into view. */
export function FormCalendar(props: ComponentProps<typeof MonthPicker>) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const body = el?.closest<HTMLElement>('[data-slot="sheet-body"]');
    if (!el || !body) return;
    const hidden = el.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hidden > 0) body.scrollBy({ top: hidden, behavior: calm ? "auto" : "smooth" });
  }, []);
  return (
    <div ref={box}>
      <MonthPicker {...props} />
    </div>
  );
}

export function FormLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return htmlFor ? (
    <label data-slot="pf-label" htmlFor={htmlFor}>
      {children}
    </label>
  ) : (
    <p data-slot="pf-label">{children}</p>
  );
}

export function SphereChips({
  spheres,
  chosen,
  onChange,
}: {
  spheres: Row<"spheres">[];
  chosen: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const live = liveSpheres(spheres);
  if (!live.length) return null;
  return (
    <div role="group" aria-label="Spheres">
      <FormLabel>Spheres</FormLabel>
      <div data-slot="pf-chips">
        {live.map((s) => (
          <Chip
            key={s.id}
            on={chosen.includes(s.id)}
            color={s.color}
            onClick={() =>
              onChange(chosen.includes(s.id) ? chosen.filter((x) => x !== s.id) : [...chosen, s.id])
            }
          >
            {s.title}
          </Chip>
        ))}
      </div>
    </div>
  );
}
