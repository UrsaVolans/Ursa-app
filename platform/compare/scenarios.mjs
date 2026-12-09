// Сценарии одинаковы для прототипа и новой версии: ищем по подписям, которые видит человек.
const btn = (p, name, o = {}) => p.getByRole('button', { name, ...o }).first();
const wait = (p, ms = 350) => p.waitForTimeout(ms);
export const click = async (p, loc) => { await loc.scrollIntoViewIfNeeded(); await loc.click({ timeout: 6000 }); await wait(p); };
const nav = (p, name) => p.getByRole('navigation', { name: 'Разделы' }).getByText(name, { exact: true }).first();
const hold = async (p, loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await wait(p, 750); await p.mouse.up(); await wait(p, 500); };
const day = (p, n) => click(p, btn(p, new RegExp('^' + n + ' декабрь')));
const mode = async (p, name) => { await click(p, btn(p, /^Группировка/)); await click(p, p.getByRole('menuitemradio', { name }).first()); };
const scrollEnd = async p => { await p.evaluate(() => { window.scrollTo(0, 99999); document.querySelectorAll('.sheet.on, [data-slot=sheet]').forEach(e => { e.scrollTop = 99999; }); }); await wait(p, 400); };
const openProject = async (p, name = 'Огород на балконе') => { await click(p, nav(p, 'Проекты')); await click(p, p.getByText(name, { exact: true }).first()); await wait(p, 600); };
const openTask = (p, t) => click(p, p.getByText(t, { exact: true }).first());
const closeTop = async p => { const c = p.getByRole('button', { name: 'Закрыть' }).last(); if (await c.count()) await click(p, c); else await p.keyboard.press('Escape'); };
const noteCard = (p, text) => click(p, p.getByText(text).first());

