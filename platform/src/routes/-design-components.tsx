// Component samples (P3.1) for the /design page across every theme.
// Sheet, menu, and confirm open over the full page, so before opening,
// the entire page switches temporarily to the theme of that block (without saving to settings).
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button, Pill, Round } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { confirm } from "~/components/ui/confirm";
import { Input, Textarea } from "~/components/ui/field";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "~/components/ui/menu";
import { Notice } from "~/components/ui/notice";
import { Segmented } from "~/components/ui/segmented";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { type Skin, applySkin } from "~/lib/skin";

type Show = "all" | "tasks" | "habits";
const SHOW: { value: Show; label: string }[] = [
  { value: "all", label: "All" },
  { value: "tasks", label: "Tasks" },
  { value: "habits", label: "Habits" },
];

// Today groupings — matches MODES in prototype
const GROUPS = [
  { name: "Morning · day · evening", icon: "modeParts" },
  { name: "By spheres", icon: "modeSpheres" },
  { name: "By projects", icon: "modeProjects" },
  { name: "Now and Later", icon: "modeNow" },
] as const;

export function ComponentsDemo({ skin }: { skin: Skin }) {
  const [show, setShow] = useState<Show>("all");
  const [sheet, setSheet] = useState(false);
  const [group, setGroup] = useState<string>(GROUPS[0].name);
  const [pressed, setPressed] = useState(true);
  const theme = () => applySkin(skin);

  return (
    <div className="flex flex-col gap-sp-6">
      <Notice>The cloud did not respond. You can still browse, but changes will not save.</Notice>

      <Card>
        <div className="text-h3 font-bold">Card</div>
        <div className="text-small text-ink3">Card</div>
      </Card>
      <Card kind="task" className="text-body">
        Task card — kind=&quot;task&quot;
      </Card>

      <div className="flex items-center gap-sp-5">
        <Pill>Pill</Pill>
        <Round aria-label="Round button">
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
        <Round size="m" aria-label="Smaller on day part">
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
        <Round
          size="sm"
          aria-label="Smaller in sheet"
          aria-pressed={pressed}
          onClick={() => setPressed((p) => !p)}
        >
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
      </div>

      <Segmented label="What to show" options={SHOW} value={show} onChange={setShow} />

      <div>
        <Input placeholder="Input field" aria-label="Input field" />
        <Textarea placeholder="Note — link, details…" aria-label="Note" />
      </div>

      <div>
        <AddButton>Add task</AddButton>
        <AddButton icon={<Icon name="plus" size={19} stroke={2.2} />}>Add project</AddButton>
      </div>

      <div className="flex flex-col gap-sp-4">
        <Button>Primary button</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Delete</Button>
        <Button variant="destructive">Delete permanently</Button>
        <Button disabled>Disabled</Button>
      </div>

      <div className="flex flex-wrap items-center gap-sp-4">
        <Pill
          onClick={() => {
            theme();
            setSheet(true);
          }}
        >
          Sheet
        </Pill>
        <Menu onOpenChange={(o) => o && theme()}>
          <MenuTrigger asChild>
            <Pill>Menu</Pill>
          </MenuTrigger>
          <MenuContent label="Task groupings">
            <MenuRadioGroup value={group} onValueChange={setGroup}>
              {GROUPS.map((g) => (
                <MenuRadioItem key={g.name} value={g.name}>
                  <Icon name={g.icon} />
                  <span>{g.name}</span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <Pill
          onClick={async () => {
            theme();
            const yes = await confirm({
              title: "Delete task?",
              text: "“Buy bread” will disappear from the list.",
              yes: "Delete",
              danger: true,
            });
            toast(yes ? "Deleted" : "Kept");
          }}
        >
          Confirm
        </Pill>
        <Pill onClick={() => toast("Saved")}>Toast</Pill>
      </div>

      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        title="Sheet"
        actions={
          <Menu>
            <MenuTrigger asChild>
              <Round aria-label="More">
                <Icon name="more" />
              </Round>
            </MenuTrigger>
            <MenuContent size="s" label="Task actions">
              <MenuItem onSelect={() => toast("Moved")}>
                <Icon name="tomorrow" />
                <span>Move to tomorrow</span>
              </MenuItem>
              <MenuItem danger onSelect={() => toast("Deleted")}>
                <Icon name="trash" />
                <span>Delete</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        }
      >
        <Input placeholder="What to do?" aria-label="What to do" />
        <Textarea placeholder="Note — link, details…" aria-label="Note" />
        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Task inside the sheet</p>
        <Card kind="task" className="text-body">
          Buy bread
        </Card>
        <div className="mt-sp-8">
          <Segmented label="Message type" options={SHOW} value={show} onChange={setShow} />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <p key={i} className="text-body text-ink2">
            Line {i + 1} so the sheet can scroll.
          </p>
        ))}
      </Sheet>
    </div>
  );
}
