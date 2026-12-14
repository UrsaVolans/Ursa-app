# Сверка прототипа и новой версии (П5.15а)

Скрипты снимают одни и те же экраны и шторки в прототипе (`app/`) и в новой версии
(`platform/`) на одинаковых **выдуманных** данных, в трёх темах, на ширине 390 px.
Всё, что создаётся, лежит в `compare/.work/` (не в git).

## Файлы

- `make-snapshot.mjs` — выдуманный файл «Скачать всё» (89 записей).
- `setup.mjs proto|next` — вход и загрузка файла кнопкой «Загрузить из файла».
  Если данные уже на месте, принимает тост «уже есть» и всё равно пишет `state-*.json`.
- `scenarios.mjs` — сценарии (экраны и шторки) по подписям, которые видит человек.
  Тап вместо click (у карточек долгий тап для перетаскивания). Навигация — `link` или `button`.
- `run.mjs proto|next [шаблон]` — прогон по трём темам; снимки и метрики DOM (`.json`) в `.work/out/<версия>/<тема>/`.
  Между сценариями сбрасывает `lifeapp.screen` и открывает «Сегодня».
- `metrics.mjs` — метрики DOM: положение, размер, цвет, шрифт, скругление, тень у кнопок, ссылок, заголовков, полей, текстов и значков; допуск 1 px.
- `diff.mjs [шаблон]` — попарное сравнение для **всех** сценариев: пиксели (`pixelmatch`, порог 0,5 %) и метрики. Пиксели с порогом 0,1 пропускают тонкие различия цвета, поэтому «совпало» — только когда совпало и то, и другое.
  Сценарии из `NOT_COMPARED` (`scenarios.mjs`) не снимаются и не сравниваются: долгий тап is checked by the owner on an iPhone (#203), а шаг сценария меняет данные.
- `create-db.mjs` — пустая база `ursa_shots`, только если её ещё нет (ничего не удаляет).
- `lib.mjs` — WebKit 390×844, порты 3200/3300.

## Как поднять (из `platform/`, всё локально)

Порты 3200 (прототип) и 3300 (новая версия). Port 3000 is the maintainer's dev server; do not touch it.
Новая версия запускается **из своей рабочей копии** (`git worktree`).

```bash
bun install
cp <основная-папка-проекта>/platform/.env .env        # адрес Postgres, выдуманный пароль
bun compare/create-db.mjs                               # пустая база ursa_shots, если её нет
DATABASE_URL=<адрес из вывода> bun --bun drizzle-kit migrate
# URSA_PASSWORD для этих серверов — ursa-shots-password (см. lib.mjs)
bun compare/make-snapshot.mjs

mkdir -p compare/.work/proto-data
DATA_DIR=compare/.work/proto-data URSA_PASSWORD=ursa-shots-password PORT=3200 bun ../server/server.js

DATABASE_URL=<ursa_shots> URSA_PASSWORD=ursa-shots-password bun --bun vite dev --host 127.0.0.1 --port 3300 --strictPort

bun compare/setup.mjs proto && bun compare/setup.mjs next
bun compare/run.mjs proto && bun compare/run.mjs next
bun compare/diff.mjs
```

Опционально один сценарий: `bun compare/run.mjs proto 01-today`.

Заметка: сервер прототипа ставит cookie с флагом `Secure`, а WebKit не хранит такие по http, поэтому `setup.mjs`
берёт cookie запросом и кладёт в браузер вручную. Новая версия входит обычной формой.
