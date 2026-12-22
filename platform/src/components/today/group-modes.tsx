// One-tap row of the five Today groupings under the panel handle (#536): icons, the current one with its label.
import { Icon } from "~/components/icons/icon";
import { GROUP_MODES, type GroupMode } from "~/lib/group-mode";

export function GroupModes({
  value,
  onChange,
}: {
  value: GroupMode;
  onChange: (m: GroupMode) => void;
}) {
  return (
    <div data-slot="modes" role="group" aria-label="Groupings">
      {GROUP_MODES.map((m) => (
        <button
          key={m.k}
          type="button"
          data-mode={m.k}
          aria-label={m.name}
          aria-pressed={m.k === value}
          onClick={() => onChange(m.k)}
        >
          <Icon name={m.icon} size={20} />
          {m.k === value ? <span>{m.short}</span> : null}
        </button>
      ))}
    </div>
  );
}
