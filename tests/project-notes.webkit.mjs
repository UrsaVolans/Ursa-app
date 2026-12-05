// npm install && npx playwright install webkit && npm run test:project-notes
// Проверка 9.4 (#4): заметки проекта — данные/заметки, лента, фото, ссылки Obsidian.
// WebKit, iPhone 390×844 и 360×780, выдуманные данные.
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

const dayDate = new Date(Date.now() - 4 * 3600e3);
const day = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;
const year = dayDate.getFullYear();
const stamp = '2026-01-01T09:00:00.000Z';
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==', 'base64');
const OBS_NOTE = 'obsidian://open?file=Test%2F%D0%97%D0%B0%D0%BC%D0%B5%D1%82%D0%BA%D0%B0.md';
const OBS_VISION = 'obsidian://open?file=Test%2F%D0%92%D0%B8%D0%B4%D0%B5%D0%BD%D0%B8%D0%B5.md';
const OBS_PROJECT = 'obsidian://open?file=Test%2F%D0%9F%D1%80%D0%BE%D0%B5%D0%BA%D1%82.md';
const docs = new Map([
  ['settings/main', { id: 'main', spheresSetup: true }],
  ['spheres/sphere-home', { id: 'sphere-home', title: 'Дом', color: '#35A58C', order: 1, createdAt: stamp, updatedAt: stamp }],
  ['projects/project-notes', { id: 'project-notes', title: 'Выдуманный проект', status: 'active', year, order: 1, sphereIds: ['sphere-home'], icon: 'star', vision: 'Видение: ' + OBS_VISION, createdAt: stamp, updatedAt: stamp }]
]);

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

  const tap = async locator => {
    await locator.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
    await page.waitForTimeout(80);
    let box = null, prev = null;
    for(let i = 0; i < 30; i++){
      box = await locator.boundingBox();
      if(box && prev && Math.abs(box.x - prev.x) < 1 && Math.abs(box.y - prev.y) < 1 && Math.abs(box.width - prev.width) < 1) break;
      prev = box;
      await page.waitForTimeout(50);
    }
    assert.ok(box, 'Элемент виден для тапа: ' + locator);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const tab = key => page.locator(`#pjBody .pjseg button`, { hasText: key });
  const noteCards = () => page.locator('#pjBody .pnote');
  const noteRec = () => [...docs].find(([key]) => key.startsWith('projectNotes/'))?.[1];
  const photoRec = () => [...docs].find(([key]) => key.startsWith('photos/'))?.[1];

  await page.locator('[data-v=projects]').click();
  await page.locator('#projList .pcard[data-id="project-notes"]').click();
  await page.waitForSelector('#v-project.on');
  await page.waitForSelector('#pjBody .pjseg');

  // 1. Переключатель «Данные / Заметки», в данных заметок нет
  assert.deepEqual(await page.locator('#pjBody .pjseg button').allTextContents(), ['Данные', 'Заметки']);
  assert.equal(await page.locator('#pjBody .pjseg button').first().getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#pjBody .pjnote-add').count(), 0);
  assert.equal(await noteCards().count(), 0);
  await tap(tab('Заметки'));
  await page.waitForSelector('#pjBody .pjnotes-feed');
  assert.equal(await noteCards().count(), 0);
  assert.equal(await page.locator('#pjBody .pjnotes-feed .soon').innerText(), 'Пока заметок нет');
  assert.equal(await page.locator('#pjBody .pjstats').count(), 0, 'В «Заметках» нет блоков данных');
  console.log('OK: режимы «Данные / Заметки», пустая лента');

  // 2. Новая заметка: дата сегодня, текст с obsidian-ссылкой, фото
  await tap(page.locator('#pjBody .pjnote-add'));
  await page.waitForSelector('#projNoteEd.on');
  assert.equal(await page.locator('#pnDate').inputValue(), day, 'Дата по умолчанию — сегодня');
  await page.locator('#pnText').fill('Первая заметка: ' + OBS_NOTE);
  await page.locator('#pnFile').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PHOTO });
  await page.waitForSelector('#pnPhoto.has');
  await tap(page.locator('#pnSave'));
  await page.waitForFunction(() => !document.querySelector('#projNoteEd').classList.contains('on'));
  await page.waitForSelector('#pjBody .pnote');
  assert.equal(await noteCards().count(), 1);
  const saved = noteRec();
  assert.equal(saved.projectId, 'project-notes');
  assert.equal(saved.date, day);
  assert.equal(saved.text, 'Первая заметка: ' + OBS_NOTE, 'В данных полный адрес');
  assert.ok(saved.photoId, 'Заметка хранит ссылку на фото');
  assert.ok(photoRec().data.startsWith('data:image/jpeg;base64,'), 'Фото сжато в JPEG');
  const cardText = (await noteCards().first().locator('.pnote-text').innerText()).replace(/\s+/g, ' ').trim();
  assert.equal(cardText, 'Первая заметка: Заметка', 'В ленте короткое имя Obsidian-заметки');
  assert.equal(await noteCards().first().locator('.pnote-text a').getAttribute('href'), OBS_NOTE);
  assert.equal(await noteCards().first().getAttribute('data-date'), day);
  console.log('OK: заметка с датой, короткой ссылкой и сжатым фото');

  // 2б. Тап по ссылке в заметке открывает её и не открывает шторку
  await page.evaluate(() => {
    window.__obs = [];
    document.addEventListener('click', e => {
      const a = e.target.closest('.pnote-text a');
      if (a) { window.__obs.push(a.getAttribute('href')); e.preventDefault(); }
    }, true);
  });
  await tap(noteCards().first().locator('.pnote-text a'));
  assert.deepEqual(await page.evaluate(() => window.__obs), [OBS_NOTE]);
  assert.equal(await page.locator('#projNoteEd').evaluate(el => el.classList.contains('on')), false, 'Ссылка в заметке не открывает шторку');
  await page.waitForTimeout(400);
  console.log('OK: ссылка в заметке открывается, шторка не мешает');

  // 3. Фото крупно по тапу
  await tap(noteCards().first().locator('.pnote-photo'));
  await page.waitForFunction(() => !document.querySelector('#photoView').hidden);
  assert.ok((await page.locator('#photoViewImg').getAttribute('src')).startsWith('data:image/jpeg;base64,'));
  await tap(page.locator('#photoView'));
  await page.waitForFunction(() => document.querySelector('#photoView').hidden);
  console.log('OK: фото открывается крупно и закрывается');

  // 4. Тап по карточке — правка даты и текста
  const yesterday = (() => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  await tap(noteCards().first().locator('.pnote-date'));
  await page.waitForSelector('#projNoteEd.on');
  assert.equal(await page.locator('#pnText').inputValue(), 'Первая заметка: ' + OBS_NOTE);
  await page.locator('#pnDate').fill(yesterday);
  await page.locator('#pnText').fill('Исправленная заметка');
  await tap(page.locator('#pnSave'));
  await page.waitForFunction(() => !document.querySelector('#projNoteEd').classList.contains('on'));
  await page.waitForFunction(d => document.querySelector('#pjBody .pnote')?.dataset.date === d, yesterday);
  assert.equal(noteRec().date, yesterday, 'Дата заметки сохранилась');
  assert.equal(noteRec().text, 'Исправленная заметка');
  console.log('OK: правка заметки через карточку');

  // 4б. Новое фото заменяет старое, старое не остаётся живым
  const oldPhotoId = noteRec().photoId;
  await tap(noteCards().first().locator('.pnote-date'));
  await page.waitForSelector('#projNoteEd.on');
  await page.waitForSelector('#pnPhoto.has');
  await page.locator('#pnFile').setInputFiles({ name: 'photo2.png', mimeType: 'image/png', buffer: PHOTO });
  await page.waitForTimeout(100);
  await tap(page.locator('#pnSave'));
  await page.waitForFunction(() => !document.querySelector('#projNoteEd').classList.contains('on'));
  const newPhotoId = noteRec().photoId;
  assert.ok(newPhotoId && newPhotoId !== oldPhotoId, 'У заметки новое фото');
  assert.ok(docs.get('photos/' + oldPhotoId).deletedAt, 'Старое фото помечено удалённым');
  assert.equal(docs.get('photos/' + newPhotoId).deletedAt, undefined, 'Новое фото живое');
  console.log('OK: замена фото убирает старое');

  // 4в. Фото можно убрать
  await tap(noteCards().first().locator('.pnote-date'));
  await page.waitForSelector('#projNoteEd.on');
  await page.waitForSelector('#pnPhoto.has');
  await tap(page.locator('#pnPhotoDel'));
  await tap(page.locator('#pnSave'));
  await page.waitForFunction(() => !document.querySelector('#projNoteEd').classList.contains('on'));
  assert.equal(noteRec().photoId, null, 'Заметка без фото');
  assert.ok(docs.get('photos/' + newPhotoId).deletedAt, 'Убранное фото помечено удалённым');
  console.log('OK: фото убирается из заметки');

  // 5. В «Данных» заметок нет, в «Заметках» кнопка с плюсом
  await tap(tab('Данные'));
  await page.waitForSelector('#pjBody .pjstats');
  assert.equal(await noteCards().count(), 0, 'В данных заметок нет');
  assert.equal(await page.locator('#pjBody .pjnote-add').count(), 0, 'В данных нет строки заметки');
  await tap(tab('Заметки'));
  assert.equal((await page.locator('#pjBody .pjnote-add').innerText()).trim(), 'Записать заметку…');
  assert.equal(await page.locator('#pjBody .pjnote-add svg').count(), 1, 'У кнопки плюс');
  assert.equal(await page.locator('#pjBody .pjnote-add i').count(), 0, 'Кружка-чекбокса нет');
  await tap(tab('Данные'));
  console.log('OK: заметки только во вкладке «Заметки», кнопка с плюсом');

  // 6. Ссылка Obsidian в видении: коротко, тап не открывает настройки
  const vision = page.locator('#pjBody .pjvision');
  assert.equal(await vision.locator('a').innerText(), 'Видение');
  assert.equal(await vision.locator('a').getAttribute('href'), OBS_VISION);
  await page.evaluate(() => {
    window.__obs = [];
    document.addEventListener('click', e => {
      const a = e.target.closest('.pjvision a');
      if (a) { window.__obs.push(a.getAttribute('href')); e.preventDefault(); e.stopPropagation(); }
    }, true);
  });
  await tap(vision.locator('a'));
  assert.deepEqual(await page.evaluate(() => window.__obs), [OBS_VISION]);
  assert.equal(await page.locator('#projEd').evaluate(el => el.classList.contains('on')), false, 'Тап по ссылке не открывает настройки');
  console.log('OK: ссылка в видении короткая и не открывает шторку');

  // 7. Поле «Заметка в Obsidian» принимает ссылку и показывает имя
  await tap(page.locator('#pjEdit'));
  await page.waitForSelector('#projEd.on');
  await page.locator('#peNote').fill(OBS_PROJECT);
  await page.waitForFunction(() => document.querySelector('#peNoteLinks a')?.textContent === 'Проект');
  assert.equal(await page.locator('#peNoteLinks a').getAttribute('href'), OBS_PROJECT);
  await tap(page.locator('#peSave'));
  await page.waitForFunction(() => !document.querySelector('#projEd').classList.contains('on'));
  assert.equal([...docs].find(([key]) => key === 'projects/project-notes')[1].obsidianNote, OBS_PROJECT);
  console.log('OK: поле Obsidian принимает ссылку и показывает имя');

  // 8. «…» → удалить с подтверждением
  await tap(tab('Заметки'));
  await page.waitForSelector('#pjBody .pnote');
  await tap(page.locator('#pjBody .pnote-more'));
  await page.waitForSelector('#pjBody .pnote-pop');
  await tap(page.locator('#pjBody .pnote-pop .mrow.red'));
  await page.waitForSelector('#confirm.on');
  await tap(page.locator('#cfYes'));
  await page.waitForFunction(() => !document.querySelector('#pjBody .pnote'));
  assert.ok(noteRec().deletedAt, 'Заметка помечена удалённой');
  assert.equal(await page.locator('#pjBody .pjnotes-feed .soon').innerText(), 'Пока заметок нет');
  console.log('OK: удаление через «…» с подтверждением');

  // 9. Заметки и фото попадают в общий снимок для файла и бэкапов
  const snap = await page.evaluate(() => {
    const s = snapshot();
    return { notes: (s.data.projectNotes || []).length, photos: (s.data.photos || []).length, colls: COLLS };
  });
  assert.equal(snap.notes, 1, 'В снимке есть заметки проекта');
  assert.equal(snap.photos, 2, 'В снимке есть фото');
  assert.ok(snap.colls.includes('projectNotes') && snap.colls.includes('photos'));
  console.log('OK: заметки и фото входят в «Скачать всё» и бэкапы');

  // 10. Помещается на 390 и 360 px, поля ввода не меньше 16 px
  await tap(tab('Заметки'));
  await tap(page.locator('#pjBody .pjnote-add'));
  await page.waitForSelector('#projNoteEd.on');
  await page.locator('#pnText').fill('Заметка для проверки ширины');
  await tap(page.locator('#pnSave'));
  await page.waitForSelector('#pjBody .pnote');
  for(const width of [390, 360]){
    await page.setViewportSize({ width, height: width === 390 ? 844 : 780 });
    await page.waitForTimeout(200);
    const fits = await page.evaluate(() => {
      const card = document.querySelector('#pjBody .pnote').getBoundingClientRect();
      const body = document.querySelector('#pjBody').getBoundingClientRect();
      return card.left >= body.left - 1 && card.right <= body.right + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1;
    });
    assert.equal(fits, true, 'Карточка заметки помещается по ширине: ' + width);
  }
  const inputFont = await page.evaluate(() => getComputedStyle(document.querySelector('#pnText')).fontSize);
  assert.ok(parseFloat(inputFont) >= 16, 'Поле заметки не меньше 16 px: ' + inputFont);
  console.log('OK: карточки и поля помещаются на 390 и 360 px');

  assert.deepEqual(errors, [], 'JS-ошибок быть не должно');
  console.log('Все проверки 9.4 пройдены: WebKit, iPhone 390×844 и 360×780, hasTouch.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
