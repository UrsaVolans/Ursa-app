// npm install && npx playwright install webkit && npm run test:pull-refresh
// Проверка #50: «потянуть вниз» — индикатор как в iPhone, плавный жест, «Уменьшение движения» (#45).
// Сенсорные события собираем в странице (WebKit, iPhone 390×844); API заменён памятью теста.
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
const stamp = '2026-01-01T09:00:00.000Z';
const docs = new Map([['settings/main', { id: 'main', spheresSetup: true }]]);
for (let i = 1; i <= 24; i += 1) {
  docs.set('tasks/task-' + i, {
    id: 'task-' + i, title: 'Выдуманное дело ' + i, status: 'open', date: day,
    dayPart: 'any', order: i, createdAt: stamp, updatedAt: stamp
  });
}

// Статическая проверка: в стилях индикатора нет «голых» px (docs/design-system.md)
const css = fs.readFileSync(path.join(appDir, 'css/base.css'), 'utf8');
const ptrCss = css.split('\n').filter(l => /\.ptr|ptrspin/.test(l)).join('\n');
assert.ok(ptrCss.includes('.ptr'), 'Стили индикатора .ptr не найдены');
assert.ok(!/\d(\.\d+)?px/.test(ptrCss), 'В стилях индикатора не должно быть «голых» px');
assert.ok(/steps\(8\)/.test(ptrCss), 'Крутится шагами: animation … steps(8)');

// Считаем, какие слушатели touchmove висят на документе (и какие из них умеют отменять прокрутку)
const trackListeners = () => {
  const state = { all: 0, blocking: 0 };
  window.__tm = state;
  const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
  const live = new Map();
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (this === document && type === 'touchmove') {
      const capture = typeof opts === 'boolean' ? opts : !!(opts && opts.capture);
      const key = fn + '|' + capture;
      if (!live.has(key)) { live.set(key, !(opts && typeof opts === 'object' && opts.passive === true)); }
      state.all = live.size; state.blocking = [...live.values()].filter(Boolean).length;
    }
    return add.call(this, type, fn, opts);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    if (this === document && type === 'touchmove') {
      const capture = typeof opts === 'boolean' ? opts : !!(opts && opts.capture);
      live.delete(fn + '|' + capture);
      state.all = live.size; state.blocking = [...live.values()].filter(Boolean).length;
    }
    return remove.call(this, type, fn, opts);
  };
};

