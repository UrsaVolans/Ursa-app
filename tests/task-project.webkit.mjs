// npm install && npx playwright install webkit && npm run test:task-project
// Полный сценарий #56 на выдуманных данных; API заменён памятью теста.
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
const year = new Date(Date.now() - 4 * 3600e3).getFullYear();
const dayDate = new Date(Date.now() - 4 * 3600e3);
const day = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;
const stamp = '2026-01-01T09:00:00.000Z';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['spheres/sphere-work', { id: 'sphere-work', title: 'Работа', color: '#7B5CFA', order: 1, createdAt: stamp, updatedAt: stamp }],
  ['spheres/sphere-home', { id: 'sphere-home', title: 'Дом', color: '#35A58C', order: 2, createdAt: stamp, updatedAt: stamp }],
  ['spheres/sphere-craft', { id: 'sphere-craft', title: 'Творчество', color: '#E78B47', order: 3, createdAt: stamp, updatedAt: stamp }],
  ['projects/project-repair', { id: 'project-repair', title: 'Ремонт', status: 'active', year, order: 1, sphereIds: ['sphere-home'], icon: 'home', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-book', { id: 'project-book', title: 'Книга', status: 'active', year, order: 2, sphereIds: ['sphere-work', 'sphere-craft'], icon: 'book', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-frozen', { id: 'project-frozen', title: 'Пауза', status: 'frozen', year, order: 3, sphereIds: ['sphere-work'], icon: 'star', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-legacy', { id: 'project-legacy', title: 'Старый проект', status: 'done', year: year - 1, order: 4, sphereIds: ['sphere-home'], icon: 'star', createdAt: stamp, updatedAt: stamp }],
  ['tasks/task-main', { id: 'task-main', title: 'Проверить привязку', status: 'open', date: day, dayPart: 'any', order: 1, sphereIds: ['sphere-craft'], projectId: null, createdAt: stamp, updatedAt: stamp }],
  ['tasks/task-legacy', { id: 'task-legacy', title: 'Старое дело', status: 'open', date: null, dayPart: 'any', order: 1, sphereIds: ['sphere-home'], projectId: 'project-legacy', createdAt: stamp, updatedAt: stamp }]
]);

let browser;
try {
  browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'no-preference'
  });
  const page = await context.newPage();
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
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });

  const selectedSpheres = () => page.locator('#tSpheres .chip[aria-pressed=true]').allTextContents();
  const openMainTask = async () => {
    await page.locator('#v-today .twrap[data-id="task-main"] .tbody').tap();
    await page.waitForSelector('#taskEd.on');
  };
  const saveTask = async () => {
    await page.locator('#tDone').tap();
    await page.waitForSelector('#taskEd:not(.on)', { state: 'attached' });
  };

  await openMainTask();
  assert.equal(await page.locator('#tProjectName').textContent(), 'Без проекта');
  assert.equal(await page.locator('#tProject').getAttribute('aria-pressed'), 'false');
  await page.locator('#tProject').tap();
  assert.equal(await page.locator('#tProjectPop').isVisible(), true);
  assert.deepEqual(await page.locator('#tProjectPop .project-choice').evaluateAll(rows => rows.map(row => row.dataset.project)), ['', 'project-repair', 'project-book'], 'Без проекта, затем активные проекты текущего года по порядку');
  assert.equal(await page.locator('[data-project="project-frozen"]').count(), 0);
  assert.equal(await page.locator('[data-project="project-legacy"]').count(), 0);
  assert.equal(await page.locator('[data-project="project-book"] small').textContent(), 'Работа · Творчество');
  assert.equal(await page.locator('[data-project="project-book"] .project-dot').evaluate(el => el.style.background), 'rgb(123, 92, 250)');
  assert.equal(await page.locator('[data-project=""]').getAttribute('aria-checked'), 'true');
  const geometry = await page.evaluate(() => {
    const pop = document.querySelector('#tProjectPop').getBoundingClientRect(), chip = document.querySelector('#tProject').getBoundingClientRect();
    return { popBottom: pop.bottom, chipTop: chip.top, popLeft: pop.left, sheetLeft: document.querySelector('#taskEd').getBoundingClientRect().left };
  });
  assert.ok(geometry.popBottom <= geometry.chipTop, 'Всплывашка открывается над чипом');
  assert.ok(geometry.popLeft >= geometry.sheetLeft, 'Всплывашка не вылезает за шторку слева');
  await page.locator('#tTitle').tap();
  assert.equal(await page.locator('#tProjectPop').isVisible(), false, 'Тап снаружи закрывает всплывашку');
  console.log('OK: список, порядок, цвет, сферы, позиция и закрытие снаружи');

  await page.locator('#tProject').tap();
  await page.locator('[data-project="project-book"]').tap();
  assert.equal(await page.locator('#tProjectName').textContent(), 'Книга');
  assert.equal(await page.locator('#tProject').getAttribute('aria-pressed'), 'true');
  assert.deepEqual((await selectedSpheres()).sort(), ['Работа', 'Творчество'], 'Сферы проекта добавились, прежняя сфера осталась');
  await saveTask();
  await page.waitForFunction(() => data.tasks.get('task-main').projectId === 'project-book');
  assert.deepEqual(docs.get('tasks/task-main').sphereIds, ['sphere-craft', 'sphere-work']);
  const meta = await page.locator('#v-today .twrap[data-id="task-main"] .meta').textContent();
  assert.ok(meta.includes('Творчество') && meta.includes(' · Книга'), `На карточке видны сферы и проект: ${meta}`);
  console.log('OK: выбор добавил сферы, сохранил projectId и показал проект на «Сегодня»');

  await page.locator('[data-v="projects"]').tap();
  await page.locator('#projList .pcard[data-id="project-book"]').tap();
  await page.waitForSelector('#v-project.on');
  assert.equal(await page.locator('#pjBody .twrap[data-id="task-main"] .tt').textContent(), 'Проверить привязку');
  console.log('OK: дело видно на экране проекта');

  await page.locator('[data-v="today"]').tap();
  await openMainTask();
  const beforeClear = await selectedSpheres();
  await page.locator('#tProject').tap();
  await page.locator('[data-project=""]').tap();
  assert.equal(await page.locator('#tProjectName').textContent(), 'Без проекта');
  assert.deepEqual(await selectedSpheres(), beforeClear, '«Без проекта» не снимает сферы');
  await saveTask();
  await page.waitForFunction(() => data.tasks.get('task-main').projectId === null);
  assert.deepEqual(docs.get('tasks/task-main').sphereIds, ['sphere-craft', 'sphere-work']);
  assert.ok(!(await page.locator('#v-today .twrap[data-id="task-main"] .meta').textContent()).includes('Книга'));
  await page.locator('[data-v="projects"]').tap();
  await page.locator('#projList .pcard[data-id="project-book"]').tap();
  await page.waitForSelector('#v-project.on');
  assert.equal(await page.locator('#pjBody .twrap[data-id="task-main"]').count(), 0, 'После «Без проекта» дело ушло с экрана проекта');
  console.log('OK: «Без проекта» очистило только projectId и убрало дело с экрана проекта');

  await page.locator('#pjBack').tap();
  await page.locator('#projList .pcard[data-id="project-repair"]').tap();
  await page.locator('#pjBody > button.add').tap();
  await page.waitForSelector('#taskEd.on');
  assert.equal(await page.locator('#tProjectName').textContent(), 'Ремонт');
  assert.equal(await page.locator('#tProject').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await selectedSpheres(), ['Дом']);
  await saveTask(); // пустое новое дело закрывается без записи
  console.log('OK: проект, предустановленный кнопкой на его экране, сразу виден');

  await page.evaluate(() => openTaskEd('task-legacy'));
  await page.waitForSelector('#taskEd.on');
  assert.equal(await page.locator('#tProjectName').textContent(), 'Старый проект');
  await page.locator('#tProject').tap();
  const legacy = page.locator('[data-project="project-legacy"]');
  assert.equal(await legacy.count(), 1, 'Завершённый проект другого года остаётся в списке');
  assert.equal(await legacy.getAttribute('aria-checked'), 'true');
  assert.equal(await legacy.locator('.project-check').textContent(), '✓');
  assert.equal(await page.locator('[data-project="project-frozen"]').count(), 0, 'Невыбранный неактивный проект не попадает в список');
  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('OK: существующий неактивный проект другого года не потерялся и отмечен ✓');
  console.log('Все проверки #56 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
