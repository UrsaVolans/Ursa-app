// npm install && npx playwright install webkit && npm run test:view-enter
// Проверка #86: после обновления раздел не выезжает; при переключении вкладок анимация остаётся.
// WebKit, iPhone 390×844. API заменён памятью теста.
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
for (let i = 1; i <= 8; i += 1) {
  docs.set('tasks/task-' + i, { id: 'task-' + i, title: 'Выдуманное дело ' + i, status: 'open', date: day, dayPart: 'any', order: i, createdAt: stamp, updatedAt: stamp });
}
for (let i = 1; i <= 4; i += 1) {
  docs.set('projects/project-' + i, { id: 'project-' + i, title: 'Проект ' + i, status: 'active', year, order: i, icon: 'star', createdAt: stamp, updatedAt: stamp });
}
for (let i = 1; i <= 3; i += 1) {
  docs.set('spheres/sphere-' + i, { id: 'sphere-' + i, title: 'Сфера ' + i, color: '#7B5CFA', order: i, createdAt: stamp, updatedAt: stamp });
}

const css = fs.readFileSync(path.join(appDir, 'css/base.css'), 'utf8');
assert.ok(/\.view\.on\.enter\{[^}]*animation:fade/.test(css), 'Анимация появления должна висеть на .view.on.enter, а не на каждом .view.on');
assert.ok(/@media \(prefers-reduced-motion:reduce\)\{\.view\.on\.enter\{animation:none\}\}/.test(css), 'При «Уменьшении движения» анимация появления выключена');
assert.ok(!/\.view\.on\{display:block;animation:fade/.test(css), 'У .view.on больше не должно быть анимации само по себе');

const INIT = () => {
  window.__log = [];
  const box = (id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      t: +r.top.toFixed(2), op: +(+cs.opacity).toFixed(3),
      anim: cs.animationName, enter: el.classList.contains('enter'), on: el.classList.contains('on')
    };
  };
  const snap = (tag) => {
    const boot = document.querySelector('#boot');
    const view = document.querySelector('.view.on');
    window.__log.push({
      tag, t: +performance.now().toFixed(0),
      view: view && view.id,
      bootGone: !!(boot && boot.classList.contains('gone')),
      bootOp: boot ? +(+getComputedStyle(boot).opacity).toFixed(3) : null,
      today: box('v-today'), projects: box('v-projects'), spheres: box('v-spheres')
    });
  };
  const loop = () => { if (!window.__stop) { snap('raf'); requestAnimationFrame(loop); } };
  requestAnimationFrame(loop);
};

let browser;
const errors = [];
const newPage = async (reducedMotion = 'no-preference') => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion
  });
  const page = await context.newPage();
  await page.addInitScript(INIT);
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    const json = value => route.fulfill({ contentType: 'application/json', body: JSON.stringify(value) });
    // Небольшая задержка, как на телефоне: заставка живёт дольше анимации появления
    if (url.pathname === '/api/doc' && url.searchParams.get('path') === 'settings/main' && req.method() === 'GET') {
      await new Promise(r => setTimeout(r, 400));
    }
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
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (url.hostname !== '127.0.0.1') return route.abort();
    return route.continue();
  });
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  return { context, page };
};

const recs = page => page.evaluate(() => window.__log);
const keyOf = screen => screen === 'today' ? 'today' : screen === 'projects' ? 'projects' : 'spheres';

function afterSplash(log, screen) {
  const gone = log.find(r => r.bootGone);
  assert.ok(gone, `${screen}: заставка должна погаснуть`);
  const slice = log.filter(r => r.bootGone && r.t <= gone.t + 400);
  assert.ok(slice.length >= 5, `${screen}: мало кадров после заставки (${slice.length})`);
  return { gone, slice };
}

