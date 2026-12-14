// Settings sheet (P5.13): theme, data summary, download / upload / clear.
// Reference: #settings in app/index.html and app/js/settings.js.
// Scheduled backups belong to P6; summary shows "ещё не было" (none yet).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  dataSummaryFn,
  exportSnapshotFn,
  importSnapshotFn,
  previewImportFn,
  wipeDataFn,
} from "~/data/snapshot-fns";
import { refreshAll, useCloud, useCollection, useRecords } from "~/data/use-data";
import { fmtTime } from "~/lib/format";
import { SCHEMA, exportFileName, importConfirmText, planTotal } from "~/lib/snapshot";
import { type Skin, applySkin, DEFAULT_SKIN, isSkin, SKINS } from "~/lib/skin";
import { Button } from "~/components/ui/button";
import { confirm } from "~/components/ui/confirm";
import { Sheet } from "~/components/ui/sheet";
import { toast } from "~/components/ui/toast";
import { Segmented } from "~/components/ui/segmented";
import { VARIANTS, type VariantName } from "~/lib/variants";
import { AgentsSection } from "./agents-section";
import { ScreenInfo } from "./screen-info";
import { useVariant } from "./use-variant";

/** SSR sets the initial skin on <html>, so read it directly to avoid flashing theme B. */
function initialSkin(): Skin {
  if (typeof document === "undefined") return DEFAULT_SKIN;
  const current = document.documentElement.dataset.skin;
  return isSkin(current) ? current : DEFAULT_SKIN;
}

