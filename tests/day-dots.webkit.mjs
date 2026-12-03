// npm install && npx playwright install webkit && npm run test:day-dots
// Проверка #67: точка над числом будущего дня, если на нём есть открытые дела.
// WebKit, iPhone 390×844. API заменён памятью теста, данные выдуманные.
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

const base = new Date(Date.now() - 4 * 3600e3);
const dayAt = n => {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const stamp = '2026-01-01T09:00:00.000Z';
const task = (id, extra) => [`tasks/${id}`, { id, title: 'Выдуманное дело ' + id, status: 'open', dayPart: 'any', order: 1, createdAt: stamp, updatedAt: stamp, ...extra }];
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  task('open-two', { date: dayAt(2) }),
  task('open-two-b', { date: dayAt(2), order: 2 }),
  task('done-three', { date: dayAt(3), status: 'done' }),
  task('cancelled-four', { date: dayAt(4), status: 'cancelled' }),
  task('deleted-five', { date: dayAt(5), deletedAt: stamp }),
  task('open-today', { date: dayAt(0) }),
  ['habits/habit-water', { id: 'habit-water', title: 'Выдуманная привычка', createdAt: stamp, updatedAt: stamp }],
  ['habitLogs/log-six', { id: 'log-six', habitId: 'habit-water', date: dayAt(6), day: dayAt(6), createdAt: stamp, updatedAt: stamp }]
]);