try {
  browser = await webkit.launch({ headless: true });

  // ───────────── После обновления экран стоит ровно ─────────────
  {
    const { context, page } = await newPage();
    await page.waitForSelector('#v-today.on');

    for (const screen of ['today', 'projects', 'spheres']) {
      if (screen !== 'today') {
        await page.locator(`[data-v=${screen}]`).click();
        await page.waitForSelector(`#v-${screen}.on`);
        await page.waitForTimeout(350); // пусть анимация вкладки доиграет, если она есть
      }
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
        page.evaluate(() => location.reload())
      ]);
      await page.waitForSelector('#boot.gone', { state: 'attached' });
      await page.waitForTimeout(450);
      const log = await recs(page);
      const { gone, slice } = afterSplash(log, screen);
      assert.equal(gone.view, 'v-' + screen, `${screen}: после обновления должен открыться тот же экран, а не ${gone.view}`);
      const pts = slice.map(r => r[keyOf(screen)]).filter(Boolean);
      const tops = pts.map(p => p.t), ops = pts.map(p => p.op);
      const dTop = Math.max(...tops) - Math.min(...tops);
      const dOp = Math.max(...ops) - Math.min(...ops);
      assert.ok(dTop < 0.5, `${screen}: после заставки верх не должен меняться (${tops[0]} → ${tops.at(-1)}, Δ${dTop.toFixed(2)})`);
      assert.ok(dOp < 0.02, `${screen}: после заставки прозрачность не должна меняться (${ops[0]} → ${ops.at(-1)})`);
      assert.ok(ops.every(o => o === 1), `${screen}: раздел уже полностью виден, когда гаснет заставка`);
      assert.ok(pts.every(p => !p.enter), `${screen}: класса enter после обновления быть не должно`);
      assert.ok(pts.every(p => p.anim === 'none'), `${screen}: анимация появления не должна идти (${[...new Set(pts.map(p => p.anim))]})`);
      console.log(`OK: после обновления «${screen === 'today' ? 'Сегодня' : screen === 'projects' ? 'Проекты' : 'Сферы'}» стоит ровно (Δtop=${dTop.toFixed(2)}, opacity=${ops[0]})`);
    }
    await context.close();
  }

  // ───────────── Переключение вкладок по-прежнему с появлением ─────────────
  {
    const { context, page } = await newPage();
    await page.waitForSelector('#v-today.on');
    await page.waitForTimeout(80);
    await page.evaluate(() => { window.__log = []; });
    await page.locator('[data-v=projects]').click();
    await page.waitForSelector('#v-projects.on');
    await page.waitForTimeout(320);
    const log = await recs(page);
    const pts = log.map(r => r.projects).filter(p => p && p.on);
    assert.ok(pts.length >= 5, 'Должны быть кадры открытых «Проектов»');
    assert.ok(pts.some(p => p.enter && p.anim === 'fade'), 'При переключении на «Проекты» должна играть анимация fade');
    assert.ok(pts.some(p => p.op < 0.95 || p.t > pts.at(-1).t + 0.5), 'В начале появления экран чуть ниже или ещё не полностью проявлен');
    const last = pts.at(-1);
    assert.equal(last.op, 1, 'К концу анимации «Проекты» полностью видны');
    assert.ok(pts[0].t - last.t > 1, `Экран должен чуть выехать снизу: ${pts[0].t} → ${last.t}`);
    console.log(`OK: переключение на «Проекты» с анимацией появления (${pts[0].t} → ${last.t})`);

    await page.evaluate(() => { window.__log = []; });
    await page.locator('[data-v=spheres]').click();
    await page.waitForSelector('#v-spheres.on');
    await page.waitForTimeout(320);
    const log2 = await recs(page);
    const sph = log2.map(r => r.spheres).filter(p => p && p.on);
    assert.ok(sph.some(p => p.enter && p.anim === 'fade'), 'При переключении на «Сферы» тоже должна играть анимация');
    assert.equal(sph.at(-1).op, 1);
    console.log('OK: переключение на «Сферы» тоже с анимацией появления');
    await context.close();
  }

  // ───────────── «Уменьшение движения»: вкладка переключается без анимации ─────────────
  {
    const { context, page } = await newPage('reduce');
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    await page.waitForSelector('#v-today.on');
    await page.waitForTimeout(80);
    await page.evaluate(() => { window.__log = []; });
    await page.locator('[data-v=projects]').click();
    await page.waitForSelector('#v-projects.on');
    await page.waitForTimeout(320);
    const log = await recs(page);
    const pts = log.map(r => r.projects).filter(p => p && p.on);
    assert.ok(pts.length >= 3, 'Должны быть кадры «Проектов»');
    assert.ok(pts.every(p => p.anim === 'none'), 'При «Уменьшении движения» анимации нет: ' + [...new Set(pts.map(p => p.anim))]);
    const tops = pts.map(p => p.t), ops = pts.map(p => p.op);
    assert.ok(Math.max(...tops) - Math.min(...tops) < 0.5, 'Без анимации верх не должен меняться');
    assert.ok(ops.every(o => o === 1), 'Без анимации раздел сразу полностью виден');
    console.log('OK: «Уменьшение движения» — вкладка переключается без выезда и без проявления');
    await context.close();
  }

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #86 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