// [имя, шаги, шаги в конце (чтобы вернуть как было)]
export const SCENARIOS = [
  ['01-today', async p => {}],
  ['02-today-bottom', async p => { await scrollEnd(p); }],
  ['03-mode-menu', async p => { await click(p, btn(p, /^Группировка/)); }],
  ['04-mode-spheres', async p => { await mode(p, /По сферам/); }, async p => { await mode(p, /Утро · день · вечер/); }],
  ['05-mode-projects', async p => { await mode(p, /По проектам/); }, async p => { await mode(p, /Утро · день · вечер/); }],
  ['06-mode-now', async p => { await mode(p, /Сейчас и Потом/); }, async p => { await mode(p, /Утро · день · вечер/); }],
  ['07-filter-tasks', async p => { await click(p, btn(p, 'Задачи', { exact: true })); }, async p => { await click(p, btn(p, 'Все', { exact: true })); }],
  ['08-filter-habits', async p => { await click(p, btn(p, 'Привычки', { exact: true })); }, async p => { await click(p, btn(p, 'Все', { exact: true })); }],
  ['09-day-yesterday', async p => { await day(p, 8); }],
  ['10-day-tomorrow', async p => { await day(p, 10); }],
  ['11-day-empty', async p => { await day(p, 14); }],
  ['12-inbox', async p => { await click(p, btn(p, /^Входящие и когда-нибудь/)); }],
  ['13-inbox-sort', async p => { await click(p, btn(p, /^Входящие и когда-нибудь/)); await click(p, btn(p, 'Сортировать')); }],
  ['14-task-new', async p => { await click(p, btn(p, 'Добавить в «Утро»')); }],
  ['15-task-new-more', async p => { await click(p, btn(p, 'Добавить в «Утро»')); await click(p, btn(p, 'Ещё')); }],
  ['16-task-edit', async p => { await openTask(p, 'Позвонить в банк'); }],
  ['17-task-edit-note', async p => { await openTask(p, 'Полить рассаду'); }],
  ['18-task-edit-time', async p => { await openTask(p, 'Полить рассаду'); await click(p, btn(p, /^\d+м$|^30м/)); }],
  ['19-task-edit-project-menu', async p => { await openTask(p, 'Полить рассаду'); await click(p, btn(p, /Огород на балконе|Без проекта/)); }],
  ['20-task-edit-more', async p => { await openTask(p, 'Позвонить в банк'); await click(p, btn(p, 'Ещё')); }],
  ['21-task-delete-confirm', async p => { await openTask(p, 'Позвонить в банк'); await click(p, btn(p, 'Ещё')); await click(p, p.getByRole('menuitem', { name: 'Удалить' }).first()); }],
  ['22-habit-new', async p => { await click(p, btn(p, 'Добавить в «Утро»')); await click(p, btn(p, 'Привычка', { exact: true })); }],
  ['23-habit-new-count', async p => { await click(p, btn(p, 'Добавить в «Утро»')); await click(p, btn(p, 'Привычка', { exact: true })); await click(p, p.getByText('По разам', { exact: true }).first()); }],
  ['24-habit-new-time', async p => { await click(p, btn(p, 'Добавить в «Утро»')); await click(p, btn(p, 'Привычка', { exact: true })); await click(p, p.getByText('По времени', { exact: true }).first()); }],
  ['25-habit-new-amount-quit', async p => { await click(p, btn(p, 'Добавить в «Утро»')); await click(p, btn(p, 'Привычка', { exact: true })); await click(p, p.getByText('По количеству', { exact: true }).first()); await click(p, btn(p, 'Бросить')); }],
  ['26-habit-edit', async p => { await click(p, p.getByText('Вода', { exact: true }).first()); }],
  ['27-habit-edit-bottom', async p => { await click(p, p.getByText('Вода', { exact: true }).first()); await scrollEnd(p); }],
  ['28-habit-mark', async p => { const v = p.locator('[aria-label^="Отметить"][aria-pressed], .hval').nth(0); await hold(p, p.getByLabel(/^Отметить|^Снять/).filter({ hasText: /^\d/ }).first()); }],
  ['30-projects-big', async p => { await click(p, nav(p, 'Проекты')); }],
  ['31-projects-bottom', async p => { await click(p, nav(p, 'Проекты')); await scrollEnd(p); }],
  ['32-projects-grid', async p => { await click(p, nav(p, 'Проекты')); await click(p, btn(p, 'Сетка в две колонки')); }, async p => { await click(p, btn(p, 'Крупные карточки')); }],
  ['33-projects-next-year', async p => { await click(p, nav(p, 'Проекты')); await click(p, p.getByRole('group', { name: 'Год' }).getByText(String(new Date().getFullYear() + 1)).first()); }],
  ['34-project-new', async p => { await click(p, nav(p, 'Проекты')); await click(p, btn(p, /Добавить проект/)); }],
  ['35-project-screen', async p => { await openProject(p); }],
  ['36-project-screen-mid', async p => { await openProject(p); await p.evaluate(() => window.scrollBy(0, 650)); await wait(p, 400); }],
  ['37-project-screen-bottom', async p => { await openProject(p); await scrollEnd(p); }],
  ['38-project-no-cover', async p => { await openProject(p, 'Ремонт кухни'); }],
  ['39-project-edit', async p => { await openProject(p); await click(p, btn(p, 'Настройки проекта')); }],
  ['40-project-edit-bottom', async p => { await openProject(p); await click(p, btn(p, 'Настройки проекта')); await scrollEnd(p); }],
  ['41-project-icon-picker', async p => { await openProject(p); await click(p, btn(p, 'Настройки проекта')); await click(p, btn(p, 'Выбрать иконку')); }],
  ['42-project-note-new', async p => { await openProject(p); await click(p, btn(p, /Добавить заметку/)); }],
  ['43-project-note-edit', async p => { await openProject(p); await noteCard(p, 'Ящики привезли'); }],
  ['44-project-photo-view', async p => { await openProject(p); await click(p, p.locator('img[alt^="Фото"]').first()); }],
  ['50-spheres', async p => { await click(p, nav(p, 'Сферы')); }],
  ['51-sphere-edit', async p => { await click(p, nav(p, 'Сферы')); await click(p, p.getByText('Дом', { exact: true }).first()); }],
  ['52-sphere-new', async p => { await click(p, nav(p, 'Сферы')); await click(p, btn(p, /Добавить сферу/)); }],
  ['60-diary', async p => { await click(p, nav(p, 'Дневник')); }],
  ['70-settings', async p => { await click(p, btn(p, 'Настройки')); }],
  ['71-settings-bottom', async p => { await click(p, btn(p, 'Настройки')); await scrollEnd(p); }],
  ['72-settings-wipe-confirm', async p => { await click(p, btn(p, 'Настройки')); await click(p, btn(p, 'Стереть всё')); }, async p => { await click(p, btn(p, 'Отмена')); }],
  ['80-feedback', async p => { await click(p, btn(p, 'Идея или баг')); }],
  ['81-feedback-idea', async p => { await click(p, btn(p, 'Идея или баг')); await click(p, btn(p, 'Идея', { exact: true })); }]
];
