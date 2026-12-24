// Icon samples (P3.2) for /design: all prototype icons, Lucide additions (#95),
// sphere icon glow, and the icon-picker sheet. Parity checked against prototype at 390 px width.
import { useState } from "react";
import { Glow, Icon, PickIcon } from "~/components/icons/icon";
import { IconPick } from "~/components/icons/icon-pick";
import {
  LUCIDE_ICONS,
  type PickIconName,
  PROJECT_ICONS,
  SPHERE_ICONS,
  SPHERE_PICTOGRAMS,
  UI_ICONS,
  type UiIconName,
} from "~/components/icons/paths";
import { Pill } from "~/components/ui/button";

const UI = Object.keys(UI_ICONS) as UiIconName[];
const SPHERE = Object.keys(SPHERE_ICONS) as PickIconName[];
const PICTOGRAMS = Object.keys(SPHERE_PICTOGRAMS) as PickIconName[];
const PROJECT = Object.keys(PROJECT_ICONS) as PickIconName[];
const LUCIDE = Object.keys(LUCIDE_ICONS) as PickIconName[];
// Take sphere colors from tokens: real records store #RRGGBB per sphere
const COLORS = Array.from({ length: 10 }, (_, i) => `var(--sphere-${i + 1})`);

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-6 gap-sp-4">{children}</div>;
}

function Cell({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-sp-1 text-ink2" title={name}>
      {children}
      <span className="max-w-full truncate text-tiny text-ink3">{name}</span>
    </div>
  );
}

export function IconsDemo() {
  const [open, setOpen] = useState(false);
  const [icon, setIcon] = useState<PickIconName>("book");

  return (
    <div className="flex flex-col gap-sp-6">
      <p className="m-0 text-small text-ink2">Interface</p>
      <Grid>
        {UI.map((k) => (
          <Cell key={k} name={k}>
            <Icon name={k} size={22} />
          </Cell>
        ))}
      </Grid>

      <p className="m-0 text-small text-ink2">Sphere pictograms</p>
      <Grid>
        {PICTOGRAMS.map((k) => (
          <Cell key={k} name={k}>
            <PickIcon name={k} stroke={1.75} />
          </Cell>
        ))}
      </Grid>

      <p className="m-0 text-small text-ink2">Spheres</p>
      <Grid>
        {SPHERE.map((k) => (
          <Cell key={k} name={k}>
            <PickIcon name={k} />
          </Cell>
        ))}
      </Grid>

      <p className="m-0 text-small text-ink2">Projects</p>
      <Grid>
        {PROJECT.map((k) => (
          <Cell key={k} name={k}>
            <PickIcon name={k} />
          </Cell>
        ))}
      </Grid>

      <p className="m-0 text-small text-ink2">New — from Lucide (#95), for spheres and projects</p>
      <Grid>
        {LUCIDE.map((k) => (
          <Cell key={k} name={k}>
            <PickIcon name={k} />
          </Cell>
        ))}
      </Grid>

      <p className="m-0 text-small text-ink2">Sphere-color glow: list · picker · Today</p>
      <div className="flex flex-wrap gap-sp-5">
        {SPHERE.slice(0, 8).map((k, i) => (
          <Glow key={k} color={COLORS[i]!} icon={k} />
        ))}
      </div>
      <div className="flex flex-wrap gap-sp-5">
        {COLORS.map((c, i) => (
          <Glow key={c} color={c} icon={SPHERE[i]} size="m" />
        ))}
      </div>
      <div className="flex flex-wrap gap-sp-5">
        {COLORS.slice(0, 5).map((c, i) => (
          <Glow key={c} color={c} icon={SPHERE[i]} size="s" />
        ))}
      </div>

      <div className="flex items-center gap-sp-5">
        <span className="grid size-btn-l place-items-center rounded-pill bg-soft">
          <PickIcon name={icon} size={26} />
        </span>
        <Pill onClick={() => setOpen(true)}>Choose icon</Pill>
      </div>
      <IconPick open={open} onOpenChange={setOpen} value={icon} onPick={setIcon} />
    </div>
  );
}
