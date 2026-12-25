// Icon samples (P3.2) for /design: all prototype icons, Lucide additions (#95),
// sphere pictograms. Parity checked against prototype at 390 px width.
import { Icon, PickIcon } from "~/components/icons/icon";
import {
  LUCIDE_ICONS,
  type PickIconName,
  PROJECT_ICONS,
  SPHERE_ICONS,
  SPHERE_PICTOGRAMS,
  UI_ICONS,
  type UiIconName,
} from "~/components/icons/paths";

const UI = Object.keys(UI_ICONS) as UiIconName[];
const SPHERE = Object.keys(SPHERE_ICONS) as PickIconName[];
const PICTOGRAMS = Object.keys(SPHERE_PICTOGRAMS) as PickIconName[];
const PROJECT = Object.keys(PROJECT_ICONS) as PickIconName[];
const LUCIDE = Object.keys(LUCIDE_ICONS) as PickIconName[];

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
    </div>
  );
}
