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
  { value: "all", label: "Все" },
  { value: "tasks", label: "Задачи" },
  { value: "habits", label: "Привычки" },
];

// "Сегодня" (Today) groupings — matches MODES in app/js/today.js
const GROUPS = [
  { name: "Утро · день · вечер", icon: "modeParts" },
  { name: "По сферам", icon: "modeSpheres" },
  { name: "По проектам", icon: "modeProjects" },
  { name: "Сейчас и Потом", icon: "modeNow" },
] as const;

export function ComponentsDemo({ skin }: { skin: Skin }) {
  const [show, setShow] = useState<Show>("all");
  const [sheet, setSheet] = useState(false);
  const [group, setGroup] = useState<string>(GROUPS[0].name);
  const [pressed, setPressed] = useState(true);
  const theme = () => applySkin(skin);

  return (
    <div className="flex flex-col gap-sp-6">
      <Notice>Облако не ответило. Смотреть можно, но изменения сейчас не сохраняются.</Notice>

      <Card>
        <div className="text-h3 font-bold">Карточка</div>
        <div className="text-small text-ink3">Card</div>
      </Card>
      <Card kind="task" className="text-body">
        Карточка дела — kind=&quot;task&quot;
      </Card>

      <div className="flex items-center gap-sp-5">
        <Pill>Таблетка</Pill>
        <Round aria-label="Круглая кнопка">
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
        <Round size="m" aria-label="Поменьше у части дня">
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
        <Round
          size="sm"
          aria-label="Поменьше в шторке"
          aria-pressed={pressed}
          onClick={() => setPressed((p) => !p)}
        >
          <Icon name="plus" size={19} stroke={2.2} />
        </Round>
      </div>

      <Segmented label="Что показывать" options={SHOW} value={show} onChange={setShow} />

      <div>
        <Input placeholder="Поле ввода" aria-label="Поле ввода" />
        <Textarea placeholder="Заметка — ссылка, подробности…" aria-label="Заметка" />
      </div>

      <div>
        <AddButton>Добавить задачу</AddButton>
        <AddButton icon={<Icon name="plus" size={19} stroke={2.2} />}>Добавить проект</AddButton>
      </div>

      <div className="flex flex-col gap-sp-4">
        <Button>Главная кнопка</Button>
        <Button variant="ghost">Призрачная</Button>
        <Button variant="danger">Удалить</Button>
        <Button variant="destructive">Удалить насовсем</Button>
        <Button disabled>Недоступна</Button>
      </div>

      <div className="flex flex-wrap items-center gap-sp-4">
        <Pill
          onClick={() => {
            theme();
            setSheet(true);
          }}
        >
          Шторка
        </Pill>
        <Menu onOpenChange={(o) => o && theme()}>
          <MenuTrigger asChild>
            <Pill>Меню</Pill>
          </MenuTrigger>
          <MenuContent label="Группировка дел">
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
              title: "Удалить дело?",
              text: "«Купить хлеб» исчезнет из списка.",
              yes: "Удалить",
              danger: true,
            });
            toast(yes ? "Удалено" : "Не удаляем");
          }}
        >
          Подтверждение
        </Pill>
        <Pill onClick={() => toast("Сохранено")}>Тост</Pill>
      </div>

      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        title="Шторка"
        actions={
          <Menu>
            <MenuTrigger asChild>
              <Round aria-label="Ещё">
                <Icon name="more" />
              </Round>
            </MenuTrigger>
            <MenuContent size="s" label="Действия с делом">
              <MenuItem onSelect={() => toast("Перенесено")}>
                <Icon name="tomorrow" />
                <span>Перенести на завтра</span>
              </MenuItem>
              <MenuItem danger onSelect={() => toast("Удалено")}>
                <Icon name="trash" />
                <span>Удалить</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        }
      >
        <Input placeholder="Что сделать?" aria-label="Что сделать" />
        <Textarea placeholder="Заметка — ссылка, подробности…" aria-label="Заметка" />
        <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Дело внутри шторки</p>
        <Card kind="task" className="text-body">
          Купить хлеб
        </Card>
        <div className="mt-sp-8">
          <Segmented label="Тип сообщения" options={SHOW} value={show} onChange={setShow} />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <p key={i} className="text-body text-ink2">
            Строка {i + 1}, чтобы шторку можно было прокрутить.
          </p>
        ))}
      </Sheet>
    </div>
  );
}
