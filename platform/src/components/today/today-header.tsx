// Шапка «Сегодня»: месяц, «↶ Сегодня», группировка (П5.6), настройки (П5.13).
import { useState } from "react";
import { SettingsSheet } from "~/components/settings/settings-sheet";
import { Icon } from "~/components/icons/icon";
import { Round } from "~/components/ui/button";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { MONTHS } from "~/lib/format";
import type { Day } from "~/lib/dates";
import { GROUP_MODES, type GroupMode, modeOf } from "~/lib/group-mode";

export function TodayHeader({
  selected,
  today,
  mode,
  onModeChange,
  onBackToday,
}: {
  selected: Day;
  today: Day;
  mode: GroupMode;
  onModeChange: (m: GroupMode) => void;
  onBackToday: () => void;
}) {
  const month = MONTHS[Number(selected.slice(5, 7)) - 1];
  const [settingsOpen, setSettingsOpen] = useState(false);
  const current = modeOf(mode);

  return (
    <div data-slot="top">
      <h1>
        <span>{month}</span>
      </h1>
      {selected !== today ? (
        <Round aria-label="Сегодня" onClick={onBackToday}>
          <Icon name="undo" size={22} stroke={2} />
        </Round>
      ) : null}
      <Menu>
        <MenuTrigger asChild>
          <Round aria-label={`Группировка: ${current.name}`} aria-haspopup="menu">
            <Icon name={current.icon} size={22} />
          </Round>
        </MenuTrigger>
        {/* Правый край как у шестерёнки: сдвиг на кнопку настроек + gap шапки (прототип .modepop right:0 у .top) */}
        <MenuContent label="Группировка дел" className="ms-[calc(var(--btn-l)+var(--sp-5))]">
          <MenuRadioGroup value={mode} onValueChange={(v) => onModeChange(v as GroupMode)}>
            {GROUP_MODES.map((m) => (
              <MenuRadioItem key={m.k} value={m.k}>
                <Icon name={m.icon} />
                <span>{m.name}</span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
      <Round aria-label="Настройки" type="button" onClick={() => setSettingsOpen(true)}>
        <Icon name="settings" size={22} />
      </Round>
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
