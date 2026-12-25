// Project screen: header, cover and path of the stages, and the tabs Project, History, Links.
// Target: docs/design-reference.md, "Project screen". Look: styles/project-screen.css.
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { CloudNotice } from "~/components/cloud-notice";
import { Icon } from "~/components/icons/icon";
import { PhotoViewer } from "~/components/projects/note-photo";
import { useProjectActions } from "~/components/projects/project-actions";
import { ProjectEdit, type ProjectEditTarget } from "~/components/projects/project-edit";
import { ProjectCover, StagePath } from "~/components/projects/project-head";
import { ProjectHistoryTab } from "~/components/projects/project-history-tab";
import {
  type LinkSheetTarget,
  LinkSheet,
  ProjectLinksTab,
} from "~/components/projects/project-links-tab";
import { type NoteSheetTarget, ProjectNoteSheet } from "~/components/projects/project-note-sheet";
import { ProjectStatusSheet, useProjectStatus } from "~/components/projects/project-status-sheet";
import { StagesSheet } from "~/components/projects/stages-sheet";
import { ProjectTab } from "~/components/projects/project-tab";
import { type ProjectTabName, useKeptPlaces } from "~/components/projects/use-kept-places";
import { useProjectTaskDrag } from "~/components/projects/use-project-task-drag";
import { SecondaryScroll, SecondarySky } from "~/components/shell/secondary-sky";
import { useGoBack } from "~/components/shell/use-go-back";
import { TaskSheet } from "~/components/today/entry-sheet";
import type { TaskSheetTarget } from "~/components/today/task-sheet";
import { Round } from "~/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Segmented } from "~/components/ui/segmented";
import { toast } from "~/components/ui/toast";
import type { ProjectRow } from "~/data/collections";
import { OFFLINE_TEXT, useCloud, useCollection, useRecords } from "~/data/use-data";
import { useProjectDayMinutes } from "~/data/use-project-time";
import { useProjectNotes } from "~/data/use-project-notes";
import { taskSpheresQuery, useTodayActions } from "~/data/use-today-board";
import { type Day, today } from "~/lib/dates";
import { stagePath } from "~/lib/milestones";
import {
  historyNotesOnly,
  pinnedNote,
  projectHistory,
  taskFinishedDays,
} from "~/lib/project-history";
import type { ProjectNote } from "~/lib/project-notes";
import {
  isEndedStatus,
  PROJECT_STATUSES,
  projectInFocus,
  projectScreenYear,
  projectTaskList,
  removeFromYearPatch,
  statusOf,
} from "~/lib/projects";
import { type BoardTask, cardDone, listCard } from "~/lib/today-board";

export function ProjectScreen({ projectId }: { projectId: string }) {
  const projectsQ = useCollection("projects");
  const goBack = useGoBack("/projects");
  const project = (projectsQ.data ?? []).find((p) => p.id === projectId && !p.deletedAt) as
    | ProjectRow
    | undefined;

  return (
    <section aria-label="Project" data-sec-page="project" data-project-screen>
      <SecondarySky />
      {project ? (
        <Screen key={project.id} project={project} onBack={goBack} />
      ) : (
        <>
          <div data-slot="sec-head">
            <Back onBack={goBack} />
          </div>
          <div data-slot="sec-panel">
            <SecondaryScroll>
              <CloudNotice colls={["projects"]} />
            </SecondaryScroll>
          </div>
        </>
      )}
    </section>
  );
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" data-slot="pj-back" onClick={onBack}>
      ‹ Projects
    </button>
  );
}

