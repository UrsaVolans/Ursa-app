// npm install && npx playwright install webkit && npm run test:bottom-nav
// Проверка #44: нижняя панель не смещается при прокрутке. API заменён памятью теста.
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
const dayDate = new Date(Date.now() - 4 * 3600e3);
const day = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;
const year = dayDate.getFullYear();
const stamp = '2026-01-01T09:00:00.000Z';
const docs = new Map([['settings/main', { id: 'main', spheresSetup: true }]]);
for (let i = 1; i <= 24; i += 1) {
  docs.set('tasks/task-' + i, {
    id: 'task-' + i, title: 'Выдуманное дело ' + i, status: 'open', date: day,
    dayPart: 'any', order: i, createdAt: stamp, updatedAt: stamp
  });
}
for (let i = 1; i <= 12; i += 1) {
  docs.set('projects/project-' + i, {
    id: 'project-' + i, title: 'Проект ' + i, status: 'active', year, order: i,
    icon: 'star', createdAt: stamp, updatedAt: stamp
  });
}

function dockBox(page) {
  return page.locator('.navdock').evaluate(el => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, position: getComputedStyle(el).position };
  });
}

async function assertDockSteady(page, baseline, label) {
  await page.waitForTimeout(40);
  const now = await dockBox(page);
  assert.equal(now.position, 'fixed', `${label}: панель должна быть position:fixed`);
  assert.ok(Math.abs(now.top - baseline.top) < 1, `${label}: top сдвинулся ${baseline.top} → ${now.top}`);
  assert.ok(Math.abs(now.bottom - baseline.bottom) < 1, `${label}: bottom сдвинулся ${baseline.bottom} → ${now.bottom}`);
  assert.ok(Math.abs(now.left - baseline.left) < 1, `${label}: left сдвинулся ${baseline.left} → ${now.left}`);
}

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
  await page.waitForSelector('#v-today.on .twrap');

  const scrollMax = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  assert.ok(scrollMax > 200, 'На «Сегодня» должна быть прокрутка');
  const baseline = await dockBox(page);
  assert.equal(baseline.position, 'fixed');
  assert.ok(baseline.bottom <= 844 + 1 && baseline.bottom > 700, `Панель должна быть внизу экрана, bottom=${baseline.bottom}`);

  const points = [Math.round(scrollMax * 0.3), Math.round(scrollMax * 0.7), scrollMax, Math.round(scrollMax * 0.4), 0];
  for (const y of points) {
    await page.evaluate(top => window.scrollTo(0, top), y);
    await assertDockSteady(page, baseline, 'Сегодня @' + y);
  }
  // резкая прокрутка мелкими шагами
  await page.evaluate(async max => {
    for (let y = 0; y <= max; y += 80) window.scrollTo(0, y);
    window.scrollTo(0, max);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, scrollMax);
  await assertDockSteady(page, baseline, 'Сегодня после резкой прокрутки');
  await page.evaluate(() => window.scrollTo(0, 0));
  await assertDockSteady(page, baseline, 'Сегодня возврат наверх');
  console.log('OK: на «Сегодня» панель не смещается при прокрутке');

  await page.locator('[data-v=projects]').click();
  await page.waitForSelector('#v-projects.on');
  await page.waitForTimeout(80);
  const projectsMax = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  const projectsBase = await dockBox(page);
  assert.equal(projectsBase.position, 'fixed');
  if (projectsMax > 40) {
    for (const y of [Math.round(projectsMax / 2), projectsMax, 0]) {
      await page.evaluate(top => window.scrollTo(0, top), y);
      await assertDockSteady(page, projectsBase, 'Проекты @' + y);
    }
  } else {
    await assertDockSteady(page, projectsBase, 'Проекты без длинной прокрутки');
  }
  assert.ok(Math.abs(projectsBase.top - baseline.top) < 1, 'После смены раздела панель должна остаться на той же высоте');
  console.log('OK: на «Проектах» панель тоже на месте');

  // #116: в выбранной кнопке значок и подпись в одну строку (значок слева), вместе по центру кнопки.
  // 360 — узкий экран: подпись не должна вылезать за кнопку и обрезаться.
  const rowBox = () => page.evaluate(() => {
    const b = document.querySelector('.nav button[aria-current=page]');
    const r = b.getBoundingClientRect();
    const sp = b.querySelector('span'), sr = sp.getBoundingClientRect();
    const svg = b.querySelector('svg').getBoundingClientRect();
    return {
      view: b.dataset.v, text: sp.textContent,
      groupDx: Math.abs(((svg.left + sr.right) / 2) - (r.x + r.width / 2)),
      dy: Math.abs((sr.y + sr.height / 2) - (svg.y + svg.height / 2)),
      gap: sr.left - svg.right,
      fits: svg.left >= r.left - 0.5 && sr.right <= r.right + 0.5,
      clipped: sp.scrollWidth > sp.clientWidth + 1
    };
  });
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    for (const view of ['today', 'projects', 'spheres', 'diary']) {
      await page.locator(`.nav button[data-v=${view}]`).click();
      await page.waitForSelector('#v-' + view + '.on');
      await page.waitForTimeout(600);
      const m = await rowBox();
      assert.equal(m.view, view, `${width}: открыт раздел ${view}`);
      assert.ok(m.gap > 0, `${width} ${m.text}: подпись справа от значка (зазор ${m.gap.toFixed(1)} px)`);
      assert.ok(m.dy < 1.5, `${width} ${m.text}: значок и подпись на одной линии (сдвиг ${m.dy.toFixed(1)} px)`);
      assert.ok(m.groupDx < 2, `${width} ${m.text}: значок с подписью по центру кнопки (сдвиг ${m.groupDx.toFixed(1)} px)`);
      assert.ok(m.fits, `${width} ${m.text}: значок и подпись не вылезают за кнопку`);
      assert.ok(!m.clipped, `${width} ${m.text}: подпись не обрезана`);
    }
  }
  console.log('OK: значок и подпись активной кнопки в одну строку, по центру, не обрезаются (390 и 360)');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #44 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
