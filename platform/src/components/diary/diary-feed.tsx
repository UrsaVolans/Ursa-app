// Дневник (#158): лента дней выбранного года, карточка «дата · ♡ · текст», правка в шторке.
// Одна запись на день, номер записи — сам день: вторая запись в тот же день правит первую.
import { useMemo, useState, useSyncExternalStore } from "react";
import { Icon, Svg } from "~/components/icons/icon";
import { SPHERE_ICONS } from "~/components/icons/paths";
import { Button, Round } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Textarea } from "~/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "~/components/ui/menu";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import type { Row } from "~/data/collections";
import { useCollection, useRecords } from "~/data/use-data";
import { type Day, today } from "~/lib/dates";
import { type DiaryItem, diaryFeed, randomHint } from "~/lib/diary";
import { dayLabel } from "~/lib/format";

type Entry = Row<"diary">;

const dateText = (day: Day, now: Day) => (day === now ? "Сегодня" : dayLabel(day, now));

// Подсказка выбирается в браузере, одна на открытие страницы: на сервере её нет
// (случайное число там и в браузере разное — иначе React ругается при гидратации).
let pickedHint: string | null = null;
const clientHint = () => (pickedHint ??= randomHint());
const noSubscribe = () => () => {};

export function DiaryFeed({ year }: { year: number }) {
  const { data } = useCollection("diary");
  const records = useRecords("diary");
  const now = today();
  const feed = useMemo(() => diaryFeed(data ?? [], year, now), [data, year, now]);
  const [editing, setEditing] = useState<Day | null>(null);
  const hint = useSyncExternalStore(noSubscribe, clientHint, () => "");

  /** Запись дня целиком: в день, чью запись удалили, — с чистого листа. */
  const write = (day: Day, patch: { text?: string; fav?: boolean }) => {
    const cur = (data ?? []).find((e) => e.id === day);
    const fresh = !cur || cur.deletedAt;
    records.save({
      id: day,
      day,
      ...(fresh ? { text: "", fav: false, mood: null, photoId: null } : {}),
      ...patch,
    });
  };

  const remove = async (item: DiaryItem<Entry>) => {
    const yes = await confirm({
      title: `Удалить запись за ${item.day === now ? "сегодня" : dayLabel(item.day, now)}?`,
      text: "Запись уйдёт из дневника. Вернуть можно из бэкапа или файла.",
      yes: "Удалить",
      danger: true,
    });
    if (!yes) return;
    records.remove(item.day);
    toast("Запись удалена");
  };

  const editItem = editing ? feed.find((i) => i.day === editing) : undefined;

  return (
    <>
      <div data-slot="diary-feed">
        {feed.length ? (
          feed.map((item) => (
            <DiaryCard
              key={item.day}
              item={item}
              now={now}
              hint={hint}
              onOpen={() => setEditing(item.day)}
              onFav={() => write(item.day, { fav: !item.entry?.fav })}
              onDelete={() => void remove(item)}
            />
          ))
        ) : (
          <p data-slot="soon">В {year} году записей нет</p>
        )}
      </div>

      <Sheet
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing ? dateText(editing, now) : ""}
      >
        {editing ? (
          <DiaryForm
            key={editing}
            text={editItem?.entry?.text ?? ""}
            hint={hint}
            onSave={(text) => {
              const before = editItem?.entry?.text ?? "";
              if (text !== before && (text || editItem?.entry)) write(editing, { text });
              setEditing(null);
            }}
          />
        ) : null}
      </Sheet>
    </>
  );
}

function DiaryCard({
  item,
  now,
  hint,
  onOpen,
  onFav,
  onDelete,
}: {
  item: DiaryItem<Entry>;
  now: Day;
  hint: string;
  onOpen: () => void;
  onFav: () => void;
  onDelete: () => void;
}) {
  const { day, entry } = item;
  const fav = !!entry?.fav;
  const text = entry?.text ?? "";
  return (
    <article data-slot="diary-card" data-day={day} aria-label={dateText(day, now)}>
      <div data-slot="diary-top">
        <span data-slot="diary-date">{dateText(day, now)}</span>
        <button
          type="button"
          data-slot="diary-fav"
          aria-label="Любимый день"
          aria-pressed={fav}
          onClick={onFav}
        >
          <Svg inner={SPHERE_ICONS.heart} size={20} stroke={2} />
        </button>
        {entry ? (
          <Menu>
            <MenuTrigger asChild>
              <Round
                size="m"
                className="diary-more bg-transparent shadow-none aria-expanded:bg-transparent aria-expanded:text-ink3"
                aria-label="Действия с записью"
              >
                <Icon name="moreThin" size={20} stroke={2} />
              </Round>
            </MenuTrigger>
            <MenuContent label="Действия с записью" size="s" className="w-mspop-w">
              <MenuItem onSelect={onOpen}>
                <Icon name="edit" size={20} />
                <span>Изменить</span>
              </MenuItem>
              <MenuItem danger onSelect={onDelete}>
                <Icon name="trash" size={20} />
                <span>Удалить</span>
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
      </div>
      <button
        type="button"
        data-slot="diary-text"
        className={text ? undefined : "empty"}
        onClick={onOpen}
      >
        {text || hint}
      </button>
    </article>
  );
}

function DiaryForm({
  text: initial,
  hint,
  onSave,
}: {
  text: string;
  hint: string;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <form
      data-slot="diary-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(text.trim());
      }}
    >
      <Textarea
        aria-label="Запись дня"
        rows={8}
        placeholder={hint}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-sp-6">
        <Button type="submit">Сохранить</Button>
      </div>
    </form>
  );
}
