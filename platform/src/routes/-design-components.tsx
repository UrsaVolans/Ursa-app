// Component samples for the /design page. e2e/parts.webkit.test.ts measures them in both themes.
import { useState } from "react";
import { Icon } from "~/components/icons/icon";
import { AddButton } from "~/components/ui/add-button";
import { Button, Pill, Round } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Chip } from "~/components/ui/chip";
import { confirm } from "~/components/ui/confirm";
import { Field, Input, Textarea } from "~/components/ui/field";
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
import { FormHead, Sheet, SheetBody, SheetFrame } from "~/components/ui/sheet";
import { Stepper } from "~/components/ui/stepper";
import { Switch } from "~/components/ui/switch";
import { toast } from "~/components/ui/toast";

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

export function ComponentsDemo() {
  const [show, setShow] = useState<Show>("all");
  const [sheet, setSheet] = useState(false);
  const [group, setGroup] = useState<string>(GROUPS[0].name);
  const [pressed, setPressed] = useState(true);
  const [form, setForm] = useState(false);
  const [name, setName] = useState("");
  const [chip, setChip] = useState(true);
  const [count, setCount] = useState(3);
  const [on, setOn] = useState(true);

  return (
    <div className="flex flex-col gap-sp-6">
      <Notice
        icon="cloudOff"
        title="No connection"
        text="Changes will not be saved"
        action={{ label: "Try again", run: () => toast("Connected") }}
      />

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

      <div className="flex flex-wrap items-center gap-sp-4">
        <Chip on={chip} color="var(--sphere-2)" onClick={() => setChip((v) => !v)}>
          Chosen
        </Chip>
        <Chip on={false} color="var(--sphere-7)">
          Not chosen
        </Chip>
        <Chip disabled>Off</Chip>
      </div>

      <div className="flex items-center gap-sp-7">
        <Stepper label="Times a day" value={count} onChange={setCount} min={1} max={9} />
        <Switch aria-label="Sample switch" checked={on} onChange={setOn} />
      </div>

      <div>
        <Field label="Label">
          <Input placeholder="Input field" />
        </Field>
        <Field label="With an error" error="Enter a number">
          <Input defaultValue="abc" aria-invalid />
        </Field>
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
        <Button disabled>Disabled</Button>
      </div>

      <div className="flex flex-wrap items-center gap-sp-4">
        <Pill onClick={() => setSheet(true)}>Sheet</Pill>
        <Pill onClick={() => setForm(true)}>Form</Pill>
        <Menu>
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
        <Pill
          onClick={() =>
            toast("Note deleted", { action: { label: "Undo", run: () => toast("Returned") } })
          }
        >
          Toast with an action
        </Pill>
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
            <MenuContent label="Task actions">
              <MenuItem onSelect={() => toast("Moved")}>
                <Icon name="calendar" />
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

      <SheetFrame open={form} onOpenChange={setForm} split>
        <FormHead title="Form" disabled={!name.trim()} onSave={() => setForm(false)}>
          <Menu>
            <MenuTrigger asChild>
              <Round aria-label="Form actions" className="bg-transparent text-ink2 shadow-none">
                <Icon name="more" size={20} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Form actions">
              <MenuItem>
                <Icon name="calendar" />
                <span>
                  Move to tomorrow
                  <small>Only this one</small>
                </span>
              </MenuItem>
              <MenuItem danger>
                <Icon name="trash" />
                <span>Delete</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        </FormHead>
        <SheetBody className="pt-sp-6">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </SheetBody>
      </SheetFrame>
    </div>
  );
}