let browser;
const errors = [];
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference'
  });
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
  await page.waitForSelector('#days .day.today');

  const planned = () => page.evaluate(() => [...document.querySelectorAll('#days .day.planned')].map(b => b.dataset.d).sort());
  const dayEl = n => page.locator(`#days .day[data-d="${dayAt(n)}"]`);
  const dot = n => page.evaluate(d => {
    const b = document.querySelector(`#days .day[data-d="${d}"]`), cs = getComputedStyle(b, '::before');
    return { content: cs.content, w: cs.width, h: cs.height, bg: cs.backgroundColor, pos: cs.position, top: cs.top };
  }, dayAt(n));

  // 1. есть открытое дело на будущем дне — точка; сделано, отменено, удалено, привычка, сегодня — точки нет
  assert.deepEqual(await planned(), [dayAt(2)], 'Точка только над послезавтра');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#days .day.today.planned, #days .day.past.planned').length), 0, 'На сегодняшнем и прошедших днях точки нет');
  console.log('OK: точка только у будущего дня с открытым делом; сделано, отменено, удалено, привычка и сегодня — без точки');

  // 2. одна точка при нескольких делах, размер и цвет — из переменных дизайн-системы
  const d2 = await dot(2), d3 = await dot(3);
  assert.notEqual(d2.content, 'none', 'У дня с делами есть точка');
  assert.equal(d3.content, 'none', 'У дня без дел точки нет');
  const vars = await page.evaluate(() => {
    const probe = document.createElement('i');
    probe.style.cssText = 'position:absolute;width:var(--sp-3);height:var(--sp-3);background:var(--ink3)';
    document.body.append(probe);
    const cs = getComputedStyle(probe), out = { size: cs.width, color: cs.backgroundColor };
    probe.remove();
    return out;
  });
  assert.equal(d2.w, vars.size, 'Размер точки — var(--sp-3)');
  assert.equal(d2.h, vars.size);
  assert.equal(d2.bg, vars.color, 'Цвет точки — приглушённый var(--ink3)');
  assert.equal(d2.pos, 'absolute', 'Точка не сдвигает число и подпись');
  assert.equal(d2.top, '0px', 'Точка на один шаг --sp-1 выше прежнего отступа, вплотную к верху кружка');
  console.log('OK: одна точка на два дела, размер и цвет из переменных, точка чуть выше');

  // 3. точка не мешает выбору дня, полоске и кнопке ↶
  await dayEl(2).tap();
  await page.waitForSelector(`#days .day.sel[data-d="${dayAt(2)}"]`);
  assert.equal(await page.locator('#backToday').isVisible(), true, 'Кнопка ↶ видна на будущем дне');
  assert.equal(await page.locator('#days .daybar').count(), 1, 'Полоска дня на месте');
  assert.deepEqual(await planned(), [dayAt(2)], 'Выбор дня точку не убирает');
  const sameSpot = await page.evaluate(d => {
    const box = document.querySelector('#days'), b = document.querySelector(`#days .day[data-d="${d}"]`);
    const n = b.querySelector('b').getBoundingClientRect(), r = b.getBoundingClientRect(), days = box.getBoundingClientRect();
    const bar = document.querySelector('#days .daybar').getBoundingClientRect();
    const cs = getComputedStyle(b, '::before');
    const top = r.top + parseFloat(cs.top), size = parseFloat(cs.height), bottom = top + size;
    return {
      numberInDay: n.top >= r.top && n.bottom <= r.bottom,
      dotAboveNumber: bottom <= n.top,
      dotInsideStrip: top >= days.top && bottom <= days.bottom,
      dotAboveBar: bottom < bar.top
    };
  }, dayAt(2));
  assert.equal(sameSpot.numberInDay, true, 'Число остаётся внутри кружка дня');
  assert.equal(sameSpot.dotAboveNumber, true, 'Точка не наезжает на цифру');
  assert.equal(sameSpot.dotInsideStrip, true, 'Точка не обрезается сверху полосы дней');
  assert.equal(sameSpot.dotAboveBar, true, 'Точка не пересекается с полоской выбранного дня');
  console.log('OK: точка не мешает выбору дня, полоске и ↶, не обрезается и не наезжает на цифру');

  // 4. живое обновление без перезагрузки: перенесли, сделали, добавили, удалили
  const openSheet = id => page.locator(`#v-today .twrap[data-id="${id}"] .tbody`).tap();
  await openSheet('open-two');
  await page.waitForSelector('#taskEd.on');
  await page.locator('#tMore').tap();
  await page.locator('#tTomorrow').tap();
  await page.waitForFunction(d => document.querySelector(`#days .day[data-d="${d}"]`).classList.contains('planned'), dayAt(1));
  assert.deepEqual(await planned(), [dayAt(1), dayAt(2)], 'Перенесли одно из двух дел на завтра: завтра с точкой, послезавтра пока тоже');
  await page.locator('#v-today .twrap[data-id="open-two-b"] .ring').tap();
  await page.waitForFunction(d => !document.querySelector(`#days .day[data-d="${d}"]`).classList.contains('planned'), dayAt(2));
  assert.deepEqual(await planned(), [dayAt(1)], 'Второе дело сделано: у послезавтра точки нет');
  await page.locator('#v-today .twrap[data-id="open-two-b"] .ring').tap();
  await page.waitForFunction(d => document.querySelector(`#days .day[data-d="${d}"]`).classList.contains('planned'), dayAt(2));
  assert.deepEqual(await planned(), [dayAt(1), dayAt(2)], 'Снятая отметка возвращает точку');
  await page.locator('#days .day.today').tap();
  await page.waitForSelector('#days .day.today.sel');
  await page.locator('#parts button.add, #parts .plus').first().tap();
  await page.waitForSelector('#taskEd.on');
  await page.locator('#tTitle').fill('Выдуманное новое дело');
  await page.locator('#tWhen .chip', { hasText: 'Завтра' }).tap();
  await page.locator('#tDone').tap();
  await page.waitForFunction(() => !document.querySelector('#taskEd').classList.contains('on'));
  assert.deepEqual(await planned(), [dayAt(1), dayAt(2)], 'Новое дело на завтра точку не дублирует');
  await dayEl(2).tap();
  await page.waitForSelector(`#days .day.sel[data-d="${dayAt(2)}"]`);
  await openSheet('open-two-b');
  await page.waitForSelector('#taskEd.on');
  await page.locator('#tMore').tap();
  await page.locator('#tDel').tap();
  await page.locator('#cfYes').tap();
  await page.waitForFunction(d => !document.querySelector(`#days .day[data-d="${d}"]`).classList.contains('planned'), dayAt(2));
  assert.deepEqual(await planned(), [dayAt(1)], 'Дело удалено: у послезавтра точки нет');
  console.log('OK: точка сама появляется и пропадает при переносе, отметке, добавлении и удалении');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #67 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
