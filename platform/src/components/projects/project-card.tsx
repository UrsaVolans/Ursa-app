// Wave 1 project list items (#567): starred In focus card and quiet project row.
import { useNavigate } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import type { ProjectRow, Row } from "~/data/collections";
import {
  PROJECT_STATUSES,
  mainSphere,
  okCover,
  projectFocusContext,
  projectRowSub,
  statusOf,
  type ProjectRowNotice,
  type ProjectStages,
} from "~/lib/projects";
import { SPHERE_COLORS } from "~/lib/spheres";

const FALLBACK_COLOR = SPHERE_COLORS[3]!;

export function ProjectFocusCard({
  project,
  spheres,
  stages,
  starred = true,
  onToggleStar,
}: {
  project: ProjectRow;
  spheres: Row<"spheres">[];
  stages: ProjectStages;
  starred?: boolean;
  onToggleStar?: () => void;
}) {
  const navigate = useNavigate();
  const st = PROJECT_STATUSES[statusOf(project)];
  const sp = mainSphere(project, spheres);
  const color = sp?.color || FALLBACK_COLOR;
  const hasCover = okCover(project.cover);
  const tone = useCoverTone(hasCover ? project.cover : null);
  const showCover = hasCover && !tone.failed;
  const ctx = projectFocusContext({
    sphereTitle: sp?.title,
    stages,
    deadline: project.deadline,
    status: project.status,
  });

  return (
    <div
      data-slot="pfocus-wrap"
      data-id={project.id}
      data-focus-card={starred ? "" : undefined}
      style={{ "--p-c": color } as CSSProperties}
    >
      <button
        type="button"
        data-slot="pfocus-card"
        data-project-card
        data-gallery-card
        data-focus-card={starred ? "" : undefined}
        data-id={project.id}
        aria-label={`${project.title || "Project"}, ${st.t.toLowerCase()}`}
        onClick={() => navigate({ to: "/projects/$projectId", params: { projectId: project.id } })}
      >
        <span data-slot="pfocus-media" data-has-cover={showCover ? "" : undefined}>
          {showCover ? (
            <span
              data-slot="pfocus-cover"
              aria-hidden="true"
              style={{ backgroundImage: `url("${project.cover}")` }}
            />
          ) : (
            <span data-slot="pfocus-plate" aria-hidden="true">
              <PickIcon name={(project.icon as PickIconName) || "star"} size={24} />
            </span>
          )}
        </span>
        <span data-slot="pfocus-body">
          <b data-slot="pfocus-title">{project.title || "Untitled"}</b>
          {ctx.lead || ctx.highlight ? (
            <span data-slot="pfocus-ctx">
              {ctx.lead}
              {ctx.lead && ctx.highlight ? " · " : null}
              {ctx.highlight ? (
                <em data-past={ctx.highlight.past ? "" : undefined}>{ctx.highlight.text}</em>
              ) : null}
            </span>
          ) : null}
        </span>
      </button>
      {onToggleStar ? (
        <button
          type="button"
          data-slot="pfocus-star"
          aria-pressed={starred}
          aria-label={starred ? "Remove from focus" : "Add to focus"}
          onClick={(event) => {
            event.stopPropagation();
            onToggleStar();
          }}
        >
          <i aria-hidden="true" />
        </button>
      ) : starred ? (
        <span data-slot="pfocus-star" aria-hidden="true">
          <i />
        </span>
      ) : null}
    </div>
  );
}

export function ProjectListRow({
  project,
  spheres,
  stages,
  notice,
  showStatus = false,
  onRestore,
  restoreLabel,
}: {
  project: ProjectRow;
  spheres: Row<"spheres">[];
  stages: ProjectStages;
  notice: ProjectRowNotice | null;
  /** Shows the status icon and label in the subtitle (used inside Archive for Closed vs Cancelled). */
  showStatus?: boolean;
  /** Optional 1-tap Resume/Restore handler for folded shelf rows (study 164 B). */
  onRestore?: () => void;
  restoreLabel?: string;
}) {
  const navigate = useNavigate();
  const st = PROJECT_STATUSES[statusOf(project)];
  const sp = mainSphere(project, spheres);
  const color = sp?.color || FALLBACK_COLOR;
  const sub = projectRowSub(sp?.title, stages);
  const inactive = statusOf(project) !== "active";

  const row = (
    <button
      type="button"
      data-slot="prow"
      data-project-card
      data-id={project.id}
      data-inactive={inactive ? "" : undefined}
      aria-label={`${project.title || "Project"}, ${st.t.toLowerCase()}`}
      style={onRestore ? undefined : ({ "--p-c": color } as CSSProperties)}
      onClick={() => navigate({ to: "/projects/$projectId", params: { projectId: project.id } })}
    >
      <span data-slot="prow-icon" aria-hidden="true">
        <PickIcon name={(project.icon as PickIconName) || "star"} size={18} />
      </span>
      <span data-slot="prow-mid">
        <b data-slot="prow-title">{project.title || "Untitled"}</b>
        {showStatus || sub ? (
          <span data-slot="prow-sub">
            {showStatus ? (
              <span data-slot="prow-status">
                <Icon name={st.icon} size={12} stroke={2} />
                {st.t}
              </span>
            ) : null}
            {showStatus && sub ? " · " : null}
            {sub}
          </span>
        ) : null}
      </span>
      {notice && !onRestore ? (
        <span data-slot="prow-note" data-tone={notice.tone}>
          {notice.text}
        </span>
      ) : null}
    </button>
  );

  if (!onRestore) return row;

  const actionText = restoreLabel || (statusOf(project) === "frozen" ? "Resume" : "Restore");
  return (
    <div data-slot="prow-wrap" style={{ "--p-c": color } as CSSProperties}>
      {row}
      <button
        type="button"
        data-slot="prow-restore"
        aria-label={`${actionText} ${project.title || "Project"}`}
        onClick={onRestore}
      >
        {actionText}
      </button>
    </div>
  );
}