let browser;
const errors = [];
const newPage = async (reducedMotion) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion
  });
  const page = await context.newPage();
  await page.addInitScript(trackListeners);
  // Перезагрузка ждёт незаконченные записи (как в приложении). Держим «запись» открытой —
  // так индикатор, пока идёт обновление, спокойно можно рассматривать.
  const hold = { loads: 0 };
  hold.on = () => page.evaluate(() => { window.__done = null; writeJobs.add(new Promise(r => { window.__done = r; })); });
  hold.release = () => page.evaluate(() => window.__done());
  await page.route('**/*', async route => {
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
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (url.hostname !== '127.0.0.1') return route.abort();          // шрифты из интернета не нужны
    if (req.isNavigationRequest()) hold.loads += 1;
    return route.continue();
  });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?server`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#boot.gone', { state: 'attached' });
  await page.waitForSelector('#v-today.on .twrap');
  return { context, page, hold };
};

// Один палец: touchstart / touchmove / touchend настоящими TouchEvent. Возвращает, отменил ли код прокрутку.
const finger = (page, type, y, x = 195) => page.evaluate(({ type, y, x }) => {
  const g = (window.__finger ||= { id: 7, target: null });
  if (type === 'touchstart') g.target = document.elementFromPoint(x, y);
  const touch = document.createTouch(window, g.target, g.id, x, y, x, y);   // в WebKit new Touch(...) недоступен
  const list = type === 'touchend' ? document.createTouchList() : document.createTouchList(touch);
  const ev = new TouchEvent(type, { bubbles: true, cancelable: true, touches: list, targetTouches: list, changedTouches: document.createTouchList(touch) });
  return g.target.dispatchEvent(ev) === false;
}, { type, y, x });

const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const ptrState = page => page.evaluate(() => {
  const el = document.querySelector('#ptr'), cs = getComputedStyle(el), svg = el.querySelector('svg');
  const lines = [...el.querySelectorAll('line')].map(l => +getComputedStyle(l).opacity);
  const r = svg.getBoundingClientRect();
  return {
    cls: el.className, visible: cs.visibility === 'visible', lines, shown: lines.filter(o => o > 0.01).length,
    top: r.top, bg: cs.backgroundColor, shadow: cs.boxShadow, color: cs.color,
    svgAnim: getComputedStyle(svg).animationName, svgDur: getComputedStyle(svg).animationDuration,
    svgTiming: getComputedStyle(svg).animationTimingFunction, running: svg.getAnimations().filter(a => a.playState === 'running').length,
    transition: cs.transitionDuration, blocking: window.__tm.blocking
  };
});
const isTransparent = c => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';

try {
  browser = await webkit.launch({ headless: true });

  // ───────────── Обычные настройки движения ─────────────
  {
    const { context, page, hold } = await newPage('no-preference');
    assert.equal((await page.evaluate(() => window.scrollY)), 0, 'Страница открыта вверху');
    const idle = await ptrState(page);
    assert.equal(idle.visible, false, 'Пока не тянем, индикатора не видно');
    assert.equal(idle.blocking, 0, 'Пока не тянем, на документе нет слушателя touchmove, который может отменять прокрутку (#44)');
    const lineCount = await page.locator('#ptr line').count();
    assert.equal(lineCount, 8, 'Индикатор — 8 лучиков');
    assert.equal(await page.locator('#ptr line').first().evaluate(l => getComputedStyle(l).strokeLinecap), 'round', 'Лучики со скруглёнными концами');
    console.log('OK: в покое индикатора нет, слушателя touchmove нет, лучиков 8');

    // — тянем вниз: лучики проявляются по одному, значок едет за пальцем плавно —
    const y0 = 60;
    await finger(page, 'touchstart', y0);
    assert.equal((await ptrState(page)).blocking, 1, 'Слушатель touchmove появляется на время жеста');
    const samples = [];
    let prevented = [];
    for (let pull = 0; pull <= 70; pull += 5) {
      prevented.push(await finger(page, 'touchmove', y0 + 6 + pull));   // 6 — порог распознавания жеста
      await frame(page);
      samples.push({ pull, ...(await ptrState(page)) });
    }
    assert.ok(prevented.slice(1).every(Boolean), 'Во время протягивания прокрутка страницы отменяется (нет «резинки» под пальцем)');
    const mid = samples.find(s => s.pull === 25), full = samples.at(-1);
    assert.ok(samples.every(s => s.visible), 'При протягивании индикатор виден');
    assert.ok(mid.shown >= 1 && mid.shown < 8, `На четверти пути проявилась только часть лучиков: ${mid.shown}`);
    assert.equal(full.shown, 8, 'У порога проявились все 8 лучиков');
    const shownSeq = samples.map(s => s.shown);
    assert.deepEqual(shownSeq, [...shownSeq].sort((a, b) => a - b), 'Лучики только прибавляются: ' + shownSeq);
    const sum = s => s.lines.reduce((a, b) => a + b, 0);
    for (let i = 1; i < samples.length; i += 1) assert.ok(sum(samples[i]) >= sum(samples[i - 1]) - 1e-6, 'Яркость растёт вместе с натяжением');
    assert.ok(mid.lines.slice(0, 8).some(o => o > 0 && o < 1) || mid.shown > 1, 'Лучики проявляются плавно, а не рывком');
    // гладкость: за один шаг пальца значок сдвигается понемногу, без скачков и без отката
    const tops = samples.map(s => s.top);
    for (let i = 1; i < tops.length; i += 1) {
      const step = tops[i] - tops[i - 1];
      assert.ok(step >= -0.01, `Значок не должен ехать назад: ${tops[i - 1]} → ${tops[i]}`);
      assert.ok(step < 6, `Скачок значка за шаг пальца 5: ${step}`);
    }
    assert.ok(tops.at(-1) - tops[0] > 8, 'Значок заметно спускается за пальцем');
    assert.ok(samples.every(s => /^0s(, 0s)*$/.test(s.transition)), 'Пока тянем, значок не «догоняет» с задержкой (без transition)');
    assert.ok(!samples.some(s => s.cls.includes('loading')), 'Пока палец тянет, значок не крутится');
    assert.ok(isTransparent(full.bg) && full.shadow === 'none', `Без подложки и тени: bg=${full.bg}, shadow=${full.shadow}`);
    const ink3 = await page.evaluate(() => { const t = document.createElement('i'); t.style.color = 'var(--ink3)'; document.body.append(t); const c = getComputedStyle(t).color; t.remove(); return c; });
    assert.equal(full.color, ink3, 'Цвет значка — var(--ink3)');
    console.log('OK: при протягивании лучики проявляются по одному, значок плавно едет за пальцем, без подложки');

    // — отпустили рано: ничего не происходит, значок уходит —
    await finger(page, 'touchmove', y0 + 6 + 30);                    // вернули палец назад, до порога не дотянули
    await frame(page);
    await finger(page, 'touchend', y0 + 6 + 30);
    await page.waitForFunction(() => !document.querySelector('#ptr').classList.contains('on'), null, { timeout: 2000 });
    assert.equal(hold.loads, 1, 'Короткое натяжение не перезагружает страницу');
    assert.equal((await ptrState(page)).blocking, 0, 'После жеста слушатель touchmove снят');
    console.log('OK: короткое натяжение — страница не перезагрузилась, индикатор ушёл, слушатель снят');

    // — обычная прокрутка вверх от самого верха: слушатель снимается сразу —
    await finger(page, 'touchstart', 400);
    assert.equal((await ptrState(page)).blocking, 1);
    const upPrevented = await finger(page, 'touchmove', 380);
    assert.equal(upPrevented, false, 'Движение вверх не отменяем — страница прокручивается как обычно');
    assert.equal((await ptrState(page)).blocking, 0, 'После первого же движения вверх слушатель снят');
    await finger(page, 'touchend', 380);
    assert.equal((await ptrState(page)).visible, false, 'Индикатор при прокрутке вверх не показывается');
    // — не наверху страницы: слушатель даже не ставится —
    await page.evaluate(() => window.scrollTo(0, 300));
    await finger(page, 'touchstart', 400);
    assert.equal((await ptrState(page)).blocking, 0, 'Когда страница прокручена, слушателя touchmove нет');
    await finger(page, 'touchmove', 460); await finger(page, 'touchend', 460);
    assert.equal((await ptrState(page)).visible, false, 'Не наверху — индикатора нет');
    await page.evaluate(() => window.scrollTo(0, 0));
    console.log('OK: обычная прокрутка не ждёт наш код (слушатель снят или не ставится)');

    // — тянем дальше порога и отпускаем: крутится, пока страница перезагружается —
    await hold.on();
    await finger(page, 'touchstart', y0);
    for (let pull = 0; pull <= 90; pull += 6) { await finger(page, 'touchmove', y0 + 6 + pull); await frame(page); }
    await finger(page, 'touchend', y0 + 6 + 90);
    await page.waitForFunction(() => document.querySelector('#ptr').classList.contains('loading'));
    await page.waitForTimeout(350);                                  // дать значку доехать до места
    const spin = await ptrState(page);
    assert.equal(spin.visible, true, 'После отпускания индикатор остаётся на экране');
    assert.equal(spin.shown, 8, 'После отпускания видны все лучики');
    assert.equal(spin.svgAnim, 'ptrspin', 'Крутится анимацией ptrspin');
    assert.equal(spin.svgDur, '1s', 'Примерно один оборот в секунду');
    assert.ok(/steps\(8/.test(spin.svgTiming), 'Крутится шагами: ' + spin.svgTiming);
    assert.equal(spin.running, 1, 'Анимация реально идёт');
    const angles = [];
    for (let i = 0; i < 6; i += 1) {
      angles.push(await page.evaluate(() => { const m = getComputedStyle(document.querySelector('#ptr svg')).transform; if (m === 'none') return 0; const [a, b] = m.slice(7, -1).split(',').map(Number); return Math.round(Math.atan2(b, a) * 180 / Math.PI + 360) % 360; }));
      await page.waitForTimeout(90);
    }
    assert.ok(angles.every(a => a % 45 === 0), 'Поворот только шагами по 45°: ' + angles);
    assert.ok(new Set(angles).size > 1, 'Значок действительно поворачивается: ' + angles);
    assert.equal(hold.loads, 1, 'Пока запись не закончена, страница не перезагружается');
    await hold.release();
    await page.waitForSelector('#boot.gone', { state: 'attached' });
    await page.waitForSelector('#v-today.on .twrap');
    assert.equal(hold.loads, 2, 'После окончания записи страница перезагрузилась');
    assert.equal((await ptrState(page)).visible, false, 'После перезагрузки индикатора нет');
    console.log('OK: после отпускания индикатор крутится шагами, пока страница перезагружается');
    await context.close();
  }

  // ───────────── «Уменьшение движения» включено (#45) ─────────────
  {
    const { context, page, hold } = await newPage('reduce');
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    await hold.on();
    const y0 = 60;
    await finger(page, 'touchstart', y0);
    for (let pull = 0; pull <= 40; pull += 10) { await finger(page, 'touchmove', y0 + 6 + pull); await frame(page); }
    const part = await ptrState(page);
    assert.ok(part.visible && part.shown >= 1 && part.shown < 8, 'С «Уменьшением движения» индикатор тоже проявляется вслед за пальцем');
    for (let pull = 50; pull <= 90; pull += 10) { await finger(page, 'touchmove', y0 + 6 + pull); await frame(page); }
    await finger(page, 'touchend', y0 + 6 + 90);
    await page.waitForFunction(() => document.querySelector('#ptr').classList.contains('loading'));
    await page.waitForTimeout(350);
    const calm = await ptrState(page);
    assert.equal(calm.visible, true, 'Индикатор остаётся видимым, пока страница обновляется');
    assert.equal(calm.shown, 8, 'Видны все лучики');
    assert.equal(calm.svgAnim, 'none', 'Не крутится: ' + calm.svgAnim);
    assert.equal(calm.running, 0, 'Никаких идущих анимаций');
    assert.ok(/^0s(, 0s)*$/.test(calm.transition), 'Без плавных переходов: ' + calm.transition);
    assert.equal(hold.loads, 1, 'Пока запись не закончена, страница не перезагружается');
    await hold.release();
    await page.waitForSelector('#boot.gone', { state: 'attached' });
    assert.equal(hold.loads, 2, 'Обновление всё равно запускается');
    console.log('OK: «Уменьшение движения» — индикатор виден, но не крутится и без переходов; обновление работает');
    await context.close();
  }

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки #50 пройдены: WebKit, iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