/** localStorage may throw in private browsing — fall back to defaults. */
function readLocal(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function SettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const cloud = useCloud(["settings"]);
  const settingsQ = useCollection("settings");
  const { save } = useRecords("settings");
  const summary = useQuery({
    queryKey: ["data-summary"],
    queryFn: () => dataSummaryFn(),
    enabled: open,
    staleTime: 15_000,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [skin, setSkin] = useState<Skin>(initialSkin);
  const [photoDemo, setPhotoDemo] = useState(() => readLocal("lifeapp.photoDemo") !== "off");
  const [msFill, setMsFill] = useState(() => readLocal("lifeapp.msFill") === "b");
  const [exportedAt, setExportedAt] = useState<string | null>(null);

  const settingsRow = (settingsQ.data ?? []).find((s) => s.id === "main" && !s.deletedAt);
  const lastExport = exportedAt ?? summary.data?.lastExportAt ?? null;
  const info = !summary.data
    ? "Открываю…"
    : [
        `Записей: ${summary.data.records}`,
        "Последний бэкап: ещё не было",
        `Последнее «Скачать всё»: ${lastExport ? fmtTime(lastExport) : "ещё не было"}`,
      ].join(" · ");
  const status = cloud.ok
    ? `Данные хранятся в облаке приложения · версия схемы ${SCHEMA}`
    : `Облако не отвечает (${cloud.reason}) — изменения сейчас не сохраняются · версия схемы ${SCHEMA}`;

  function chooseTheme(id: Skin) {
    applySkin(id);
    setSkin(id);
    if (!cloud.ok) {
      toast("Тема включена, но не сохранится: облако не на связи");
      return;
    }
    if (settingsRow?.theme === id) return;
    save({ id: "main", theme: id });
  }

  function togglePhoto() {
    const next = !photoDemo;
    setPhotoDemo(next);
    try {
      localStorage.setItem("lifeapp.photoDemo", next ? "on" : "off");
    } catch {
      /* Safe to ignore: demo preview only */
    }
  }

  function toggleMsFill() {
    const next = !msFill;
    setMsFill(next);
    try {
      localStorage.setItem("lifeapp.msFill", next ? "b" : "a");
    } catch {
      /* See above */
    }
  }

  async function download() {
    try {
      const dump = await exportSnapshotFn();
      const name = exportFileName();
      saveFile(name, JSON.stringify(dump, null, 1));
      toast(`Файл сохранён: ${name}`);
      const at = new Date();
      setExportedAt(at.toISOString());
      if (cloud.ok) save({ id: "main", lastExportAt: at });
    } catch (e) {
      console.error(e);
      toast("Не получилось скачать");
    }
  }

  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    let obj: unknown;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      toast("Это не файл Ursa App: не читается");
      return;
    }
    let preview: Awaited<ReturnType<typeof previewImportFn>>;
    try {
      preview = await previewImportFn({ data: { dump: obj } });
    } catch {
      toast("Это не файл Ursa App");
      return;
    }
    if (!preview.ok) {
      toast(
        preview.error === "newer"
          ? "Файл из более новой версии приложения"
          : "Это не файл Ursa App",
      );
      return;
    }
    const total = planTotal(preview.plan);
    if (preview.plan.add + preview.plan.upd === 0) {
      toast(total ? "Всё из файла уже есть — менять нечего" : "В файле нет записей");
      return;
    }
    onOpenChange(false);
    const ok = await confirm({
      title: "Загрузить из файла?",
      text: importConfirmText(preview.plan),
      yes: "Загрузить",
    });
    if (!ok) return;
    try {
      const res = await importSnapshotFn({ data: { dump: obj } });
      await refreshAll(qc);
      toast(`Готово: загружено ${res.done} из ${res.total}`);
    } catch (e) {
      console.error(e);
      toast("Не получилось загрузить");
    }
  }

  async function wipe() {
    if (!cloud.ok) {
      toast(`Облако не на связи (${cloud.reason}) — ничего не сохраняю`);
      return;
    }
    const n = summary.data?.records ?? 0;
    onOpenChange(false);
    const first = await confirm({
      title: "Стереть все записи?",
      text: `Сотрётся записей: ${n}. Бэкапы и настройки останутся — из них и из скачанного файла всё можно вернуть.`,
      yes: "Дальше",
      danger: true,
    });
    if (!first) return;
    const second = await confirm({
      title: "Точно стереть?",
      text: "В самом приложении это не отменить. Вернуть можно только загрузкой файла или из бэкапа.",
      yes: "Да, стереть всё",
      danger: true,
    });
    if (!second) return;
    try {
      await wipeDataFn();
      await refreshAll(qc);
      toast("Стёрто. Бэкапы на месте");
    } catch (e) {
      console.error(e);
      toast("Не получилось стереть");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Настройки">
      <p className="mt-sp-3 mb-sp-5 text-small text-ink2">Тема</p>
      <div data-slot="themes">
        {SKINS.map((id) => (
          <button
            key={id}
            type="button"
            data-slot="theme"
            aria-pressed={skin === id}
            onClick={() => chooseTheme(id)}
          >
            <div data-slot="theme-mini" data-skin={id}>
              <i style={{ width: "70%" }} />
              <i />
              <i />
            </div>
            Тема {id}
          </button>
        ))}
      </div>
      <Toggle
        checked={photoDemo}
        onClick={togglePhoto}
        title="Пример: фото в кружках дней"
        hint="Твои фото из дневника — только посмотреть, как будет"
      />
      <Toggle
        checked={msFill}
        onClick={toggleMsFill}
        title="Этапы: заливка слева направо"
        hint="Вариант б — подряд по количеству; выключено — вариант а, по делениям с «дырками»"
      />
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Варианты — пока выбираем</p>
      {(Object.keys(VARIANTS) as VariantName[]).map((name) => (
        <VariantRow key={name} name={name} />
      ))}
      <p className="mt-sp-8 mb-sp-5 text-small text-ink2">Данные</p>
      <div data-slot="datacard">
        <p data-slot="datainfo">{info}</p>
        <Button onClick={() => void download()}>Скачать всё</Button>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          Загрузить из файла
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button
          variant="danger"
          disabled={cloud.ok && summary.data?.records === 0}
          onClick={() => void wipe()}
        >
          Стереть всё
        </Button>
      </div>
      <AgentsSection closeSheet={() => onOpenChange(false)} />
      <p className="mt-sp-8 text-small leading-[1.5] text-ink3">{status}</p>
      <ScreenInfo />
    </Sheet>
  );
}

function Toggle({
  checked,
  onClick,
  title,
  hint,
}: {
  checked: boolean;
  onClick: () => void;
  title: string;
  hint: string;
}) {
  return (
    <button type="button" data-slot="toggle" role="switch" aria-checked={checked} onClick={onClick}>
      <span>
        {title}
        <small>{hint}</small>
      </span>
      <i data-slot="sw" aria-hidden="true" />
    </button>
  );
}

/** Experimental UI variant from Variant 2, stored per device (src/lib/variants.ts). */
function VariantRow({ name }: { name: VariantName }) {
  const [value, setValue] = useVariant(name);
  const def = VARIANTS[name];
  return (
    <div data-slot="variant" data-variant={name} className="mb-sp-7">
      <p className="text-ui text-ink">{def.title}</p>
      <small className="mb-sp-4 block text-small text-ink3">{def.hint}</small>
      <Segmented
        label={def.title}
        options={def.options.map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}

function saveFile(name: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
