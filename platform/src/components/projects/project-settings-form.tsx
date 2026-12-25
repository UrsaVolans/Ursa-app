// "Project settings": the fields of an existing project. Stages, links and the explained status have
// places of their own, so "Save" leaves everything the form does not show untouched.
// Target: docs/design-reference.md, "Project settings". Look: styles/project-sheets.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useId, useRef, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { habitTint } from "~/components/habits/habit-tile";
import {
  CoverSquare,
  FormCalendar,
  FormLabel,
  PhotoPick,
  SphereChips,
} from "~/components/projects/project-form-parts";
import { confirm } from "~/components/ui/confirm";
import { GrowText, Input } from "~/components/ui/field";
import { LookCard } from "~/components/ui/look-card";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import type { ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { requestAutoshiftAgain } from "~/data/use-autoshift";
import { useRecords } from "~/data/use-data";
import { monthGrid } from "~/lib/calendar";
import { monthOf, today, type Day } from "~/lib/dates";
import { dayMonthYear } from "~/lib/format";
import { linkAutoTitle, linksInText } from "~/lib/links";
import {
  PROJECT_STATUSES,
  closedAtForStatus,
  currentYear,
  mainSphere,
  moveProjectYearPatch,
  projectAssignedYears,
  projectLatestYear,
  statusOf,
} from "~/lib/projects";
import { FALLBACK_COLOR } from "~/lib/spheres";
import { ICONS } from "./project-icons";

type Draft = {
  /** The record the changes were made on; a later one discards them */
  base: number;
  title: string;
  vision: string;
  note: string;
  icon: PickIconName;
  cover: string | null;
  sphereIds: string[];
  year: number;
  status: ProjectStatus;
  deadline: Day | null;
};

const drafts = new Map<string, Draft>();

export function ProjectSettingsForm({
  project,
  spheres,
  onClose,
  onDeleted,
}: {
  project: ProjectRow;
  spheres: Row<"spheres">[];
  onClose: () => void;
  /** Its screen has nothing to show any more */
  onDeleted?: () => void;
}) {
  const { saveAsync, remove } = useRecords("projects");
  const sheetSave = useSheetSave();
  const cy = currentYear();
  const base = project.updatedAt.getTime();
  const [form, setForm] = useState<Draft>(() => {
    const kept = drafts.get(project.id);
    if (kept?.base === base) return kept;
    return {
      base,
      title: project.title,
      vision: project.vision ?? "",
      note: project.obsidianNote ?? "",
      icon: (project.icon as PickIconName) || "star",
      cover: project.cover,
      sphereIds: (project.sphereIds ?? []).filter((id) => spheres.some((s) => s.id === id)),
      year: projectLatestYear(project, cy),
      status: statusOf(project),
      deadline: project.deadline,
    };
  });
  const change = (patch: Partial<Draft>) =>
    setForm((prev) => {
      const next = { ...prev, ...patch };
      drafts.set(project.id, next);
      return next;
    });

  const [look, setLook] = useState<"closed" | "open" | "all">("closed");
  const [list, setList] = useState<"year" | "status" | null>(null);
  const [calendar, setCalendar] = useState(false);
  const [rows, setRows] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useSheetGrow(body, [look, list, calendar && rows, !!form.cover].join());

  const nameId = useId();
  const visionId = useId();
  const noteId = useId();

  const years = [...new Set([cy - 2, cy - 1, cy, cy + 1, cy + 2, form.year])].sort((a, b) => a - b);
  // Boards the project stays on whatever year is picked (it was continued from them)
  const earlierYears = projectAssignedYears(project, cy).slice(0, -1);
  const noteLinks = linksInText(form.note);
  const color = mainSphere({ sphereIds: form.sphereIds }, spheres)?.color || FALLBACK_COLOR;

  const close = () => {
    drafts.delete(project.id);
    onClose();
  };

  const submit = async () => {
    const title = form.title.trim();
    if (!title) return;
    const patch = {
      id: project.id,
      title,
      vision: form.vision.trim(),
      icon: form.icon,
      cover: form.cover,
      sphereIds: form.sphereIds,
      ...moveProjectYearPatch(project, form.year, cy),
      deadline: form.deadline,
      status: form.status,
      closedAt: closedAtForStatus(form.status, project),
      ...(project.obsidianNote ? { obsidianNote: form.note.trim() } : {}),
    };
    if (!(await sheetSave.run(() => saveAsync(patch, { silent: true })))) return;
    if (form.status === "active" && statusOf(project) !== "active") requestAutoshiftAgain();
    close();
  };

  const onDelete = async () => {
    const yes = await confirm({
      title: "Delete project?",
      text: `${project.title.trim() || "Untitled"}\nIt leaves the list with its notes, links and stages. Its tasks stay, without a project.`,
      yes: "Delete project",
      danger: true,
    });
    if (!yes) return;
    close();
    remove(project.id);
    toast("Project deleted");
    onDeleted?.();
  };

  const select = (
    name: "year" | "status",
    label: string,
    value: string,
    options: { value: string; label: string }[],
    chosen: string,
    pick: (value: string) => void,
  ) => (
    <div>
      <FormLabel>{label}</FormLabel>
      <button
        type="button"
        data-slot="pf-select"
        aria-label={`${label} ${value}`}
        aria-expanded={list === name}
        onClick={() => setList((v) => (v === name ? null : name))}
      >
        <span>{value}</span>
        <Icon name="chevronDown" size={14} stroke={1.55} />
      </button>
      {list === name ? (
        <div data-slot="pf-options" role="group" aria-label={`${label} list`}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={o.value === chosen}
              onClick={() => {
                pick(o.value);
                setList(null);
              }}
            >
              {o.label}
              {o.value === chosen ? <Icon name="check" size={15} stroke={2.2} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <FormHead
        title="Project"
        onCancel={close}
        onSave={() => void submit()}
        disabled={!form.title.trim() || sheetSave.busy}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <div ref={body} data-slot="pf" data-settings="">
          <div data-slot="pf-head">
            <CoverSquare projectId={project.id} cover={form.cover} icon={form.icon} />
            <div data-slot="pf-headside">
              <div data-slot="pf-name">
                <button
                  type="button"
                  data-slot="pf-icon"
                  aria-label="Icon"
                  aria-expanded={look !== "closed"}
                  onClick={() => setLook((v) => (v === "closed" ? "open" : "closed"))}
                >
                  <PickIcon name={form.icon} size={20} stroke={1.55} />
                </button>
                <Input
                  id={nameId}
                  className="mb-0"
                  maxLength={80}
                  autoComplete="off"
                  aria-label="Project name"
                  placeholder="Project name"
                  value={form.title}
                  onChange={(e) => change({ title: e.target.value })}
                />
              </div>
              <div data-slot="pf-coveracts">
                <PhotoPick
                  slot="pf-link"
                  label={form.cover ? "Change cover" : "Choose photo"}
                  onPhoto={(cover) => change({ cover })}
                >
                  {form.cover ? "Change cover" : "Choose photo"}
                </PhotoPick>
                {form.cover ? (
                  <button
                    type="button"
                    data-slot="pf-quiet"
                    onClick={() => change({ cover: null })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          {look !== "closed" ? (
            <LookCard
              label="Icon"
              quick={ICONS}
              icon={form.icon}
              style={habitTint(color)}
              all={look === "all"}
              onIcon={(icon) => change({ icon })}
              onAll={() => setLook((v) => (v === "all" ? "open" : "all"))}
            />
          ) : null}

          <FormLabel htmlFor={visionId}>Vision</FormLabel>
          <GrowText
            id={visionId}
            className="pf-vision"
            placeholder="Why this project matters (optional)"
            maxLength={10_000}
            value={form.vision}
            onChange={(e) => change({ vision: e.target.value })}
          />

          <SphereChips
            spheres={spheres}
            chosen={form.sphereIds}
            onChange={(sphereIds) => change({ sphereIds })}
          />

          <div data-slot="pf-pair">
            <div>
              {select(
                "year",
                "Year",
                String(form.year),
                years.map((y) => ({ value: String(y), label: String(y) })),
                String(form.year),
                (year) => change({ year: Number(year) }),
              )}
              {earlierYears.length ? (
                <p data-slot="pf-also">Also in {earlierYears.join(", ")}</p>
              ) : null}
            </div>
            {select(
              "status",
              "Status",
              PROJECT_STATUSES[form.status].t,
              Object.entries(PROJECT_STATUSES).map(([value, s]) => ({ value, label: s.t })),
              form.status,
              (status) => change({ status: status as ProjectStatus }),
            )}
          </div>

          <button
            type="button"
            data-slot="pf-deadline"
            aria-expanded={calendar}
            onClick={() => {
              setRows(monthGrid(monthOf(form.deadline ?? today())).rows);
              setCalendar((v) => !v);
            }}
          >
            <b>Deadline</b>
            <span>{form.deadline ? dayMonthYear(form.deadline) : "None"}</span>
            <Icon name="back" size={14} stroke={1.55} className="rotate-180" />
          </button>
          {calendar ? (
            <>
              <FormCalendar
                value={form.deadline}
                start={today()}
                onPick={(deadline) => {
                  change({ deadline });
                  setCalendar(false);
                }}
                onRows={setRows}
              />
              {form.deadline ? (
                <button
                  type="button"
                  data-slot="pf-quiet"
                  data-wide=""
                  onClick={() => {
                    change({ deadline: null });
                    setCalendar(false);
                  }}
                >
                  Remove deadline
                </button>
              ) : null}
            </>
          ) : null}

          {/* Offered only where a note link is already saved, so it stays reachable */}
          {project.obsidianNote ? (
            <>
              <FormLabel htmlFor={noteId}>Note in Obsidian</FormLabel>
              <Input
                id={noteId}
                className="mb-0"
                maxLength={2048}
                autoComplete="off"
                placeholder="obsidian://open?file=Note"
                value={form.note}
                onChange={(e) => change({ note: e.target.value })}
              />
              {noteLinks.length ? (
                <div data-slot="pf-chips" data-after="">
                  {noteLinks.map((url) => (
                    <a
                      key={url.href}
                      data-slot="chip"
                      href={url.href}
                      title={url.href}
                      {...(url.protocol === "obsidian:"
                        ? { rel: "noopener" }
                        : { target: "_blank", rel: "noopener noreferrer" })}
                    >
                      {linkAutoTitle(url)}
                    </a>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          <button type="button" data-slot="pf-delete" onClick={() => void onDelete()}>
            Delete project
          </button>
        </div>
      </SheetBody>
    </>
  );
}
