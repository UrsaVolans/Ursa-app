// npm run test:task-sheet
// #90: шторка дела — сферы свёрнуты, раскрытие с анимацией, «Когда» значками, время тапом по цифре. Выдуманные данные.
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
  ...['Здоровье', 'Дом', 'Работа', 'Творчество', 'Семья', 'Деньги'].map((title, i) => ['spheres/sphere-' + i, { id: 'sphere-' + i, title, icon: 'star', color: '#35A58C', order: i + 1, createdAt: stamp, updatedAt: stamp }]),
  ['projects/project-a', { id: 'project-a', title: 'Выдуманный проект', status: 'active', year: new Date().getFullYear(), order: 1, icon: 'star', sphereIds: ['sphere-0'], createdAt: stamp, updatedAt: stamp }],
  ['tasks/task-a', { id: 'task-a', title: 'Выдуманное дело', status: 'open', dayPart: 'any', order: 1, date: day, createdAt: stamp, updatedAt: stamp }],
  ['habits/h-yes', H('h-yes', 'Выдуманное чтение', { dayPart: 'evening', color: '#7B5CFA', sphereIds: ['sphere-0'], order: 1 })],
  ['habits/h-time', H('h-time', 'Выдуманный дзен', { kind: 'time', goal: 30, unit: 'мин', dayPart: 'morning', color: '#35A58C', order: 2 })],
  ['habits/h-count', H('h-count', 'Выдуманные лекарства', { kind: 'count', goal: 3, dayPart: 'day', color: '#F2B730', order: 3 })],
  ['habits/h-amount', H('h-amount', 'Выдуманные шаги', { kind: 'amount', goal: 10000, unit: 'шагов', dayPart: 'any', color: '#E0645A', sphereIds: ['sphere-0'], projectId: 'project-a', order: 4 })],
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

  const chip = (box, name) => page.locator(box + ' .chip', { hasText: name });
  for (const v of ['a']) {
    await tap(page.locator('#parts .add').first());
    await page.waitForSelector('#taskEd.on');
    await page.waitForTimeout(450);
    if (v === 'a') {
      assert.equal(await page.locator('#tSpheres .chip:not(.sphmore)').count(), 3, 'А: три сферы и «ещё…»');
      await page.locator('#taskEd').screenshot({ path: '/tmp/sheet-a.png' });
      await tap(page.locator('#tSpheres .sphmore'));
      assert.ok(await page.locator('#tSpheres').evaluate(el => el.getAnimations({ subtree: true }).length) > 0, 'Раскрытие с анимацией');
      assert.equal(await page.locator('#tSpheres .chip[data-id]').count(), 6, 'Раскрылись все');
      await page.waitForTimeout(600);
      const order = () => page.locator('#tSpheres .chip[data-id]').evaluateAll(x => x.map(c => c.dataset.id));
      const was = await order();
      await tap(chip('#tSpheres', 'Деньги'));
      assert.deepEqual(await order(), was, 'Пока выбираешь, порядок стоит на месте');
      await tap(page.locator('#tSpheres .sphmore', { hasText: 'свернуть' }));
      await page.waitForTimeout(700);
      assert.equal((await order())[0], 'sphere-5', 'Выбранная — первой');
      assert.equal((await order()).length, 4, 'Выбранная и три последние');
      await tap(chip('#tSpheres', 'Деньги'));
      await tap(page.locator('#tSpheres .sphmore', { hasText: 'ещё' }));
      await page.waitForTimeout(600);
    }
    await page.locator('#tTitle').fill('Выдуманное дело ' + v);
    await tap(chip('#tSpheres', 'Дом'));
    await tap(chip('#tSpheres', 'Семья'));
    await tap(page.locator('#tWhen [data-k=tomorrow]'));
    await tap(page.locator('#tPart [data-k=evening]'));
    assert.equal(await page.locator('#tTime').isVisible(), false, 'Поля времени свёрнуты');
    await tap(page.locator('#tSpent'));
    await page.locator('#tH').fill('1');
    await page.locator('#tM').fill('15');
    assert.equal(await page.locator('#tSpent').textContent(), '1ч 15м');
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, 'Без горизонтальной прокрутки');
    await tap(page.locator('#tDone'));
    await page.waitForTimeout(600);
    const saved = [...docs].find(([k, x]) => k.startsWith('tasks/') && x.title === 'Выдуманное дело ' + v)[1];
    const t = new Date(day + 'T12:00'); t.setDate(t.getDate() + 1);
    assert.equal(saved.date, t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'), 'Завтра');
    assert.equal(saved.dayPart, 'evening');
    assert.deepEqual([...saved.sphereIds].sort(), ['sphere-1', 'sphere-4']);
    const spent = [...docs].filter(([k]) => k.startsWith('timeLogs/')).flatMap(([, x]) => Object.values(x.days || {}).map(d => d[saved.id])).filter(Boolean);
    assert.deepEqual(spent, [75], 'Время сохранено');
    console.log('OK: две сферы, завтра · вечер, 1ч 15м');
  }
  // входящие и «когда-нибудь» — один список с сортировкой (#123)
  await page.waitForTimeout(2600);
  await page.evaluate(async d => {
    await put('tasks', { id: 'ib-nodate', title: 'Без даты со сферой', status: 'open', sphereIds: ['sphere-1'], date: null, createdAt: '2026-11-02T10:00:00Z' });
    await put('tasks', { id: 'ib-nosphere', title: 'С датой без сферы', status: 'open', sphereIds: [], date: d, createdAt: '2026-11-03T10:00:00Z' });
    await put('tasks', { id: 'ib-nothing', title: 'Без всего', status: 'open', sphereIds: [], date: null, createdAt: '2026-11-04T10:00:00Z' });
  }, day);
  await tap(page.locator('#openInbox'));
  await page.waitForTimeout(500);
  const ids = () => page.locator('#ibList .twrap').evaluateAll(x => x.map(e => e.dataset.id).filter(i => i.startsWith('ib-')));
  assert.deepEqual(await ids(), ['ib-nothing', 'ib-nosphere', 'ib-nodate'], 'Все три, без повторов, последние сверху');
  const sort = async k => { await tap(page.locator('#ibSortBtn')); await tap(page.locator(`#ibSortPop [data-sort=${k}]`)); await page.waitForTimeout(200); };
  await sort('old'); assert.deepEqual(await ids(), ['ib-nodate', 'ib-nosphere', 'ib-nothing']);
  await sort('date'); assert.equal((await ids())[0], 'ib-nosphere', 'С датой — сверху');
  await sort('sphere'); assert.deepEqual(await page.locator('#ibList .ibgroup').allTextContents(), ['Дом', 'Без сферы']);
  await sort('project'); assert.deepEqual(await page.locator('#ibList .ibgroup').allTextContents(), ['Без проекта']);
  assert.equal(await page.evaluate(() => localStorage.getItem('lifeapp.ibSort')), 'project', 'Выбор запомнен');
  await sort('sphere');
  await tap(page.locator('#ibSortBtn'));
  await page.locator('#inbox').screenshot({ path: '/tmp/inbox.png' });
  console.log('OK: входящие одним списком с сортировкой');

  assert.deepEqual(errors, [], 'Нет ошибок в консоли');
} finally {
  if (browser) await browser.close();
  server.close();
}
