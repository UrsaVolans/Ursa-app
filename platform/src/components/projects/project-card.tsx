// Projects in a list: card with a cover (In focus, In progress), row with an icon tile (the filter, the
// board of a year ahead) and the short row of a shelf. Styles: styles/projects-list.css.
import { useNavigate } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { Icon, PickIcon } from "~/components/icons/icon";
import type { PickIconName } from "~/components/icons/paths";
import { useCoverTone } from "~/components/projects/use-cover-tone";
import type { ProjectRow } from "~/data/collections";
import { plateOf } from "~/lib/project-plate";
import {
  PROJECT_STATUSES,
  type ProjectCaption,
  type ProjectSignal,
  okCover,
  statusOf,
} from "~/lib/projects";

const nameOf = (project: ProjectRow) => project.title || "Untitled";
const labelOf = (project: ProjectRow) =>
  `${nameOf(project)}, ${PROJECT_STATUSES[statusOf(project)].t.toLowerCase()}`;

function useOpen(project: ProjectRow) {
  const navigate = useNavigate();
  return () => navigate({ to: "/projects/$projectId", params: { projectId: project.id } });
}

/** Photo of the project or, without one, its plate with the icon. */
function Cover({ project }: { project: ProjectRow }) {
  const own = okCover(project.cover);
  const { failed } = useCoverTone(own ? project.cover : null);
  if (own && !failed)
    return (
      <span data-slot="pfocus-media">
        <span
          data-slot="pfocus-cover"
          aria-hidden="true"
          style={{ backgroundImage: `url("${project.cover}")` }}
        />
      </span>
    );
  return (
    <span data-slot="pfocus-media" data-plate={plateOf(project.id)} aria-hidden="true">
      <PickIcon name={(project.icon as PickIconName) || "star"} size={24} stroke={1.45} />
    </span>
  );
}

function Star({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-slot="pfocus-star"
      aria-pressed={on}
      aria-label={on ? "Remove from focus" : "Add to focus"}
      onClick={onToggle}
    >
      <i aria-hidden="true" />
    </button>
  );
}

export function ProjectCard({
  project,
  caption,
  onToggleStar,
}: {
  project: ProjectRow;
  caption: ProjectCaption;
  /** Only cards in focus carry the star */
  onToggleStar?: () => void;
}) {
  const open = useOpen(project);
  const { lead, signal } = caption;
  return (
    <div data-slot="pfocus-wrap" data-id={project.id}>
      <button
        type="button"
        data-slot="pfocus-card"
        data-project-card
        data-id={project.id}
        aria-label={labelOf(project)}
        onClick={open}
      >
        <Cover project={project} />
        <span data-slot="pfocus-body">
          <b data-slot="pfocus-title">{nameOf(project)}</b>
          <span data-slot="pfocus-ctx">
            {lead}
            {lead && signal ? " · " : null}
            {signal ? <em data-tone={signal.tone}>{signal.text}</em> : null}
          </span>
        </span>
      </button>
      {onToggleStar ? <Star on onToggle={onToggleStar} /> : null}
    </div>
  );
}

export function ProjectListRow({
  project,
  color,
  sub,
  note,
  onToggleStar,
  onRemove,
  removeLabel,
}: {
  project: ProjectRow;
  /** Color of the main sphere */
  color: string;
  sub: ReactNode;
  /** One signal at the right edge */
  note?: ProjectSignal | null;
  /** Board of a year ahead: into focus, and off this year */
  onToggleStar?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  const open = useOpen(project);
  return (
    <div data-slot="prow-wrap" style={{ "--p-c": color } as CSSProperties}>
      <button
        type="button"
        data-slot="prow"
        data-project-card
        data-id={project.id}
        aria-label={labelOf(project)}
        onClick={open}
      >
        <span data-slot="prow-icon" data-tint={onToggleStar ? "" : undefined} aria-hidden="true">
          <PickIcon name={(project.icon as PickIconName) || "star"} size={19} stroke={1.5} />
        </span>
        <span data-slot="prow-mid">
          <b data-slot="prow-title">{nameOf(project)}</b>
          {sub ? <span data-slot="prow-sub">{sub}</span> : null}
        </span>
        {note ? (
          <span data-slot="prow-note" data-tone={note.tone}>
            {note.text}
          </span>
        ) : null}
      </button>
      {onToggleStar ? (
        <button type="button" data-slot="prow-act" aria-label="Add to focus" onClick={onToggleStar}>
          <Icon name="spark" size={18} stroke={1.55} />
        </button>
      ) : null}
      {onRemove ? (
        <button type="button" data-slot="prow-act" aria-label={removeLabel} onClick={onRemove}>
          <Icon name="close" size={15} stroke={1.7} />
        </button>
      ) : null}
    </div>
  );
}

/** Row of an open shelf: name, what happened and when, one step back to the active projects. */
export function ProjectShelfRow({
  project,
  sub,
  action,
  onAction,
}: {
  project: ProjectRow;
  sub: string;
  action: string;
  onAction: () => void;
}) {
  const open = useOpen(project);
  return (
    <div data-slot="pshelf-row">
      <button
        type="button"
        data-project-card
        data-id={project.id}
        aria-label={labelOf(project)}
        onClick={open}
      >
        <b>{nameOf(project)}</b>
        {sub ? <span>{sub}</span> : null}
      </button>
      <button
        type="button"
        data-slot="prow-restore"
        aria-label={`${action} ${nameOf(project)}`}
        onClick={onAction}
      >
        {action}
      </button>
    </div>
  );
}
