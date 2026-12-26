// "New project": only the name is needed; stages, deadline and links open on demand. The project is
// saved first, then its stages one after another, then the first one becomes current.
// Target: docs/design-reference.md, "New project". Look: styles/project-sheets.css.
import { SaveErrorStrip } from "~/components/ui/state";
import { useSheetSave } from "~/components/ui/use-sheet-save";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import {
  CoverSquare,
  FormCalendar,
  FormLabel,
  PhotoPick,
  SphereChips,
} from "~/components/projects/project-form-parts";
import { StagePath } from "~/components/projects/project-head";
import { Button } from "~/components/ui/button";
import { GrowText, Input } from "~/components/ui/field";
import { LookCard } from "~/components/ui/look-card";
import { Segmented } from "~/components/ui/segmented";
import { FormHead, SheetBody } from "~/components/ui/sheet";
import { useSheetGrow } from "~/components/ui/sheet-motion";
import { toast } from "~/components/ui/toast";
import { habitTint } from "~/components/habits/habit-tile";
import type { ProjectLink, ProjectRow, ProjectStatus, Row } from "~/data/collections";
import { useRecords } from "~/data/use-data";
import { monthGrid } from "~/lib/calendar";
import { monthOf, today, type Day } from "~/lib/dates";
import { dayMonth, dayMonthYear } from "~/lib/format";
import { newId } from "~/lib/id";
import { linkDefaultTitle, linkParse } from "~/lib/links";
import { closedAtForStatus, currentYear, liveProjects, mainSphere } from "~/lib/projects";
import { FALLBACK_COLOR } from "~/lib/spheres";
import { ICONS } from "./project-icons";

type Draft = {
  id: string;
  title: string;
  vision: string;
  icon: PickIconName;
  cover: string | null;
  sphereIds: string[];
  year: number;
  status: "active" | "frozen";
  stages: string[];
  stageDraft: string;
  stagesOpen: boolean;
  extrasOpen: boolean;
  deadline: Day | null;
  links: ProjectLink[];
  linkDraft: string;
};

/** The entry a project grows out of: its text, and what to do with it once the project is saved. */
export type NewProjectSource = {
  key: string;
  title: string;
  vision: string;
  onCreated: (projectId: string) => void;
};

/** Left by a pull down or a tap outside; restored when the sheet is opened again from the same place. */
const drafts = new Map<string, Draft>();

