// Today header: calendar icon and month (tap opens month calendar, #110), "↶ Сегодня" (Today), groupings (P5.6),
// settings (P5.13).
import { useState } from "react";
import { SettingsSheet } from "~/components/settings/settings-sheet";
import { Icon, PickIcon } from "~/components/icons/icon";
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

/** Sum of CSS tokens in px (for Radix alignOffset) — avoid bare numbers in code. */
function tokenSumPx(a: string, b: string): number {
  if (typeof document === "undefined") return 0;
  const s = getComputedStyle(document.documentElement);
  return (parseFloat(s.getPropertyValue(a)) || 0) + (parseFloat(s.getPropertyValue(b)) || 0);
}

export function TodayHeader({
  selected,
  today,
  mode,
  onModeChange,
  onBackToday,
  calendarOpen,
  onOpenCalendar,
}: {
  selected: Day;
  today: Day;
  mode: GroupMode;
  onModeChange: (m: GroupMode) => void;
  onBackToday: () => void;
  calendarOpen: boolean;
  onOpenCalendar: () => void;
}) {
  const month = MONTHS[Number(selected.slice(5, 7)) - 1];
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Offset toward gear button: btn-l + sp-5. Updated when opening the menu (not in an effect).
  const [alignToGear, setAlignToGear] = useState(0);
  const current = modeOf(mode);

  return (
    <div data-slot="top">
      <h1>
        <button
          type="button"
          data-slot="month-btn"
          aria-haspopup="dialog"
          aria-expanded={calendarOpen}
          onClick={onOpenCalendar}
        >
          <PickIcon name="calendar" size={24} stroke={2} />
          {month}
        </button>
      </h1>
      {selected !== today ? (
        <Round aria-label="Сегодня" onClick={onBackToday}>
          <Icon name="undo" size={22} stroke={2} />
        </Round>
      ) : null}
      <Menu
        onOpenChange={(open) => {
          if (open) setAlignToGear(tokenSumPx("--btn-l", "--sp-5"));
        }}
      >
        <MenuTrigger asChild>
          <Round aria-label={`Группировка: ${current.name}`} aria-haspopup="menu">
            <Icon name={current.icon} size={22} />
          </Round>
        </MenuTrigger>
        {/*
          align=end aligns right edge to mode button. Negative offset shifts the menu
          right toward the gear button (prototype .modepop right:0) → x 100–370 at 390 px width.
        */}
        <MenuContent label="Группировка дел" alignOffset={-alignToGear}>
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
