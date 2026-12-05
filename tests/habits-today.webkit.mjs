// npm install && npx playwright install webkit && npm run test:habits-today
// Проверка 11.2 (#6): привычки на «Сегодня» — карточки по частям дня, фильтр «Все / Задачи / Привычки»,
// отметки всех типов, «бросить», прогресс и счётчик. WebKit, iPhone 390×844, выдуманные данные.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright';

const appDir = fileURLToPath(new URL('../app/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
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

// день приложения: новый начинается в 4:00
const nowDay = () => {
  const d = new Date(Date.now() - 4 * 3600e3);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const day = nowDay();
const wd = (new Date(day + 'T12:00').getDay() + 6) % 7;
const otherWd = (wd + 1) % 7;
const stamp = '2026-11-01T09:00:00.000Z';
const H = (id, title, extra) => Object.assign({ id, title, kind: 'yesno', dir: 'build', goal: 1, unit: '', weekdays: [0, 1, 2, 3, 4, 5, 6], dayPart: 'any', color: '#7B5CFA', sphereIds: [], projectId: null, archived: false, order: 1, createdAt: stamp, updatedAt: stamp }, extra || {});
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['spheres/sphere-health', { id: 'sphere-health', title: 'Здоровье', color: '#35A58C', order: 1, createdAt: stamp, updatedAt: stamp }],
  ['projects/project-a', { id: 'project-a', title: 'Выдуманный проект', status: 'active', year: new Date().getFullYear(), order: 1, icon: 'star', sphereIds: ['sphere-health'], createdAt: stamp, updatedAt: stamp }],
  ['tasks/task-a', { id: 'task-a', title: 'Выдуманное дело', status: 'open', dayPart: 'any', order: 1, date: day, createdAt: stamp, updatedAt: stamp }],
  ['habits/h-yes', H('h-yes', 'Выдуманное чтение', { dayPart: 'evening', color: '#7B5CFA', sphereIds: ['sphere-health'], order: 1 })],
  ['habits/h-time', H('h-time', 'Выдуманный дзен', { kind: 'time', goal: 30, unit: 'мин', dayPart: 'morning', color: '#35A58C', order: 2 })],
  ['habits/h-count', H('h-count', 'Выдуманные лекарства', { kind: 'count', goal: 3, dayPart: 'day', color: '#F2B730', order: 3 })],
  ['habits/h-amount', H('h-amount', 'Выдуманные шаги', { kind: 'amount', goal: 10000, unit: 'шагов', dayPart: 'any', color: '#E0645A', sphereIds: ['sphere-health'], projectId: 'project-a', order: 4 })],
  ['habits/h-quit', H('h-quit', 'Выдуманный кофе', { dir: 'quit', dayPart: 'day', color: '#8B6CF0', order: 5 })],
  ['habits/h-arch', H('h-arch', 'Выдуманная старая', { archived: true, order: 6 })],
  ['habits/h-other', H('h-other', 'Выдуманный понедельник', { weekdays: [otherWd], order: 7 })]
]);
const markKey = (id, d) => 'habitMarks/' + id + '_' + d;

let browser;
const errors = [];
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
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
  await page.waitForTimeout(400);

  const tap = async locator => {
    await locator.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center' }));
    await page.waitForTimeout(80);
    const box = await locator.boundingBox();
    assert.ok(box, 'Элемент виден для тапа: ' + locator);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const card = id => page.locator(`#parts .card.habit[data-id="${id}"]`);
  const countOf = async id => (await card(id).locator('.hcount').textContent()).replace(/\s+/g, ' ').trim();
  const markOf = id => (docs.get(markKey(id, day)) || {}).value;
  const slipOf = id => !!(docs.get(markKey(id, day)) || {}).slip;
  const barOf = async id => await card(id).locator(`.hday[data-d="${day}"] i`).evaluate(el => el.style.width);
  const filter = async f => { await tap(page.locator(`[data-f=${f}]`)); await page.waitForTimeout(150); };

  // 1. «Все»: привычки на месте, по частям дня, вместе с делом
  assert.equal(await page.locator('#parts .card.habit').count(), 5, 'Пять активных привычек на выбранный день');
  assert.equal(await card('h-arch').count(), 0, 'Привычка из архива не показывается');
  assert.equal(await card('h-other').count(), 0, 'Привычка не на этот день недели не показывается');
  assert.equal(await page.locator('#parts .card.task:not(.habit)').count(), 1, 'Дело тоже на месте');
  assert.equal(await card('h-time').evaluate(el => el.closest('.part').dataset.g), 'morning', 'Привычка утром — в блоке «Утро»');
  assert.equal(await card('h-quit').evaluate(el => el.closest('.part').dataset.g), 'day', 'Привычка днём — в блоке «День»');
  assert.equal(await card('h-yes').evaluate(el => el.closest('.part').dataset.g), 'evening', 'Привычка вечером — в блоке «Вечер»');
  assert.equal(await card('h-amount').evaluate(el => el.closest('.part').dataset.g), 'any', 'Привычка «любое время» — в своём блоке');
  console.log('OK: привычки видны на «Сегодня» по частям дня, архив и чужие дни скрыты');

  // 2. карточка: обводка цветом привычки, счётчик и прогресс
  assert.equal(await card('h-time').evaluate(el => getComputedStyle(el).borderColor), 'rgb(53, 165, 140)', 'Обводка цветом привычки');
  assert.equal(await countOf('h-time'), '0м из 30м');
  assert.equal(await card('h-time').locator('.hminus').count(), 0, 'При нуле минуса нет');
  assert.equal(await countOf('h-yes'), 'не сделано');
  assert.equal(await countOf('h-amount'), '0 из 10 000 шагов');
  assert.equal(await barOf('h-time'), '0%');
  const week = card('h-time').locator('.hday');
  assert.equal(await week.count(), 7, 'Полоска разбита на 7 дней');
  const monday = new Date(day + 'T12:00'); monday.setDate(monday.getDate() - wd);
  const mondayKey = monday.getFullYear() + '-' + String(monday.getMonth() + 1).padStart(2, '0') + '-' + String(monday.getDate()).padStart(2, '0');
  assert.equal(await week.first().getAttribute('data-d'), mondayKey, 'Неделя начинается с понедельника');
  assert.equal(await card('h-time').locator('.hday.sel').getAttribute('data-d'), day, 'Выбранный день отмечен в полоске');
  console.log('OK: обводка, счётчик и прогресс у карточки привычки');

  // 3. фильтры «Все / Задачи / Привычки»
  await filter('habits');
  assert.equal(await page.locator('#parts .card.habit').count(), 5, 'Фильтр «Привычки» показывает только привычки');
  assert.equal(await page.locator('#parts .card.task:not(.habit)').count(), 0, 'Дел в «Привычках» нет');
  assert.equal(await page.locator('#parts').innerText().then(t => t.includes('появятся вместе')), false, 'Заглушки больше нет');
  await filter('tasks');
  assert.equal(await page.locator('#parts .card.habit').count(), 0, 'Фильтр «Задачи» прячет привычки');
  assert.equal(await page.locator('#parts .card.task:not(.habit)').count(), 1, 'Дело осталось');
  await filter('all');
  console.log('OK: фильтры «Все / Задачи / Привычки» работают');

  // 4. «Да / нет»: тап отмечает и снимает
  await tap(card('h-yes').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-yes"]').classList.contains('done'));
  assert.equal(markOf('h-yes'), 1, 'Отметка «да / нет» сохранена');
  assert.equal(await countOf('h-yes'), 'сделано');
  assert.equal(await barOf('h-yes'), '100%');
  await tap(card('h-yes').locator('.hval'));
  await page.waitForFunction(() => !document.querySelector('#parts .card.habit[data-id="h-yes"]').classList.contains('done'));
  assert.equal(markOf('h-yes'), 0, 'Повторный тап снимает отметку');
  console.log('OK: «да / нет» отмечается и снимается');

  // 5. «По разам»: тап +1, цель 3
  await tap(card('h-count').locator('.hval'));
  await tap(card('h-count').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-count"] .hcount').textContent.replace(/\s+/g, ' ').trim() === '2 из 3');
  assert.equal(markOf('h-count'), 2);
  await tap(card('h-count').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-count"]').classList.contains('done'));
  assert.equal(await countOf('h-count'), '3 из 3');
  assert.equal(await barOf('h-count'), '100%');
  assert.equal(await card('h-count').locator('.hcount').evaluate(el => getComputedStyle(el).color), await card('h-count').evaluate(el => getComputedStyle(el).borderTopColor), 'Выполнено — значение цвета привычки');
  await tap(card('h-count').locator('.hminus'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-count"] .hcount').textContent.trim() === '2 из 3');
  assert.equal(markOf('h-count'), 2, '«−» убирает один раз');
  await tap(card('h-count').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-count"]').classList.contains('done'));
  assert.equal(await card('h-yes').locator('.hminus').count(), 0, 'У «да / нет» минуса нет');
  console.log('OK: «по разам» — +1 за тап, «−» убирает, цель достигается');

  // 6. «По времени»: тап +15, долгий тап — минус и ручной итог
  await tap(card('h-time').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-time"] .hcount').textContent.replace(/\s+/g, ' ').trim() === '15м из 30м');
  assert.equal(markOf('h-time'), 15);
  const hold = card('h-time').locator('.hval');
  await hold.dispatchEvent('pointerdown');
  await page.waitForTimeout(650);
  await hold.dispatchEvent('pointerup');
  await page.waitForSelector('#habitMark.on');
  await page.waitForTimeout(400);
  assert.equal((await page.locator('#hmNow').textContent()).replace(/\s+/g, ' ').trim(), 'Сейчас: 15м из 30м');
  await tap(page.locator('#hmQuick button', { hasText: '−15м' }));
  await page.waitForFunction(() => document.querySelector('#hmNow').textContent.replace(/\s+/g, ' ').trim() === 'Сейчас: 0м из 30м');
  await page.locator('#hmValue').fill('45');
  await tap(page.locator('#hmSet'));
  await page.waitForFunction(() => document.querySelector('#hmNow').textContent.replace(/\s+/g, ' ').trim() === 'Сейчас: 45м из 30м');
  assert.equal(markOf('h-time'), 45, 'Ручной ввод записал итог');
  assert.equal(await countOf('h-time'), '45м из 30м');
  assert.equal(await barOf('h-time'), '100%', 'Прогресс не выходит за 100 %');
  await tap(page.locator('#habitMark [data-close]'));
  await page.waitForTimeout(450);
  console.log('OK: «по времени» — +15, минус и ручной ввод');

  // 7. «По количеству»: тап открывает ввод, «Добавить» и «Ввести итог»
  await tap(card('h-amount').locator('.hval'));
  await page.waitForSelector('#habitMark.on');
  await page.waitForTimeout(400);
  assert.equal((await page.locator('#hmNow').textContent()).replace(/\s+/g, ' ').trim(), 'Сейчас: 0 из 10 000 шагов');
  await page.locator('#hmValue').fill('2500');
  await tap(page.locator('#hmAdd'));
  await page.waitForFunction(() => document.querySelector('#hmNow').textContent.replace(/\s+/g, ' ').trim() === 'Сейчас: 2 500 из 10 000 шагов');
  await page.locator('#hmValue').fill('500');
  await tap(page.locator('#hmAdd'));
  await page.waitForFunction(() => document.querySelector('#hmNow').textContent.replace(/\s+/g, ' ').trim() === 'Сейчас: 3 000 из 10 000 шагов');
  await page.locator('#hmValue').fill('10000');
  await tap(page.locator('#hmSet'));
  await page.waitForFunction(() => document.querySelector('#hmNow').textContent.replace(/\s+/g, ' ').trim() === 'Сейчас: 10 000 из 10 000 шагов');
  assert.equal(markOf('h-amount'), 10000, 'Итог по количеству сохранён');
  await tap(page.locator('#habitMark [data-close]'));
  await page.waitForTimeout(450);
  assert.equal(await countOf('h-amount'), '10 000 из 10 000 шагов');
  console.log('OK: «по количеству» — добавить и ввести итог');

  // 8. «Бросить»: тап ставит срыв, повторный — снимает
  await tap(card('h-quit').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-quit"]').classList.contains('slip'));
  assert.equal(slipOf('h-quit'), true);
  assert.equal(await countOf('h-quit'), 'срыв');
  await tap(card('h-quit').locator('.hval'));
  await page.waitForFunction(() => !document.querySelector('#parts .card.habit[data-id="h-quit"]').classList.contains('slip'));
  assert.equal(slipOf('h-quit'), false);
  assert.equal(await countOf('h-quit'), 'чисто');
  console.log('OK: «бросить» — срыв ставится и снимается');

  // 9. новая привычка сразу появляется на «Сегодня», без перезагрузки
  await tap(page.locator('#parts .add').first());
  await page.waitForSelector('#taskEd.on');
  await page.waitForTimeout(400);
  await tap(page.locator('#tKind [data-k=habit]'));
  await page.waitForSelector('#habitEd.on');
  await page.waitForTimeout(400);
  await page.locator('#hbName').fill('Выдуманная новая');
  await tap(page.locator('#hbSave'));
  await page.waitForFunction(() => [...document.querySelectorAll('#parts .card.habit .tt')].some(t => t.textContent === 'Выдуманная новая'));
  assert.equal([...docs].filter(([k]) => k.startsWith('habits/')).some(([, v]) => v.title === 'Выдуманная новая'), true, 'Новая привычка сохранена');
  console.log('OK: созданная привычка сразу видна на «Сегодня»');

  // 10. ничего не вылезает за экран, поля ввода — не меньше 16 px
  const fit = await page.evaluate(() => {
    const parts = document.querySelector('#parts');
    const bad = [...parts.querySelectorAll('.card.habit')].filter(c => c.scrollWidth > c.clientWidth + 1).map(c => c.dataset.id);
    return { bad, scrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
  assert.deepEqual(fit.bad, [], 'Карточки не вылезают за свои границы');
  assert.equal(fit.scrollX, false, 'Горизонтальной прокрутки нет');
  await page.setViewportSize({ width: 360, height: 844 });
  await page.waitForTimeout(250);
  const narrow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  assert.equal(narrow, false, 'На 360 px горизонтальной прокрутки нет');
  await page.setViewportSize({ width: 390, height: 844 });
  console.log('OK: карточки помещаются на 390 и 360 px');

  // 11. после перезагрузки отметки на месте
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  await page.waitForTimeout(400);
  assert.equal(await countOf('h-time'), '45м из 30м', 'Отметка времени пережила перезагрузку');
  assert.equal(await countOf('h-amount'), '10 000 из 10 000 шагов', 'Отметка количества пережила перезагрузку');
  console.log('OK: отметки сохраняются после перезагрузки');

  // 12. выбранный режим переживает обновление (#117)
  for (const f of ['habits', 'tasks', 'all']) {
    await filter(f);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#boot.gone', { state: 'attached' });
    await page.waitForTimeout(400);
    assert.deepEqual(await page.locator('.filters .seg button[aria-pressed=true]').evaluateAll(b => b.map(x => x.dataset.f)), [f], 'После обновления нажат тот же режим: ' + f);
    assert.equal(await page.locator('#parts .card.habit').count() > 0, f !== 'tasks', 'Привычки по режиму: ' + f);
  }
  console.log('OK: режим «Все / Задачи / Привычки» сохраняется после обновления');

  // 13. срок привычки и кнопка «Добавить» первой
  const term = await page.evaluate(() => {
    const on = (h, d) => habitOnDay(h, d), base = { id: 'x', weekdays: [] };
    const a = Object.assign({ startDate: '2026-11-10' }, base);
    const b = Object.assign({ startDate: '2026-11-10', archived: true, endDate: '2026-11-20' }, base);
    const old = Object.assign({ createdAt: '2026-11-10T12:00:00' }, base);
    return [on(a, '2026-11-09'), on(a, '2026-11-10'), on(b, '2026-11-15'), on(b, '2026-11-20'), on(b, '2026-11-21'), on(old, '2026-11-09'), on(old, '2026-11-10')];
  });
  assert.deepEqual(term, [false, true, true, true, false, false, true], 'Привычка видна с дня назначения по день окончания');
  await filter('habits');
  const first = await page.locator('#parts .part').evaluateAll(ps => ps.map(p => p.children[1].classList.contains('add')));
  assert.ok(first.length && first.every(Boolean), '«Добавить привычку» стоит перед карточками');
  for (const f of ['all', 'tasks']) {
    await filter(f);
    const ok = await page.locator('#parts .part').evaluateAll(ps => ps.map(p => p.children[1].classList.contains('add')));
    assert.ok(ok.length && ok.every(Boolean), 'Кнопка «Добавить» первой в режиме ' + f);
  }
  console.log('OK: срок привычки и кнопка первой');

  // 14. «Сейчас / Потом»: сделанное — в конце «Потом», снятая отметка возвращает в «Сейчас» (#126)
  await filter('tasks');
  await page.evaluate(async d => {
    await put('tasks', { id: 'task-now', title: 'Выдуманное срочное', status: 'open', dayPart: 'any', order: 0, date: d, nowDay: d });
    selectDay(nowDay()); setMode('now');
  }, day);
  const ids = g => page.locator(`#parts [data-list=${g}] .twrap`).evaluateAll(x => x.map(e => e.dataset.id));
  await page.waitForTimeout(200);
  assert.deepEqual(await ids('now'), ['task-now']);
  await page.evaluate(() => toggleDone('task-now'));
  await page.waitForTimeout(200);
  assert.deepEqual(await ids('now'), [], 'Сделанное ушло из «Сейчас»');
  assert.equal((await ids('later')).at(-1), 'task-now', 'Сделанное — последним в «Потом»');
  await page.evaluate(() => toggleDone('task-now'));
  await page.waitForTimeout(200);
  assert.deepEqual(await ids('now'), ['task-now'], 'Без отметки вернулось в «Сейчас»');
  await page.evaluate(async () => { await toggleDone('task-now'); setMode('parts'); });
  await page.waitForTimeout(200);
  assert.ok((await ids('any')).includes('task-now'), 'В других режимах дело на своём месте');
  console.log('OK: сделанное в «Сейчас / Потом»');

  // 15. привычки в режимах — вместе с делами, и перетаскиваются так же (#125)
  await filter('all');
  await page.evaluate(() => setMode('spheres'));
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#parts [data-list=habits]').count(), 0, 'Отдельного блока привычек нет');
  assert.equal(await card('h-yes').locator('.meta').count(), 0, 'Сферу на карточке привычки не пишем');
  assert.notEqual(await card('h-yes').evaluate(el => el.closest('.part').dataset.g), 'none', 'Привычка в блоке своей сферы');
  await page.evaluate(() => setMode('now'));
  await page.waitForTimeout(200);
  assert.equal(await card('h-yes').evaluate(el => el.closest('.part').dataset.g), 'later', 'Не перетащенная привычка ждёт в «Потом»');
  await page.evaluate(async () => {
    const wrap = document.querySelector('#parts .twrap[data-id="h-yes"]');
    wrap.scrollIntoView({ block: 'center' });
    const from = wrap.getBoundingClientRect(), to = document.querySelector('#parts .part[data-g=now]').getBoundingClientRect();
    startTaskDrag(from.top, wrap); moveTaskDrag(from.top + (to.top + to.height / 2) - (from.top + from.height / 2));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await endTaskDrag();
  });
  await page.waitForTimeout(250);
  assert.equal(await card('h-yes').evaluate(el => el.closest('.part').dataset.g), 'now', 'Привычка перетащена в «Сейчас»');
  assert.equal(docs.get('habits/h-yes').nowDay, day, '«Сейчас» запомнено на этот день');
  await tap(card('h-yes').locator('.hval'));
  await page.waitForFunction(() => document.querySelector('#parts .card.habit[data-id="h-yes"]').closest('.part').dataset.g === 'later');
  console.log('OK: привычки в режимах ведут себя как дела');

  // 16. все типы × «Создать / Бросить»: заводим через шторку и тапаем по значению
  await page.evaluate(() => setMode('parts'));
  await filter('all');
  for (const dir of ['build', 'quit']) for (const kind of ['yesno', 'time', 'count', 'amount']) {
    const title = 'Проба ' + dir + ' ' + kind;
    await page.evaluate(() => openHabitEd(null));
    await page.waitForTimeout(450);
    await page.locator('#hbName').fill(title);
    await tap(page.locator('#hbDir button').nth(dir === 'build' ? 0 : 1));
    await tap(page.locator('#hbKinds button').nth(['yesno', 'time', 'count', 'amount'].indexOf(kind)));
    assert.equal(await page.locator('#hbStepRow').isVisible(), kind !== 'yesno', 'Поле шага: ' + title);
    if (kind === 'amount') {
      await page.locator('#hbGoal').fill('10000');
      await page.locator('#hbUnit').fill('шагов');
      await page.locator('#hbStep').fill('500');
    }
    await tap(page.locator('#hbSave'));
    await page.waitForTimeout(500);
    const c = page.locator('#parts .card.habit', { hasText: title }), text = () => c.locator('.hcount').textContent().then(t => t.replace(/\s+/g, ' ').trim());
    const before = await text();
    await tap(c.locator('.hval'));
    await page.waitForTimeout(250);
    const after = await text();
    const want = dir === 'quit' && kind === 'yesno' ? 'срыв' : { yesno: 'сделано', time: '15м из 15м', count: '1 из 3', amount: '500 из 10 000 шагов' }[kind];
    assert.equal(after, want, 'Тап: ' + title + ' (было ' + before + ')');
    if (await c.locator('.hminus').count()) { await tap(c.locator('.hminus')); await page.waitForTimeout(250); assert.equal(await text(), before, '«−»: ' + title); }
    else { await tap(c.locator('.hval')); await page.waitForTimeout(250); assert.equal(await text(), before, 'Повторный тап: ' + title); }
    if (dir === 'quit' && kind === 'count') {   // лимит 3: три раза можно, четвёртый — срыв
      const slipped = () => c.evaluate(el => el.classList.contains('slip'));
      for (let i = 1; i <= 4; i++) { await tap(c.locator('.hval')); await page.waitForTimeout(250); assert.equal(await slipped(), i > 3, 'Срыв только сверх лимита, тап ' + i); }
      await tap(c.locator('.hminus')); await page.waitForTimeout(250);
      assert.equal(await text(), '3 из 3'); assert.equal(await slipped(), false, '«−» снимает срыв');
    }
    console.log('OK: ' + title + ': ' + before + ' → ' + after + ' → ' + before);
  }

  assert.deepEqual(errors, [], 'Нет ошибок в консоли');
  console.log('Все проверки 11.2 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  server.close();
}