export function NewProjectForm({
  projects,
  spheres,
  defaultYear,
  defaultSphereIds,
  from,
  onClose,
}: {
  projects: ProjectRow[];
  spheres: Row<"spheres">[];
  defaultYear: number;
  defaultSphereIds?: string[];
  from?: NewProjectSource;
  onClose: () => void;
}) {
  const projectRecords = useRecords("projects");
  const milestones = useRecords("milestones");
  const sheetSave = useSheetSave();
  const navigate = useNavigate();
  const cy = currentYear();
  const firstYear = Math.max(defaultYear, cy);
  const key = from?.key ?? `${firstYear}:${(defaultSphereIds ?? []).join()}`;
  const [form, setForm] = useState<Draft>(
    () =>
      drafts.get(key) ?? {
        id: newId(),
        title: from?.title ?? "",
        vision: from?.vision ?? "",
        icon: "leaf",
        cover: null,
        sphereIds: (defaultSphereIds ?? []).filter((id) => spheres.some((s) => s.id === id)),
        year: firstYear,
        status: "active",
        stages: [],
        stageDraft: "",
        stagesOpen: false,
        extrasOpen: false,
        deadline: null,
        links: [],
        linkDraft: "",
      },
  );
  const change = (patch: Partial<Draft> | ((prev: Draft) => Partial<Draft>)) =>
    setForm((prev) => {
      const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
      drafts.set(key, next);
      return next;
    });

  const [look, setLook] = useState<"closed" | "open" | "all">("closed");
  const [calendar, setCalendar] = useState(false);
  const [rows, setRows] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useSheetGrow(
    body,
    [
      look,
      form.stagesOpen,
      form.stages.length,
      form.extrasOpen,
      form.links.length,
      calendar && rows,
    ].join(),
  );

  // Once, when the form opens: a ref callback would run on every render and take the focus back
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => nameRef.current?.focus(), 350);
    return () => window.clearTimeout(t);
  }, []);

  const nameId = useId();
  const visionId = useId();
  const errorId = useId();

  const years = [...new Set([cy, cy + 1, firstYear])].sort((a, b) => a - b);
  const titles = form.stages;

  const close = () => {
    drafts.delete(key);
    onClose();
  };

  const addStage = () => {
    const stage = form.stageDraft.trim();
    if (stage) change((prev) => ({ stages: [...prev.stages, stage], stageDraft: "" }));
  };

  /** The link typed in the field, or null after saying why it cannot be one. */
  const typedLink = (): ProjectLink | null => {
    const url = linkParse(form.linkDraft);
    if (url) return { url: url.href, title: linkDefaultTitle(url) };
    setInvalid(true);
    change({ extrasOpen: true });
    return null;
  };
  const addLink = () => {
    if (!form.linkDraft.trim()) return;
    const link = typedLink();
    if (link) change((prev) => ({ links: [...prev.links, link], linkDraft: "" }));
  };

  const create = () => {
    const title = form.title.trim();
    if (!title) return;
    // Text left in a field counts too: nobody should lose it for not pressing "Add"
    const stages = [...form.stages, form.stageDraft.trim()].filter(Boolean);
    let links = form.links;
    if (form.linkDraft.trim()) {
      const link = typedLink();
      if (!link) return;
      links = [...links, link];
    }
    const record = {
      id: form.id,
      title,
      vision: form.vision.trim(),
      icon: form.icon,
      cover: form.cover,
      sphereIds: form.sphereIds,
      year: form.year,
      deadline: form.deadline,
      status: form.status as ProjectStatus,
      closedAt: closedAtForStatus(form.status),
      links,
      obsidianNote: "",
      order: 1 + Math.max(0, ...liveProjects(projects).map((p) => p.order || 0)),
      nextTaskId: null,
    };
    void (async () => {
      if (!(await sheetSave.run(() => projectRecords.saveAsync(record, { silent: true })))) return;
      onClose();
      // The stages run on after the sheet is gone
      drafts.delete(key);
      from?.onCreated(record.id);
      toast("Project created");
      void navigate({ to: "/projects/$projectId", params: { projectId: record.id } });
      let first: string | null = null;
      for (const [i, stage] of stages.entries()) {
        const id = newId();
        const saved = await milestones.saveAsync({
          id,
          projectId: record.id,
          title: stage,
          order: i + 1,
          achieved: null,
        });
        if (saved && i === 0) first = id;
      }
      if (first) await projectRecords.saveAsync({ id: record.id, currentStageId: first });
    })();
  };

  const color = mainSphere({ sphereIds: form.sphereIds }, spheres)?.color || FALLBACK_COLOR;
  const value = [
    form.deadline ? `Due ${dayMonth(form.deadline)}` : "",
    form.links.length ? `${form.links.length} ${form.links.length === 1 ? "link" : "links"}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <FormHead
        title="New project"
        onCancel={close}
        save="Create"
        onSave={create}
        disabled={!form.title.trim() || sheetSave.busy}
      />
      <SheetBody className="pt-0">
        {sheetSave.failed ? <SaveErrorStrip /> : null}
        <div ref={body} data-slot="pf">
          <div data-slot="pf-head">
            <button
              type="button"
              data-slot="pf-coverbtn"
              aria-label="Cover and icon"
              onClick={() => setLook((v) => (v === "closed" ? "open" : "closed"))}
            >
              <CoverSquare projectId={form.id} cover={form.cover} icon={form.icon} />
            </button>
            <div data-slot="pf-headside">
              <Input
                id={nameId}
                ref={nameRef}
                className="mb-0"
                maxLength={80}
                autoComplete="off"
                aria-label="Project name"
                placeholder="Project name"
                value={form.title}
                onChange={(e) => change({ title: e.target.value })}
              />
              <button
                type="button"
                data-slot="pf-link"
                aria-expanded={look !== "closed"}
                onClick={() => setLook((v) => (v === "closed" ? "open" : "closed"))}
              >
                Cover & icon
              </button>
            </div>
          </div>
          {look !== "closed" ? (
            <LookCard
              label="Cover and icon"
              quick={ICONS}
              icon={form.icon}
              style={habitTint(color)}
              all={look === "all"}
              onIcon={(icon) => change({ icon })}
              onAll={() => setLook((v) => (v === "all" ? "open" : "all"))}
            >
              <div data-slot="pf-photo">
                <PhotoPick
                  slot="pf-photobtn"
                  label={form.cover ? "Replace photo" : "Choose photo"}
                  onPhoto={(cover) => change({ cover })}
                >
                  <Icon name="photo" size={17} stroke={1.6} />
                  {form.cover ? "Replace photo" : "Choose photo"}
                </PhotoPick>
                {form.cover ? (
                  <button
                    type="button"
                    data-slot="pf-photobtn"
                    onClick={() => change({ cover: null })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </LookCard>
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

          {form.stagesOpen ? (
            <div role="group" aria-label="Stages">
              <FormLabel>Stages</FormLabel>
              <StagePath
                path={titles.map((title, i) => ({
                  id: String(i),
                  title,
                  achieved: null,
                  state: i === 0 ? "current" : "ahead",
                }))}
                onOpenDay={() => {}}
              />
              {titles.length ? (
                <ol data-slot="pf-rows">
                  {titles.map((stage, i) => (
                    <li key={`${i}:${stage}`}>
                      <em>{i + 1}</em>
                      <span>{stage}</span>
                      <button
                        type="button"
                        aria-label={`Remove stage ${stage}`}
                        onClick={() =>
                          change((prev) => ({ stages: prev.stages.filter((_, j) => j !== i) }))
                        }
                      >
                        <Icon name="close" size={16} stroke={1.6} />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : null}
              <div data-slot="pf-addrow">
                <Input
                  className="mb-0"
                  aria-label="Add a stage"
                  placeholder="Add a stage"
                  autoComplete="off"
                  maxLength={200}
                  value={form.stageDraft}
                  onChange={(e) => change({ stageDraft: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addStage();
                  }}
                />
                <Button variant="ghost" disabled={!form.stageDraft.trim()} onClick={addStage}>
                  Add
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-slot="pf-addstages"
              onClick={() => change({ stagesOpen: true })}
            >
              + Add stages
            </button>
          )}

          <div data-slot="pf-pair" data-uneven="">
            <div>
              <FormLabel>Year</FormLabel>
              <Segmented
                label="Year"
                value={String(form.year)}
                onChange={(year) => change({ year: Number(year) })}
                options={years.map((y) => ({ value: String(y), label: y }))}
              />
            </div>
            <div>
              <FormLabel>Status</FormLabel>
              <Segmented
                label="Status"
                value={form.status}
                onChange={(status) => change({ status })}
                options={[
                  { value: "active", label: "In progress" },
                  { value: "frozen", label: "Frozen" },
                ]}
              />
            </div>
          </div>

          <button
            type="button"
            data-slot="pf-more"
            aria-expanded={form.extrasOpen}
            onClick={() => change({ extrasOpen: !form.extrasOpen })}
          >
            <b>Deadline & links</b>
            <span>{value || "Optional"}</span>
            <Icon name={form.extrasOpen ? "chevronUp" : "chevronDown"} size={14} stroke={1.55} />
          </button>
          {form.extrasOpen ? (
            <div>
              <FormLabel>Deadline</FormLabel>
              <div data-slot="pf-date">
                <button
                  type="button"
                  aria-label="Deadline date"
                  aria-expanded={calendar}
                  onClick={() => {
                    setRows(monthGrid(monthOf(form.deadline ?? today())).rows);
                    setCalendar((v) => !v);
                  }}
                >
                  {form.deadline ? dayMonthYear(form.deadline) : <em>None</em>}
                </button>
                {form.deadline ? (
                  <button
                    type="button"
                    aria-label="Remove deadline"
                    onClick={() => change({ deadline: null })}
                  >
                    <Icon name="close" size={16} stroke={1.6} />
                  </button>
                ) : null}
              </div>
              {calendar ? (
                <FormCalendar
                  value={form.deadline}
                  start={today()}
                  onPick={(deadline) => {
                    change({ deadline });
                    setCalendar(false);
                  }}
                  onRows={setRows}
                />
              ) : null}
              <FormLabel>Links</FormLabel>
              {form.links.length ? (
                <ul data-slot="pf-rows">
                  {form.links.map((link, i) => (
                    <li key={`${i}:${link.url}`}>
                      <span>{link.title}</span>
                      <button
                        type="button"
                        aria-label={`Remove link ${link.title}`}
                        onClick={() =>
                          change((prev) => ({ links: prev.links.filter((_, j) => j !== i) }))
                        }
                      >
                        <Icon name="close" size={16} stroke={1.6} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div data-slot="pf-addrow">
                <Input
                  className="mb-0"
                  type="url"
                  inputMode="url"
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  maxLength={2048}
                  aria-label="Web address"
                  placeholder="https://…"
                  value={form.linkDraft}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? errorId : undefined}
                  onChange={(e) => {
                    setInvalid(false);
                    change({ linkDraft: e.target.value });
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addLink();
                  }}
                />
                <Button variant="ghost" disabled={!form.linkDraft.trim()} onClick={addLink}>
                  Add
                </Button>
              </div>
              {invalid ? (
                <p data-slot="pf-error" id={errorId} role="alert">
                  Enter an http:// or https:// address.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </SheetBody>
    </>
  );
}
