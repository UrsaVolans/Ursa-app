// npm install && npx playwright install webkit && npm run test:habits
// Проверка #80 (11.1): привычки — данные и шторка создания/правки. WebKit, iPhone 390×844, выдуманные данные, API заменено памятью.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright';

const appDir = fileURLToPath(new URL('../app/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://local').pathname;
  const file = path.join(appDir, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!file.startsWith(appDir)) { res.writeHead(404); res.end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

// 0. стили шторки — только переменными дизайн-системы, без «голых» px
const css = fs.readFileSync(path.join(appDir, 'css/habits.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
assert.equal(/\d(?:\.\d+)?px/.test(css), false, 'В habits.css нет «голых» px');
console.log('OK: в стилях шторки нет «голых» px');

const stamp = '2026-11-01T09:00:00.000Z';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['spheres/sphere-a', { id: 'sphere-a', title: 'Здоровье', color: '#4CC38A', icon: 'heart', order: 1, createdAt: stamp, updatedAt: stamp }],
  ['spheres/sphere-b', { id: 'sphere-b', title: 'Дом', color: '#F2B730', icon: 'home', order: 2, createdAt: stamp, updatedAt: stamp }],
  ['projects/project-a', { id: 'project-a', title: 'Выдуманный проект', status: 'active', year: new Date().getFullYear(), order: 1, icon: 'star', sphereIds: ['sphere-a'], createdAt: stamp, updatedAt: stamp }],
  ['tasks/task-a', { id: 'task-a', title: 'Выдуманное дело', status: 'open', dayPart: 'any', order: 1, date: null, createdAt: stamp, updatedAt: stamp }]
]);

let browser;
const errors = [];
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url());
    const json = value => route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) });
    if (url.pathname === '/api/doc') {
      const p = url.searchParams.get('path');
      if (req.method() === 'GET') return json(docs.has(p) ? { exists: true, data: docs.get(p) } : { exists: false });
      if (req.method() === 'PUT') { docs.set(p, req.postDataJSON()); return json({ ok: true }); }
      if (req.method() === 'DELETE') { docs.delete(p); return json({ ok: true }); }
    }
    if (url.pathname === '/api/collection') {
      const prefix = url.searchParams.get('name') + '/', out = [];
      for (const [p, data] of docs) if (p.startsWith(prefix)) out.push({ id: p.slice(prefix.length), data });
      return json({ docs: out });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });

  const tap = async locator => {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    assert.ok(box, 'Элемент виден для тапа: ' + locator);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const habitDocs = () => [...docs].filter(([k]) => k.startsWith('habits/')).map(([, v]) => v);
  const markDocs = () => [...docs].filter(([k]) => k.startsWith('habitMarks/'));
  const sheetOpen = id => page.evaluate(i => document.querySelector(i).classList.contains('on'), id);
  const openPlus = async () => { await tap(page.locator('#parts .add').first()); await page.waitForSelector('#taskEd.on'); };
  const chip = (box, text) => page.locator(`${box} button`, { hasText: new RegExp('^\\s*' + text + '\\s*$') });
  const toHabit = async () => { await tap(page.locator('#tKind [data-k=habit]')); await page.waitForSelector('#habitEd.on'); };
  const save = async () => { await tap(page.locator('#hbSave')); await page.waitForFunction(() => !document.querySelector('#habitEd').classList.contains('on')); await page.waitForTimeout(200); };

  // 1. переключатель «Дело / Привычка» — в «+» на «Сегодня», только при создании
  await openPlus();
  assert.equal(await page.locator('#tKind').isVisible(), true, 'В «+» на «Сегодня» есть переключатель «Дело / Привычка»');
  assert.deepEqual(await page.locator('#tKind button').allTextContents(), ['Дело', 'Привычка']);
  assert.equal(await page.locator('#tKind [data-k=task]').getAttribute('aria-pressed'), 'true', 'По умолчанию выбрано «Дело»');
  await page.keyboard.press('Escape');
  await page.evaluate(() => openTaskEd('task-a'));
  assert.equal(await page.locator('#tKind').isVisible(), false, 'У существующего дела переключателя нет');
  await page.keyboard.press('Escape');
  await page.evaluate(() => openTaskEd(null, 'any', 'inbox', {}));
  assert.equal(await page.locator('#tKind').isVisible(), false, 'Из входящих переключателя нет');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { show('project'); });
  await page.evaluate(() => openTaskEd(null, 'any', null, { projectId: 'project-a', date: null }));
  assert.equal(await page.locator('#tKind').isVisible(), false, 'На экране проекта переключателя пока нет (следующие шаги)');
  await page.keyboard.press('Escape');
  await page.evaluate(() => show('today'));
  console.log('OK: переключатель «Дело / Привычка» — только в «+» на «Сегодня» при создании');

  // 2. четыре типа: да/нет, по времени, по разам (бросить), по количеству
  await openPlus();
  await page.locator('#tTitle').fill('Выдуманная вода');
  await chip('#tPart', 'Вечер').tap();
  await toHabit();
  assert.equal(await page.locator('#hbName').inputValue(), 'Выдуманная вода', 'Название из шторки дела переносится');
  assert.equal(await chip('#hbPart', 'Вечер').getAttribute('aria-pressed'), 'true', 'Часть дня переносится');
  assert.equal(await page.locator('#hbGoalRow').isVisible(), false, 'У «да / нет» цели нет');
  await save();
  assert.equal(habitDocs().length, 1);
  assert.deepEqual(
    (({ title, kind, dir, goal, unit, weekdays, dayPart, projectId, archived }) => ({ title, kind, dir, goal, unit, weekdays, dayPart, projectId, archived }))(habitDocs()[0]),
    { title: 'Выдуманная вода', kind: 'yesno', dir: 'build', goal: 1, unit: '', weekdays: [0, 1, 2, 3, 4, 5, 6], dayPart: 'evening', projectId: null, archived: false });
  console.log('OK: «да / нет» — привычка в данных');

  await openPlus(); await toHabit();
  await page.locator('#hbName').fill('Выдуманное чтение');
  await tap(chip('#hbKinds', 'По времени'));
  assert.equal(await page.locator('#hbGoalRow').isVisible(), true, 'У «по времени» есть цель');
  assert.equal(await page.locator('#hbUnitFix').textContent(), 'мин');
  await page.locator('#hbGoal').fill('30');
  await save();
  const reading = habitDocs().find(h => h.title === 'Выдуманное чтение');
  assert.deepEqual([reading.kind, reading.goal, reading.unit], ['time', 30, 'мин']);
  console.log('OK: «по времени» — цель в минутах');

  await openPlus(); await toHabit();
  await page.locator('#hbName').fill('Выдуманный кофе');
  await tap(chip('#hbDir', 'Бросить'));
  await tap(chip('#hbKinds', 'По разам'));
  assert.equal(await page.locator('#hbGoalLabel').textContent(), 'Не больше в день', 'У «бросить» цель — предел');
  await page.locator('#hbGoal').fill('2');
  await save();
  const coffee = habitDocs().find(h => h.title === 'Выдуманный кофе');
  assert.deepEqual([coffee.kind, coffee.dir, coffee.goal], ['count', 'quit', 2]);
  console.log('OK: «по разам», «бросить»');

  await openPlus(); await toHabit();
  await page.locator('#hbName').fill('Выдуманные шаги');
  await tap(chip('#hbKinds', 'По количеству'));
  await page.locator('#hbGoal').fill('10000');
  await page.locator('#hbUnit').fill('шагов');
  for (const d of ['сб', 'вс']) await tap(chip('#hbDays', d));
  await tap(chip('#hbPart', 'Утро'));
  await tap(page.locator('#hbColors [data-c]').nth(5));
  await tap(chip('#hbSpheres', 'Здоровье'));
  await page.selectOption('#hbProjSel', 'project-a');
  assert.equal(await page.locator('#hbProjText').textContent(), 'Выдуманный проект');
  await save();
  const steps = habitDocs().find(h => h.title === 'Выдуманные шаги');
  assert.deepEqual([steps.kind, steps.goal, steps.unit, steps.weekdays, steps.dayPart, steps.sphereIds, steps.projectId], ['amount', 10000, 'шагов', [0, 1, 2, 3, 4], 'morning', ['sphere-a'], 'project-a']);
  assert.match(steps.color, /^#[0-9A-F]{6}$/i);
  assert.equal(new Set(habitDocs().map(h => h.color)).size, 4, 'Цвета новых привычек подбираются разные');
  console.log('OK: «по количеству» — единица, дни недели, часть дня, цвет, сфера, проект');

  // 3. проверки ввода
  await openPlus(); await toHabit();
  await tap(page.locator('#hbSave'));
  assert.equal(await sheetOpen('#habitEd'), true, 'Без названия не сохраняется');
  await page.locator('#hbName').fill('Выдуманная пустая');
  await tap(chip('#hbKinds', 'По разам')); await page.locator('#hbGoal').fill('0');
  await tap(page.locator('#hbSave'));
  assert.equal(await sheetOpen('#habitEd'), true, 'С нулевой целью не сохраняется');
  await page.locator('#hbGoal').fill('3');
  for (const d of ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']) await tap(chip('#hbDays', d));
  await tap(page.locator('#hbSave'));
  assert.equal(await sheetOpen('#habitEd'), true, 'Без дней недели не сохраняется');
  assert.equal(habitDocs().length, 4, 'Лишней привычки не появилось');
  console.log('OK: без названия, с нулевой целью и без дней недели не сохраняется');

  // 4. обратно в «Дело»: название и часть дня возвращаются
  await tap(chip('#hbPart', 'День'));
  await page.locator('#hbName').fill('Это на самом деле дело');
  await tap(page.locator('#hbKind [data-k=task]'));
  await page.waitForSelector('#taskEd.on');
  assert.equal(await page.locator('#tTitle').inputValue(), 'Это на самом деле дело');
  assert.equal(await chip('#tPart', 'День').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  console.log('OK: можно вернуться из привычки в дело, название не пропадает');

  // 5. правка сохраняется: тот же номер, другие значения; архив; удаление
  const steps0 = habitDocs().find(h => h.title === 'Выдуманные шаги');
  await page.evaluate(id => openHabitEd(id), steps0.id);
  await page.waitForSelector('#habitEd.on');
  assert.equal(await page.locator('#hbKind').isVisible(), false, 'При правке переключателя нет');
  assert.equal(await page.locator('#hbName').inputValue(), 'Выдуманные шаги');
  assert.equal(await page.locator('#hbGoal').inputValue(), '10000');
  assert.equal(await page.locator('#hbUnit').inputValue(), 'шагов');
  assert.equal(await chip('#hbKinds', 'По количеству').getAttribute('aria-pressed'), 'true');
  assert.equal(await chip('#hbDays', 'сб').getAttribute('aria-pressed'), 'false');
  assert.equal(await chip('#hbSpheres', 'Здоровье').getAttribute('aria-pressed'), 'true');
  await page.locator('#hbName').fill('Выдуманные шаги по парку');
  await page.locator('#hbGoal').fill('8000');
  await tap(chip('#hbDir', 'Бросить'));
  await save();
  const steps1 = habitDocs().find(h => h.id === steps0.id);
  assert.deepEqual([steps1.title, steps1.goal, steps1.dir, steps1.order], ['Выдуманные шаги по парку', 8000, 'quit', steps0.order]);
  assert.equal(habitDocs().length, 4, 'Правка не плодит записи');
  await page.evaluate(id => openHabitEd(id), steps0.id);
  await tap(page.locator('#hbArch'));
  await save();
  assert.equal(habitDocs().find(h => h.id === steps0.id).archived, true, 'В архив — сохраняется');
  await page.evaluate(id => openHabitEd(id), steps0.id);
  assert.equal(await page.locator('#hbArch').getAttribute('aria-checked'), 'true', 'Архив запоминается при повторном открытии');
  await tap(page.locator('#hbArch')); await save();
  assert.equal(habitDocs().find(h => h.id === steps0.id).archived, false);
  console.log('OK: правка сохраняется (тот же номер), архив включается и выключается');

  // 6. отметки: одна на привычку в день
  const day = await page.evaluate(() => todayKey());
  assert.equal(await page.evaluate(([id, d]) => setHabitMark(id, d, { value: 10 }), [reading.id, day]), true);
  assert.equal(await page.evaluate(([id, d]) => setHabitMark(id, d, { value: 25 }), [reading.id, day]), true);
  assert.equal(markDocs().length, 1, 'Повторная отметка правит ту же запись');
  assert.deepEqual((({ habitId, day, value, slip }) => ({ habitId, day, value, slip }))(markDocs()[0][1]), { habitId: reading.id, day, value: 25, slip: false });
  assert.equal(markDocs()[0][0], `habitMarks/${reading.id}_${day}`);
  await page.evaluate(([id, d]) => setHabitMark(id, '2026-11-02', { value: 1, slip: true }), [coffee.id, day]);
  assert.equal(markDocs().length, 2);
  assert.equal(await page.evaluate(() => setHabitMark('no-such-habit', '2026-11-02', { value: 1 })), false, 'Отметка несуществующей привычки не пишется');
  assert.equal(markDocs().length, 2);
  console.log('OK: отметка — одна на привычку в день, срыв и значение хранятся');

  // 7. шторка помещается в iPhone 390×844, поля — от 16 px, цели касания — от 40 px
  await page.evaluate(id => openHabitEd(id), steps0.id);
  await page.waitForSelector('#habitEd.on');
  await page.waitForTimeout(500);
  const fit = await page.evaluate(() => {
    const sheet = document.querySelector('#habitEd'), box = sheet.getBoundingClientRect();
    const bad = [...sheet.querySelectorAll('button, input, label, select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < box.left - 1 || r.right > box.right + 1); }).map(e => e.id || e.className || e.tagName);
    const small = [...sheet.querySelectorAll('input:not([hidden]), textarea')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id);
    const days = [...sheet.querySelectorAll('#hbDays button')].map(b => b.getBoundingClientRect().height);
    return { bad, small, scrollX: sheet.scrollWidth > sheet.clientWidth + 1, days, w: box.width };
  });
  assert.deepEqual(fit.bad, [], 'Ничего не вылезает за шторку');
  assert.deepEqual(fit.small, [], 'Поля ввода — не меньше 16 px');
  assert.equal(fit.scrollX, false, 'Горизонтальной прокрутки нет');
  assert.ok(fit.days.every(h => h >= 40) && fit.days.length === 7, 'Кнопки дней недели — не ниже 40 px');
  assert.ok(fit.w <= 390, 'Шторка не шире экрана');
  await tap(page.locator('#habitEd [data-close]'));
  console.log('OK: шторка помещается в iPhone 390 px');

  // 8. на «Сегодня» привычки показываются (11.2), «Задачи» их прячет
  await page.evaluate(() => show('today'));
  for (const f of ['all', 'habits']) {
    await tap(page.locator(`[data-f=${f}]`));
    assert.equal(await page.locator('#parts').innerText().then(t => t.includes('Выдуманное чтение')), true, 'Привычки на «Сегодня» видны, фильтр ' + f);
  }
  await tap(page.locator('[data-f=tasks]'));
  assert.equal(await page.locator('#parts').innerText().then(t => t.includes('Выдуманное чтение')), false, 'Фильтр «Задачи» прячет привычки');
  await tap(page.locator('[data-f=all]'));
  console.log('OK: на «Сегодня» привычки показываются');

  // 9. «Скачать всё» → «Стереть всё» → «Загрузить»: привычки и отметки возвращаются
  await tap(page.locator('#openSettings'));
  const dlPromise = page.waitForEvent('download');
  await tap(page.locator('#dlAll'));
  const dl = await dlPromise;
  const filePath = await dl.path();
  const dump = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(dump.data.habits.length, 4, 'В файле все привычки');
  assert.equal(dump.data.habitMarks.length, 2, 'В файле все отметки');
  console.log('OK: «Скачать всё» кладёт в файл привычки и отметки');
  const before = { habits: JSON.stringify(habitDocs().sort((a, b) => a.id.localeCompare(b.id))), marks: JSON.stringify(markDocs().map(([k, v]) => [k, v]).sort()) };
  await tap(page.locator('#wipe'));
  await tap(page.locator('#cfYes')); await page.waitForTimeout(300);
  await tap(page.locator('#cfYes')); await page.waitForTimeout(1200);
  assert.equal(habitDocs().length + markDocs().length, 0, 'После «Стереть всё» привычек и отметок нет');
  assert.equal(await page.evaluate(() => data.habits.size + data.habitMarks.size), 0);
  await page.evaluate(() => openSheet('settings'));
  await page.locator('#upFile').setInputFiles(filePath);
  await page.waitForSelector('#confirm.on');
  assert.match(await page.locator('#cfText').textContent(), /Добавится: \d+/);
  await tap(page.locator('#cfYes'));
  await page.waitForFunction(() => data.habits.size === 4 && data.habitMarks.size === 2, null, { timeout: 15000 });
  assert.equal(JSON.stringify(habitDocs().sort((a, b) => a.id.localeCompare(b.id))), before.habits, 'Привычки вернулись такими же');
  assert.equal(JSON.stringify(markDocs().map(([k, v]) => [k, v]).sort()), before.marks, 'Отметки вернулись такими же');
  console.log('OK: «Загрузить» возвращает привычки и отметки');

  // 10. бэкап включает привычки и отметки
  const snap = await page.evaluate(() => snapshot());
  assert.equal(snap.data.habits.length, 4); assert.equal(snap.data.habitMarks.length, 2);
  console.log('OK: бэкап (snapshot) включает привычки и отметки');

  // 11. удаление
  await page.evaluate(id => openHabitEd(id), coffee.id);
  await page.waitForSelector('#habitEd.on');
  await tap(page.locator('#hbDel'));
  await page.waitForSelector('#confirm.on');
  await tap(page.locator('#cfYes'));
  await page.waitForFunction(id => !!data.habits.get(id).deletedAt, coffee.id);
  assert.ok(habitDocs().find(h => h.id === coffee.id).deletedAt, 'Удаление ставит пометку, запись остаётся');
  assert.equal(await page.evaluate(() => liveHabits().length), 3);
  console.log('OK: удаление ставит пометку с датой');

  assert.deepEqual(errors, [], 'JS-ошибок нет');
  console.log('Все проверки #80 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  server.close();
}
