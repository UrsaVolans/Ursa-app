// Project settings sheet (#projEd) — prototype openProjEd / paintPe.
// Milestones are edited in their dedicated MilestoneSheet on ProjectScreen (study 155 B / #611).
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import { IconPick } from "~/components/icons/icon-pick";
import type { PickIconName } from "~/components/icons/paths";
import { ProjectLinksEditor, linksCopy } from "~/components/projects/project-links";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Input, Textarea } from "~/components/ui/field";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { ProjectLink, ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import { shrinkCover } from "~/lib/cover";
import { newId } from "~/lib/id";
import { linkAutoTitle, linksInText } from "~/lib/links";
import {
  PROJECT_STATUSES,
  closedAtForStatus,
  currentYear,
  defaultDeadline,
  formatDeadlineChip,
  liveProjects,
  moveProjectYearPatch,
  okCover,
  projectAssignedYears,
  projectLatestYear,
  statusOf,
} from "~/lib/projects";
import { liveSpheres } from "~/lib/spheres";
import { cn } from "~/lib/utils";

export type ProjectEditTarget = { id: string } | "new" | null;

export function ProjectEdit({
  target,
  onOpenChange,
  projects,
  spheres,
  defaultYear,
  onSavedYear,
  defaultSphereIds,
}: {
  target: ProjectEditTarget;
  onOpenChange: (open: boolean) => void;
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  defaultYear: number;
  onSavedYear?: (year: number) => void;
  /** Initial spheres when creating a project from "+" on the sphere screen (#5). */
  defaultSphereIds?: string[];
}) {
  const open = target !== null;
  const editing = target && target !== "new" ? projects.find((p) => p.id === target.id) : null;
  const formKey =
    target === null
      ? "closed"
      : target === "new"
        ? `new:${defaultYear}`
        : `${target.id}:${editing?.updatedAt?.getTime() ?? 0}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Project" : "New project"}>
      {open ? (
        <ProjectEditForm
          key={formKey}
          editing={editing ?? null}
          projects={projects}
          spheres={spheres}
          defaultYear={defaultYear}
          onClose={() => onOpenChange(false)}
          onSavedYear={onSavedYear}
          defaultSphereIds={defaultSphereIds}
        />
      ) : null}
    </Sheet>
  );
}

function ProjectEditForm({
  editing,
  projects,
  spheres,
  defaultYear,
  onClose,
  onSavedYear,
  defaultSphereIds,
}: {
  editing: ProjectRow | null;
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  defaultYear: number;
  onClose: () => void;
  onSavedYear?: (year: number) => void;
  defaultSphereIds?: string[];
}) {
  const { save, saveAsync, remove } = useRecords("projects");
  const milestones = useRecords("milestones");
  const cy = currentYear();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [vision, setVision] = useState(editing?.vision ?? "");
  const [note, setNote] = useState(editing?.obsidianNote ?? "");
  const [icon, setIcon] = useState<PickIconName>(
    (editing?.icon as PickIconName | undefined) || "star",
  );
  const [cover, setCover] = useState<string | null>(editing?.cover ?? null);
  const [sphereIds, setSphereIds] = useState<Set<string>>(
    () =>
      new Set(
        (editing?.sphereIds ?? defaultSphereIds ?? []).filter((id) =>
          spheres.some((s) => s.id === id),
        ),
      ),
  );
  const [links, setLinks] = useState<ProjectLink[]>(() => linksCopy(editing?.links));
  const [year, setYear] = useState(editing ? projectLatestYear(editing, cy) : defaultYear || cy);
  const [deadline, setDeadline] = useState<string | null>(editing?.deadline ?? null);
  const [status, setStatus] = useState<ProjectStatus>(editing ? statusOf(editing) : "active");
  const [iconPick, setIconPick] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(Boolean(editing));
  const [stagesOpen, setStagesOpen] = useState(false);
  const [stages, setStages] = useState<string[]>([]);
  const [stageDraft, setStageDraft] = useState("");
  const createStatuses: ProjectStatus[] = ["active", "frozen"];
  const visibleStatuses: ProjectStatus[] = editing
    ? (Object.keys(PROJECT_STATUSES) as ProjectStatus[])
    : createStatuses;
  const nameId = useId();
  const visionId = useId();
  const noteId = useId();

  // Once, when the form opens: a ref callback would run on every render and take the focus back
  const nameRef = useRef<HTMLInputElement>(null);
  const isNew = !editing;
  useEffect(() => {
    if (!isNew) return;
    const t = window.setTimeout(() => nameRef.current?.focus(), 350);
    return () => window.clearTimeout(t);
  }, [isNew]);

  const yearOptions = useMemo(() => {
    const set = new Set([cy - 2, cy - 1, cy, cy + 1, cy + 2, year]);
    return [...set].sort((a, b) => a - b);
  }, [cy, year]);

  // Boards the project stays on whatever year is picked (it was continued from them)
  const earlierYears = editing ? projectAssignedYears(editing, cy).slice(0, -1) : [];
  const noteLinks = linksInText(note);

  const addStage = () => {
    const stage = stageDraft.trim();
    if (!stage) return;
    setStages((list) => [...list, stage]);
    setStageDraft("");
  };

  const createProject = async (id: string, record: Omit<Parameters<typeof save>[0], "id">) => {
    // Text left in the field counts too: nobody should lose a stage for not pressing Add
    const titles = [...stages, stageDraft.trim()].filter(Boolean);
    // Stages refer to the project, so they wait until the server has it
    if (!(await saveAsync({ ...record, id }))) return;
    titles.forEach((stage, i) =>
      milestones.save({ id: newId(), projectId: id, title: stage, order: i + 1, achieved: null }),
    );
  };

  const onSave = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      toast("Name required");
      document.getElementById(nameId)?.focus();
      return;
    }
    const live = liveProjects(projects);
    const nextStatus = status;
    const closedAt = closedAtForStatus(nextStatus, editing ?? undefined);

    if (editing) {
      save({
        id: editing.id,
        title: trimmed,
        vision: vision.trim(),
        icon,
        cover: cover || null,
        sphereIds: [...sphereIds],
        ...moveProjectYearPatch(editing, year, cy),
        deadline: deadline || null,
        status: nextStatus,
        links: links.map((l) => ({ url: l.url, title: l.title })),
        obsidianNote: note.trim(),
        closedAt,
      });
      toast("Saved");
    } else {
      const order = 1 + Math.max(0, ...live.map((p) => p.order || 0));
      void createProject(newId(), {
        title: trimmed,
        vision: vision.trim(),
        icon,
        cover: cover || null,
        sphereIds: [...sphereIds],
        year,
        deadline: deadline || null,
        status: nextStatus,
        links: links.map((l) => ({ url: l.url, title: l.title })),
        obsidianNote: note.trim(),
        order,
        nextTaskId: null,
        closedAt,
      });
      toast("Project added");
    }
    onSavedYear?.(year);
    onClose();
  };

  const onDelete = async () => {
    if (!editing) return;
    onClose();
    const yes = await confirm({
      title: `Delete “${editing.title || ""}”?`,
      text: "The project will leave the list. Tasks stay, but without this project. You can restore from a backup or file.",
      yes: "Delete",
      danger: true,
    });
    if (!yes) return;
    remove(editing.id);
    toast("Project deleted");
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setCover(await shrinkCover(file));
    } catch (err) {
      console.error(err);
      toast("Could not read image");
    }
  };

  return (
    <>
      <div data-slot="perow">
        <button
          type="button"
          data-slot="picbtn"
          aria-label="Pick icon"
          onClick={() => setIconPick(true)}
        >
          <PickIcon name={icon} size={26} />
          <span className="badge">
            <Icon name="editBadge" size={12} stroke={2} />
          </span>
        </button>
        <Input
          id={nameId}
          ref={nameRef}
          maxLength={80}
          autoComplete="off"
          placeholder="Project name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      {editing ? (
        <>
          <p className="mt-sp-7 mb-sp-5 text-small text-ink2">Links</p>
          <ProjectLinksEditor links={links} onChange={setLinks} />
        </>
      ) : null}

      <label className="mt-sp-7 mb-sp-5 block text-small text-ink2" htmlFor={visionId}>
        Vision
      </label>
      <Textarea
        id={visionId}
        rows={3}
        placeholder="Why this project exists and what success looks like"
        value={vision}
        onChange={(e) => setVision(e.target.value)}
      />

      {!editing ? (
        <div data-slot="new-stages" className="mt-sp-7">
          <button
            type="button"
            data-slot="toggle"
            aria-expanded={stagesOpen}
            onClick={() => setStagesOpen((o) => !o)}
          >
            <span>
              + Add stages
              <small>Optional steps of the project Path</small>
            </span>
            <Icon
              name={stagesOpen ? "chevronUp" : "chevronDown"}
              size={16}
              stroke={2}
              className="text-ink3"
            />
          </button>
          {stagesOpen ? (
            <div className="mt-sp-5 flex flex-col gap-sp-5">
              {stages.length ? (
                <ol className="m-0 flex list-none flex-col gap-sp-3 p-0">
                  {stages.map((stage, i) => (
                    <li key={`${i}:${stage}`} className="flex items-center gap-sp-4 text-body">
                      <span className="text-ink3">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{stage}</span>
                      <button
                        type="button"
                        data-slot="icbtn"
                        aria-label={`Remove stage ${stage}`}
                        onClick={() => setStages((list) => list.filter((_, j) => j !== i))}
                      >
                        <Icon name="trash" size={18} stroke={1.8} />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : null}
              <div className="flex items-center gap-sp-4">
                <Input
                  aria-label="Stage name"
                  placeholder="Stage name"
                  autoComplete="off"
                  maxLength={200}
                  className="mb-0 flex-1"
                  value={stageDraft}
                  onChange={(e) => setStageDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addStage();
                  }}
                />
                <Button variant="ghost" disabled={!stageDraft.trim()} onClick={addStage}>
                  Add
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="mt-sp-7 mb-sp-5 text-small text-ink2">Cover</p>
      <div
        data-slot="pcover"
        className={cn(okCover(cover) && "has")}
        style={okCover(cover) ? { backgroundImage: `url("${cover}")` } : undefined}
      >
        <span>No image — sphere color will be used</span>
      </div>
      <div data-slot="coveract">
        <label data-slot="icbtn" title="Upload photo">
          <Icon name="upload" size={21} stroke={1.8} />
          <input
            type="file"
            accept="image/*"
            aria-label="Upload photo"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void onFile(f);
            }}
          />
        </label>
        {cover ? (
          <button
            type="button"
            data-slot="icbtn"
            aria-label="Remove cover"
            title="Remove cover"
            onClick={() => setCover(null)}
          >
            <Icon name="trash" size={21} stroke={1.8} />
          </button>
        ) : null}
      </div>

      <p className="mt-sp-7 mb-sp-5 text-small text-ink2">Spheres</p>
      <div data-slot="chips">
        {liveSpheres(spheres).map((sp) => (
          <button
            key={sp.id}
            type="button"
            data-slot="chip"
            aria-pressed={sphereIds.has(sp.id)}
            onClick={() => {
              setSphereIds((prev) => {
                const next = new Set(prev);
                if (next.has(sp.id)) next.delete(sp.id);
                else next.add(sp.id);
                return next;
              });
            }}
          >
            <i style={{ background: sp.color }} />
            {sp.title}
          </button>
        ))}
      </div>

      <p className="mt-sp-7 mb-sp-5 text-small text-ink2">
        {editing ? "Year and deadline" : "Year"}
      </p>
      <div data-slot="chips">
        <label data-slot="chip" className="relative overflow-hidden">
          <span>{year}</span> ▾
          <select
            aria-label="Year"
            className="absolute inset-0 opacity-0"
            value={year}
            onChange={(e) => setYear(+e.target.value || cy)}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        {editing ? (
          <div data-slot="dlchip" className={cn(deadline && "on")}>
            <button
              type="button"
              role="switch"
              aria-checked={!!deadline}
              onClick={() => setDeadline((d) => (d ? null : defaultDeadline()))}
            >
              Deadline
              <i data-slot="sw-sm" aria-hidden="true" />
            </button>
            {deadline ? (
              <label data-slot="dldate">
                <span>{formatDeadlineChip(deadline)}</span>
                <input
                  type="date"
                  aria-label="Deadline date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value || null)}
                />
              </label>
            ) : null}
          </div>
        ) : null}
      </div>
      {earlierYears.length ? (
        <p className="mt-sp-3 mb-0 text-small text-ink3">Also in {earlierYears.join(", ")}</p>
      ) : null}

      <p className="mt-sp-7 mb-sp-5 text-small text-ink2">Status</p>
      <div data-slot="stlist" role="radiogroup" aria-label="Status">
        {visibleStatuses.map((k) => {
          const v = PROJECT_STATUSES[k];
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-pressed={status === k}
              aria-checked={status === k}
              onClick={() => setStatus(k)}
            >
              <Icon name={v.icon} size={17} stroke={2} />
              {v.t}
            </button>
          );
        })}
      </div>

      {!editing ? (
        <div className="mt-sp-7">
          <button
            type="button"
            data-slot="toggle"
            aria-expanded={extrasOpen}
            onClick={() => setExtrasOpen((o) => !o)}
          >
            <span>
              Deadline & links
              <small>Optional target date and web links</small>
            </span>
            <Icon
              name={extrasOpen ? "chevronUp" : "chevronDown"}
              size={16}
              stroke={2}
              className="text-ink3"
            />
          </button>
          {extrasOpen ? (
            <div className="mt-sp-5 flex flex-col gap-sp-5">
              <div data-slot="chips">
                <div data-slot="dlchip" className={cn(deadline && "on")}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!deadline}
                    onClick={() => setDeadline((d) => (d ? null : defaultDeadline()))}
                  >
                    Deadline
                    <i data-slot="sw-sm" aria-hidden="true" />
                  </button>
                  {deadline ? (
                    <label data-slot="dldate">
                      <span>{formatDeadlineChip(deadline)}</span>
                      <input
                        type="date"
                        aria-label="Deadline date"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value || null)}
                      />
                    </label>
                  ) : null}
                </div>
              </div>
              <ProjectLinksEditor links={links} onChange={setLinks} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Offered only where a note link is already saved, so it stays reachable */}
      {editing?.obsidianNote ? (
        <>
          <label className="mt-sp-7 mb-sp-5 block text-small text-ink2" htmlFor={noteId}>
            Note in Obsidian
          </label>
          <Input
            id={noteId}
            maxLength={2048}
            autoComplete="off"
            placeholder="obsidian://open?file=Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {noteLinks.length ? (
            <div data-slot="chips" className="mt-sp-3">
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

      <div className="mt-sp-8 flex gap-sp-5">
        {editing ? (
          <Button variant="danger" onClick={onDelete}>
            Delete
          </Button>
        ) : null}
        <Button onClick={onSave}>Save</Button>
      </div>

      <IconPick
        open={iconPick}
        onOpenChange={setIconPick}
        value={icon}
        onPick={(k) => setIcon(k)}
        onCloseAll={onClose}
      />
    </>
  );
}
