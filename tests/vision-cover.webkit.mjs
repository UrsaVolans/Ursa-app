// npm install && npx playwright install webkit && npm run test:vision-cover
// Экран проекта: обложка, название, видение (#31 was reverted by the owner).
// Карточка в списке «Проекты»: сфера выше названия (#68).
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
const stamp = '2026-01-01T09:00:00.000Z';
// Очень светлая обложка: приложение само ставит класс lightcover (#100).
const LIGHT_COVER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['spheres/sphere-home', { id: 'sphere-home', title: 'Дом', color: '#35A58C', order: 1, createdAt: stamp, updatedAt: stamp }],
  ['projects/project-repair', { id: 'project-repair', title: 'Ремонт', status: 'active', year, order: 1, sphereIds: ['sphere-home'], icon: 'home', vision: 'Светлая кухня', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-book', { id: 'project-book', title: 'Книга', status: 'active', year, order: 2, sphereIds: ['sphere-home'], icon: 'book', createdAt: stamp, updatedAt: stamp }],
  ['projects/project-light', { id: 'project-light', title: 'Светлая', status: 'active', year, order: 3, sphereIds: ['sphere-home'], icon: 'star', cover: LIGHT_COVER, createdAt: stamp, updatedAt: stamp }]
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

  async function blockOrder() {
    return page.evaluate(() => {
      const kids = [...document.querySelector('#pjBody').children];
      const idx = cls => kids.findIndex(el => el.classList.contains(cls));
      const vision = kids.find(el => el.classList.contains('pjvision') || el.classList.contains('pjaddv'));
      return {
        vision: idx('pjvision') >= 0 ? idx('pjvision') : idx('pjaddv'),
        cover: idx('pjcover'),
        title: idx('pjtitle'),
        text: vision && vision.textContent
      };
    });
  }

  await page.locator('[data-v=projects]').click();
  await page.waitForSelector('#projList .pcard[data-id="project-repair"]');
  const card = await page.evaluate(() => {
    const el = document.querySelector('#projList .pcard[data-id="project-repair"]');
    const title = el.querySelector('.ptitle').getBoundingClientRect();
    const sph = el.querySelector('.psph').getBoundingClientRect();
    return {
      titleText: el.querySelector('.ptitle').textContent,
      sphText: el.querySelector('.psph').textContent.trim(),
      titleTop: title.top,
      sphBottom: sph.bottom
    };
  });
  assert.equal(card.titleText, 'Ремонт');
  assert.ok(card.sphText.includes('Дом'), `На карточке должна быть сфера: ${card.sphText}`);
  assert.ok(card.sphBottom <= card.titleTop + 1, `Сфера должна быть выше названия: ${JSON.stringify(card)}`);
  console.log('OK: на карточке проекта сфера выше названия');

  // #100: на светлой обложке название, статус, сфера и цифры — без тени;
  // прозрачность надписей 50 %, круг с иконкой — 32 % (owner decision of 2026-12-05).
  await page.waitForSelector('#projList .pcard[data-id="project-light"].lightcover');
  const lightCard = await page.evaluate(() => {
    const card = document.querySelector('#projList .pcard[data-id="project-light"]');
    const read = sel => {
      const cs = getComputedStyle(card.querySelector(sel));
      return { color: cs.color, shadow: cs.textShadow };
    };
    return {
      pill: getComputedStyle(card.querySelector('.ppill')).backgroundColor,
      title: read('.ptitle'), stat: read('.pstat'), sph: read('.psph'), nums: read('.pnums')
    };
  });
  assert.equal(lightCard.pill, 'rgba(40, 46, 56, 0.32)', `Фон кружка с иконкой: ${lightCard.pill}`);
  for (const part of ['title', 'stat', 'sph', 'nums']) {
    assert.equal(lightCard[part].color, 'rgba(40, 46, 56, 0.5)', `На светлой обложке у «${part}» прозрачность 50 %: ${lightCard[part].color}`);
    assert.equal(lightCard[part].shadow, 'none', `На светлой обложке у «${part}» не должно быть тени: ${lightCard[part].shadow}`);
  }
  console.log('OK: на светлой обложке название, статус, сфера и цифры — 50 % и без тени');

  await page.locator('#projList .pcard[data-id="project-repair"]').click();
  await page.waitForSelector('#v-project.on');
  await page.waitForSelector('#pjBody .pjcover');
  const withVision = await blockOrder();
  assert.ok(withVision.vision >= 0 && withVision.cover >= 0 && withVision.title >= 0, 'На экране есть видение, обложка и название');
  assert.ok(withVision.cover < withVision.title, `Обложка выше названия: ${JSON.stringify(withVision)}`);
  assert.ok(withVision.title < withVision.vision, `Видение под названием: ${JSON.stringify(withVision)}`);
  assert.equal(withVision.text, 'Светлая кухня');
  console.log('OK: на экране проекта обложка, затем название, затем видение');

  await page.locator('#pjBack').click();
  await page.locator('#projList .pcard[data-id="project-book"]').click();
  await page.waitForSelector('#pjBody .pjaddv');
  const noVision = await blockOrder();
  assert.ok(noVision.cover < noVision.title, `Обложка выше названия: ${JSON.stringify(noVision)}`);
  assert.ok(noVision.title < noVision.vision, `«Добавить видение» под названием: ${JSON.stringify(noVision)}`);
  assert.ok(noVision.text.includes('Добавить видение'));
  console.log('OK: без видения кнопка «Добавить видение» тоже под названием');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки WebKit пройдены: iPhone 390×844, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
