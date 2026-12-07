// Образцы компонентов (П3.1) для страницы /design — в каждой теме.
// Шторка, меню и подтверждение открываются поверх всей страницы, поэтому перед открытием
// вся страница на время переключается в тему этого блока (без сохранения в настройки).
import { useState } from "react";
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

const GROUPS = ["По частям дня", "По сферам", "По проектам", "Без группировки"];

// Значки — временные, настоящие придут с П3.2 (#188)
const Plus = () => (
  <svg
    width="19"
    height="19"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const Dots = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);
const Trash = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
  </svg>
);
const Calendar = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </svg>
);

export function ComponentsDemo({ skin }: { skin: Skin }) {
  const [show, setShow] = useState<Show>("all");
  const [sheet, setSheet] = useState(false);
  const [group, setGroup] = useState(GROUPS[0]!);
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
          <Plus />
        </Round>
        <Round size="m" aria-label="Поменьше">
          <Plus />
        </Round>
        <Round
          size="m"
          aria-label="Нажатая"
          aria-pressed={pressed}
          onClick={() => setPressed((p) => !p)}
        >
          <Plus />
        </Round>
      </div>

      <Segmented label="Что показывать" options={SHOW} value={show} onChange={setShow} />

      <div>
        <Input placeholder="Поле ввода" aria-label="Поле ввода" />
        <Textarea placeholder="Заметка — ссылка, подробности…" aria-label="Заметка" />
      </div>

      <div>
        <AddButton>Добавить задачу</AddButton>
        <AddButton icon={<Plus />}>Добавить проект</AddButton>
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
                <MenuRadioItem key={g} value={g}>
                  <span>{g}</span>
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
                <Dots />
              </Round>
            </MenuTrigger>
            <MenuContent size="s" label="Действия с делом">
              <MenuItem onSelect={() => toast("Перенесено")}>
                <Calendar />
                <span>Перенести на завтра</span>
              </MenuItem>
              <MenuItem danger onSelect={() => toast("Удалено")}>
                <Trash />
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