function Screen({ project, onBack }: { project: ProjectRow; onBack: () => void }) {
  const projectId = project.id;
  const projectsQ = useCollection("projects");
  const spheresQ = useCollection("spheres");
  const tasksQ = useCollection("tasks");
  const milestonesQ = useCollection("milestones");
  const linksQ = useQuery(taskSpheresQuery);
  const dayMinutes = useProjectDayMinutes(projectId).data;
  const notes = useProjectNotes(projectId);
  const nowDay = today();
  const actions = useTodayActions(nowDay);
  const projects = useRecords("projects");
  const cloud = useCloud(["projects", "tasks", "habits", "habitMarks", "spheres", "milestones"]);
  const { toggleFocus, removeFromYear } = useProjectActions();
  const setStatus = useProjectStatus();

  const scrollRef = useRef<HTMLDivElement>(null);
  const places = useKeptPlaces(scrollRef, !notes.isPending);
  const { tab, notesOnly, stuck } = places;
  const [openDays, setOpenDays] = useState<ReadonlySet<Day>>(new Set<Day>());
  const [edit, setEdit] = useState<ProjectEditTarget>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState(false);
  const [sheet, setSheet] = useState<TaskSheetTarget>(null);
  const [noteSheet, setNoteSheet] = useState<NoteSheetTarget>(null);
  const [linkSheet, setLinkSheet] = useState<LinkSheetTarget>(null);
  const [viewer, setViewer] = useState<string | null>(null);

  /** false, and the reason told, when nothing can be saved */
  const online = () => {
    if (!cloud.ok) toast(OFFLINE_TEXT);
    return cloud.ok;
  };

  const status = statusOf(project);
  const ended = isEndedStatus(status);
  const title = project.title.trim() || "Untitled";
  const year = projectScreenYear(project);
  const inFocus = projectInFocus(project, year);
  const otherYears = removeFromYearPatch(project, year) !== null;
  const path = useMemo(
    () => stagePath(project, milestonesQ.data ?? []),
    [project, milestonesQ.data],
  );
  const pinned = pinnedNote(project, notes.notes);

  const tasks: BoardTask[] = useMemo(() => {
    const spheres = new Map<string, string[]>();
    for (const row of linksQ.data ?? [])
      spheres.set(row.taskId, [...(spheres.get(row.taskId) ?? []), row.sphereId]);
    return (tasksQ.data ?? [])
      .filter((t) => !t.deletedAt && t.projectId === projectId)
      .map((t) => ({ ...t, sphereIds: spheres.get(t.id) ?? [] }));
  }, [tasksQ.data, linksQ.data, projectId]);

  // A repeating task stands as its occurrence of today, or the nearest one to come (#334)
  const list = useMemo(() => {
    const raw = new Map((tasksQ.data ?? []).map((t) => [t.id, t]));
    const found = projectTaskList(
      project,
      tasks.map((t) => listCard(t, nowDay)),
      (t) => cardDone(t) && taskFinishedDays(raw.get(t.id)!).includes(nowDay),
    );
    // Nothing is open in an ended project; what was finished today still stands
    const rows = ended ? found.rows.filter(cardDone) : found.rows;
    return { next: found.next, rows };
  }, [project, tasks, tasksQ.data, nowDay, ended]);

  const history = useMemo(
    () =>
      projectHistory({
        projectId,
        notes: notes.notes,
        stages: milestonesQ.data ?? [],
        tasks: tasksQ.data ?? [],
        times: dayMinutes ?? [],
      }),
    [projectId, notes.notes, milestonesQ.data, tasksQ.data, dayMinutes],
  );
  const days = notesOnly ? historyNotesOnly(history) : history;

  useProjectTaskDrag({
    boxRef: scrollRef,
    enabled: cloud.ok && tab === "project",
    onSet: (taskId) => {
      if (!online()) return;
      projects.save({ id: projectId, nextTaskId: taskId });
      toast(`Next step: ${tasks.find((t) => t.id === taskId)?.title ?? ""}`);
    },
    onClear: () => {
      if (online()) projects.save({ id: projectId, nextTaskId: null });
    },
  });

  const pin = (noteId: string | null) => {
    if (!online()) return false;
    projects.save({ id: projectId, pinnedNoteId: noteId });
    return true;
  };
  const togglePin = (note: ProjectNote) => {
    const was = project.pinnedNoteId ?? null;
    if (pinned?.id === note.id) return void pin(null);
    if (pin(note.id))
      toast("Pinned to project", { action: { label: "Undo", run: () => void pin(was) } });
  };
  const openTask = (taskId: string, day: Day) => setSheet({ mode: "edit", taskId, day });
  const tabs: { value: ProjectTabName; label: string }[] = [
    { value: "project", label: "Project" },
    { value: "history", label: "History" },
    {
      value: "links",
      label: project.links.length ? `Links ${project.links.length}` : "Links",
    },
  ];

  return (
    <>
      <div data-slot="sec-head">
        <Back onBack={onBack} />
        <p data-slot="pj-head-title" data-on={stuck ? "" : undefined} aria-hidden={!stuck}>
          {title}
        </p>
        <div data-slot="pj-head-acts">
          {ended ? null : (
            <Round
              aria-label={inFocus ? "Remove from focus" : "Add to focus"}
              aria-pressed={inFocus}
              onClick={() => online() && toggleFocus(project, year)}
            >
              <Icon name="spark" size={18} stroke={1.55} />
            </Round>
          )}
          <Menu>
            <MenuTrigger asChild>
              <Round aria-label="More">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Project actions">
              <MenuItem onSelect={() => setEdit({ id: projectId })}>
                <Icon name="edit" size={19} stroke={1.55} />
                <span>Project settings</span>
              </MenuItem>
              <MenuItem onSelect={() => setStatusOpen(true)}>
                <Icon name={PROJECT_STATUSES[status].icon} size={19} stroke={1.55} />
                <span>Project status</span>
              </MenuItem>
              {ended ? null : (
                <MenuItem onSelect={() => online() && toggleFocus(project, year)}>
                  <Icon name="spark" size={19} stroke={1.55} />
                  <span>{inFocus ? "Remove from focus" : "Add to focus"}</span>
                </MenuItem>
              )}
              {otherYears ? (
                <MenuItem onSelect={() => online() && removeFromYear(project, year)}>
                  <Icon name="close" size={19} stroke={1.55} />
                  <span>Remove from {year}</span>
                </MenuItem>
              ) : null}
            </MenuContent>
          </Menu>
        </div>
      </div>

      <div data-slot="sec-panel">
        <SecondaryScroll
          ref={scrollRef}
          onScroll={places.onScroll}
          data-stuck={stuck ? "" : undefined}
        >
          <CloudNotice colls={["projects", "tasks", "spheres", "milestones"]} />
          <ProjectCover
            project={project}
            onPhoto={setViewer}
            onPlate={() => setEdit({ id: projectId })}
          />
          <StagePath
            path={path}
            onOpenDay={(day) => places.openInHistory(`[data-slot="ph-day"][data-day="${day}"]`)}
          />
          <div data-slot="pj-tabs-mark" data-nopath={path.length ? undefined : ""} />
          <div data-slot="pj-tabs" data-sticky={tab === "history" ? "" : undefined}>
            <Segmented
              label="Show"
              value={tab}
              onChange={(value) => places.show({ tab: value })}
              options={tabs}
            />
            <button
              type="button"
              data-slot="pj-new"
              onClick={() =>
                tab === "links" ? setLinkSheet({ index: null }) : setNoteSheet({ note: null })
              }
            >
              {tab === "links" ? "+ Link" : "+ Note"}
            </button>
          </div>

          {tab === "history" ? (
            <ProjectHistoryTab
              days={days}
              waiting={notes.isPending}
              failed={notes.failed}
              notesOnly={notesOnly}
              openDays={openDays}
              pinnedId={pinned?.id ?? null}
              onLatest={places.toLatest}
              onNotesOnly={() => places.show({ notesOnly: !notesOnly })}
              onToggleDay={(day) =>
                setOpenDays((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(day)) next.add(day);
                  return next;
                })
              }
              onNew={() => setNoteSheet({ note: null })}
              onEdit={(note) => setNoteSheet({ note })}
              onPin={togglePin}
              onTask={openTask}
              onPhoto={setViewer}
            />
          ) : tab === "links" ? (
            <ProjectLinksTab
              links={project.links}
              onNew={() => setLinkSheet({ index: null })}
              onEdit={(index) => setLinkSheet({ index })}
            />
          ) : (
            <ProjectTab
              project={project}
              pinned={pinned}
              next={ended ? null : list.next}
              tasks={list.rows}
              hasStages={path.length > 0}
              onRestore={() => setStatus(project, "active")}
              onVision={(vision) => {
                if (online()) projects.save({ id: projectId, vision });
              }}
              onEditNote={(note) => setNoteSheet({ note })}
              onOpenInHistory={(note) =>
                places.openInHistory(`[data-slot="ph-note"][data-note-id="${note.id}"]`)
              }
              onPhoto={setViewer}
              onTask={(task) => openTask(task.id, (task.date as Day | null) || nowDay)}
              onToggleTask={actions.toggleDone}
              onStages={() => setStagesOpen(true)}
              onNewTask={() => {
                if (!online()) return;
                setSheet({
                  mode: "new",
                  day: nowDay,
                  projectId,
                  sphereIds: (project.sphereIds ?? []).slice(),
                  date: null,
                });
              }}
            />
          )}
        </SecondaryScroll>
      </div>

      <ProjectStatusSheet project={project} open={statusOpen} onOpenChange={setStatusOpen} />
      <StagesSheet open={stagesOpen} onOpenChange={setStagesOpen} project={project} />
      <ProjectEdit
        target={edit}
        onOpenChange={(o) => !o && setEdit(null)}
        onDeleted={onBack}
        projects={projectsQ.data ?? []}
        spheres={spheresQ.data ?? []}
        defaultYear={year}
      />
      <TaskSheet target={sheet} onOpenChange={(o) => !o && setSheet(null)} />
      <ProjectNoteSheet
        target={noteSheet}
        projectId={projectId}
        pinned={pinned}
        onSave={notes.save}
        onDelete={notes.remove}
        onPin={pin}
        onClose={() => setNoteSheet(null)}
      />
      <LinkSheet
        target={linkSheet}
        projectId={projectId}
        links={project.links}
        onChange={async (links, silent) => {
          if (!silent && !online()) return false;
          return projects.saveAsync({ id: projectId, links }, { silent, label: "Links" });
        }}
        onClose={() => setLinkSheet(null)}
      />
      <PhotoViewer source={viewer} onClose={() => setViewer(null)} />
    </>
  );
}
