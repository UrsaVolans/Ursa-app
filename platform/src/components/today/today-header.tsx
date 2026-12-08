// Шапка «Сегодня»: месяц, «↶ Сегодня», заглушка группировки (меню — П5.6), настройки (П5.13).
import { useState } from "react";
import { SettingsSheet } from "~/components/settings/settings-sheet";
import { Icon } from "~/components/icons/icon";
import type { UiIconName } from "~/components/icons/paths";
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

const MODES = [
  { k: "parts", name: "Утро · день · вечер", icon: "modeParts" as UiIconName },
  { k: "spheres", name: "По сферам", icon: "modeSpheres" as UiIconName },
  { k: "projects", name: "По проектам", icon: "modeProjects" as UiIconName },
  { k: "now", name: "Сейчас и Потом", icon: "modeNow" as UiIconName },
] as const;

type Mode = (typeof MODES)[number]["k"];

export function TodayHeader({
  selected,
  today,
  onBackToday,
}: {
  selected: Day;
  today: Day;
  onBackToday: () => void;
}) {
  const month = MONTHS[Number(selected.slice(5, 7)) - 1];
  const [mode, setMode] = useState<Mode>("parts");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const current = MODES.find((m) => m.k === mode) ?? MODES[0];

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
      {/* Заглушка: выбор режима только на экране; сохранение и перестройка списка — П5.6 */}
      <Menu>
        <MenuTrigger asChild>
          <Round aria-label={`Группировка: ${current.name}`} aria-haspopup="menu">
            <Icon name={current.icon} size={22} />
          </Round>
        </MenuTrigger>
        <MenuContent label="Группировка дел">
          <MenuRadioGroup value={mode} onValueChange={(v) => setMode(v as Mode)}>
            {MODES.map((m) => (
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
