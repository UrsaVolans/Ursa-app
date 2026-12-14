// Project card — large and grid variants (app/js/projects.js, projCard).
import { useNavigate } from "@tanstack/react-router";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import type { ProjectRow, Row } from "~/data/collections";
import { fmtMin, plural } from "~/lib/format";
import {
  PROJECT_STATUSES,
  deadlineDaysWord,
  deadlineRing,
  mainSphere,
  okCover,
  pastelGradient,
  projectCardDateLabel,
  projectStartLabel,
  statusOf,
  type ProjectCardTaskProgress,
  type ProjectStats,
} from "~/lib/projects";
import { SPHERE_COLORS } from "~/lib/spheres";
import { cn } from "~/lib/utils";

const FALLBACK_COLOR = SPHERE_COLORS[3]!;

const C = 2 * Math.PI * 22.5;
const TASK_FORMS: [string, string, string] = ["дело", "дела", "дел"];

export function ProjectCard({
  project,
  spheres,
  stats,
  taskProgress,
  grid,
  compact = false,
}: {
  project: ProjectRow;
  spheres: Row<"spheres">[];
  stats: ProjectStats;
  taskProgress?: ProjectCardTaskProgress;
  grid: boolean;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const st = PROJECT_STATUSES[statusOf(project)];
  const sp = mainSphere(project, spheres);
  const color = sp?.color || FALLBACK_COLOR;
  const hasCover = okCover(project.cover);
  const tone = useCoverTone(hasCover ? project.cover : null);
  const usePastel = !hasCover || tone.failed;
  const ring = deadlineRing(project);
  const bg = usePastel ? pastelGradient(color) : `url("${project.cover}")`;

  if (compact) {
    const progress = taskProgress ?? { done: 0, total: 0, remaining: 0 };
    const fraction = progress.total ? progress.done / progress.total : 0;
    return (
      <button
        type="button"
        data-slot="pcard"
        data-project-card
        data-card-variant="compact"
        data-id={project.id}
        aria-label={`${project.title || "Проект"}, ${st.t.toLowerCase()}`}
        className={cn(
          "compact",
          project.status && project.status !== "active" && "faded",
          usePastel && "nocover light",
          !usePastel && tone.light && "lightcover",
        )}
        style={usePastel ? { backgroundImage: bg } : undefined}
        onClick={() => navigate({ to: "/projects/$projectId", params: { projectId: project.id } })}
      >
        {!usePastel ? (
          <span data-slot="pcard-cover" aria-hidden="true" style={{ backgroundImage: bg }} />
        ) : null}
        <span data-slot="pcard-compact-content">
          <span data-slot="pcard-compact-top">
            {sp ? (
              <span data-slot="pcard-compact-sphere">
                <i style={{ background: sp.color }} />
                <span>{sp.title}</span>
              </span>
            ) : (
              <span data-slot="pcard-compact-sphere" className="empty">
                Без сферы
              </span>
            )}
            <span data-slot="pcard-compact-meta">
              <span>{fmtMin(stats.min)}</span>
              <span>
                {progress.total
                  ? `осталось ${progress.remaining} ${plural(progress.remaining, TASK_FORMS)}`
                  : "нет дел"}
              </span>
            </span>
          </span>
          <span data-slot="pcard-compact-middle">
            <b data-slot="pcard-compact-title" title={project.title || "Без названия"}>
              {project.title || "Без названия"}
            </b>
            <span data-slot="pcard-compact-leader" aria-hidden="true" />
            <span data-slot="pcard-compact-ring" aria-hidden="true">
              <svg viewBox="0 0 52 52">
                <circle cx="26" cy="26" r="22.5" className="track" />
                <circle
                  cx="26"
                  cy="26"
                  r="22.5"
                  className="progress"
                  strokeDasharray={`${(C * fraction).toFixed(1)} ${C.toFixed(1)}`}
                  transform="rotate(-90 26 26)"
                />
              </svg>
              <PickIcon name={(project.icon as PickIconName) || "star"} size={18} />
            </span>
            <b data-slot="pcard-compact-count">
              {progress.total ? `${progress.done} / ${progress.total}` : "—"}
            </b>
          </span>
          <span data-slot="pcard-compact-dates">
            <span>Старт: {projectStartLabel(project.createdAt)}</span>
            <span>
              {project.deadline ? `Срок: ${projectCardDateLabel(project.deadline)}` : "Без срока"}
            </span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-slot="pcard"
      data-project-card
      data-id={project.id}
      aria-label={`${project.title || "Проект"}, ${st.t.toLowerCase()}`}
      className={cn(
        grid && "small",
        project.status && project.status !== "active" && "faded",
        usePastel && "nocover light",
        !usePastel && tone.light && "lightcover",
      )}
      style={{ backgroundImage: bg }}
      onClick={() => navigate({ to: "/projects/$projectId", params: { projectId: project.id } })}
    >
      <i className="pshade" aria-hidden="true" />
      <div className="ptop">
        {grid ? (
          <span className="pstat">
            <Icon name={st.icon} size={14} stroke={2.2} />
          </span>
        ) : (
          <span className="pstat">
            <Icon name={st.icon} size={14} stroke={2.2} />
            {st.t}
          </span>
        )}
      </div>
      {!grid ? (
        <div className="pside">
          <span className="ppill">
            <PickIcon name={(project.icon as PickIconName) || "star"} size={20} />
          </span>
          {ring ? (
            <span className={cn("pring", ring.late && "late")} role="img" aria-label={ring.label}>
              <svg viewBox="0 0 52 52" aria-hidden="true">
                <circle cx="26" cy="26" r="22.5" className="tr" />
                <circle
                  cx="26"
                  cy="26"
                  r="22.5"
                  className="pg"
                  strokeDasharray={`${(C * ring.frac).toFixed(1)} ${C.toFixed(1)}`}
                  transform="rotate(-90 26 26)"
                />
              </svg>
              <b>{Math.abs(ring.n)}</b>
              <small>{ring.late ? "просроч." : deadlineDaysWord(ring.n)}</small>
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="pbot">
        <div className="pleft">
          {sp ? (
            <span className="psph">
              <i style={{ background: sp.color }} />
              {sp.title}
            </span>
          ) : null}
          <b className="ptitle">{project.title || "Без названия"}</b>
        </div>
        <span className="pnums">
          <Icon name="timer" size={15} />
          <em>{stats.min ? fmtMin(stats.min) : "--"}</em>
          <Icon name="checks" size={15} />
          <em>{stats.done || "--"}</em>
          <Icon name="repeat" size={15} />
          <em>--</em>
        </span>
      </div>
    </button>
  );
}
