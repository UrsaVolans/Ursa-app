/* Заметки проекта (9.4): лента, шторка, одно фото и ссылки Obsidian */
let pjNotesMode = false;   // экран проекта: false — данные, true — заметки
let pn = null;             // шторка заметки

const pjLiveNotes = projectId => [...data.projectNotes.values()]
  .filter(n => !n.deletedAt && n.projectId === projectId)
  .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

function photoOf(id){
  const ph = id && data.photos.get(id);
  return ph && !ph.deletedAt && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(ph.data || '') ? ph : null;
}
function noteDateText(n){
  const d = new Date((n.date || todayKey()) + 'T12:00');
  const opts = {day:'numeric', month:'long'};
  if(d.getFullYear() !== nowDay().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('ru-RU', opts);
}

/* ===== Экран проекта: переключатель и лента ===== */
function pjNotesTab(){
  const seg = document.createElement('div'); seg.className = 'seg pjseg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Что показать');
  [['data', 'Данные'], ['notes', 'Заметки']].forEach(([key, title]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = title;
    b.setAttribute('aria-pressed', String(pjNotesMode === (key === 'notes')));
    b.addEventListener('click', () => { pjNotesMode = key === 'notes'; renderProject(); });
    seg.append(b);
  });
  return seg;
}
function pjNoteAdd(p){
  const b = document.createElement('button'); b.className = 'add pjnote-add';
  b.innerHTML = '<i></i>Записать заметку…';
  b.addEventListener('click', () => openProjectNote(null, p.id));
  return b;
}
function pjNoteMenu(card, note, p){
  closePjNoteMenu();
  const pop = document.createElement('div'); pop.className = 'mspop pnote-pop'; pop.setAttribute('role', 'menu');
  const item = (cls, title, ic, fn) => {
    const b = document.createElement('button'); b.className = 'mrow' + (cls ? ' ' + cls : ''); b.setAttribute('role', 'menuitem');
    b.innerHTML = svgOf(ic, 20, 1.8) + '<span>' + title + '</span>';
    b.addEventListener('click', e => { e.stopPropagation(); closePjNoteMenu(); fn(); });
    return b;
  };
  pop.append(
    item('', 'Изменить', PJ_IC.edit, () => openProjectNote(note.id, p.id)),
    item('red', 'Удалить', '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>', () => deleteProjectNote(note))
  );
  pop.addEventListener('click', e => e.stopPropagation());
  card.append(pop);
}
function closePjNoteMenu(){
  document.querySelectorAll('.pnote-pop').forEach(pop => pop.remove());
  document.querySelectorAll('.pnote-more[aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
document.addEventListener('pointerdown', e => { if(!e.target.closest('.pnote-pop,.pnote-more')) closePjNoteMenu(); });

function pjNoteCard(note, p){
  const card = document.createElement('div'); card.className = 'pnote'; card.dataset.id = note.id; card.dataset.date = note.date || '';
  card.setAttribute('role', 'button'); card.tabIndex = 0;
  const open = () => openProjectNote(note.id, p.id);
  card.addEventListener('click', open);
  card.addEventListener('keydown', e => { if(e.target !== card) return; if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(); } });

  const top = document.createElement('div'); top.className = 'pnote-top';
  const date = document.createElement('span'); date.className = 'pnote-date'; date.textContent = noteDateText(note);
  const more = document.createElement('button'); more.className = 'pnote-more'; more.setAttribute('aria-label', 'Действия с заметкой'); more.setAttribute('aria-expanded', 'false');
  more.innerHTML = svgOf('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', 20, 2);
  more.addEventListener('click', e => { e.stopPropagation(); pjNoteMenu(card, note, p); more.setAttribute('aria-expanded', 'true'); });
  top.append(date, more); card.append(top);

  if(note.text){
    const text = document.createElement('div'); text.className = 'pnote-text'; linkifyNote(text, note.text);
    text.addEventListener('click', e => { if(e.target.closest('a')) e.stopPropagation(); });
    card.append(text);
  }
  const ph = photoOf(note.photoId);
  if(ph){
    const img = document.createElement('img'); img.className = 'pnote-photo'; img.src = ph.data; img.alt = 'Фото к заметке';
    img.addEventListener('click', e => { e.stopPropagation(); openPhotoView(ph.data); });
    card.append(img);
  }
  return card;
}
function pjNotesLatest(p){
  const box = document.createElement('div'); box.className = 'pjnotes';
  box.append(pjNoteAdd(p));
  const list = pjLiveNotes(p.id);
  if(list.length) box.append(pjNoteCard(list[0], p));
  return box;
}
function pjNotesFeed(p){
  const box = document.createElement('div'); box.className = 'pjnotes pjnotes-feed';
  box.append(pjNoteAdd(p));
  const list = pjLiveNotes(p.id);
  if(!list.length){
    const hint = document.createElement('p'); hint.className = 'soon'; hint.textContent = 'Пока заметок нет';
    box.append(hint);
  } else list.forEach(note => box.append(pjNoteCard(note, p)));
  return box;
}

/* ===== Шторка заметки ===== */
function openProjectNote(id, projectId){
  const note = id ? data.projectNotes.get(id) : null;
  if(id && (!note || note.deletedAt)) return;
  const ph = note && photoOf(note.photoId);
  pn = {
    id: id || null, projectId: projectId || (note && note.projectId),
    date: note ? note.date || todayKey() : todayKey(), text: note ? note.text || '' : '',
    photoId: ph ? note.photoId : null, oldPhotoId: ph ? note.photoId : null, photoData: ph ? ph.data : '', photoNew: false
  };
  if(!pn.projectId) return;
  $('#pnTitle').textContent = note ? 'Заметка' : 'Новая заметка';
  $('#pnDate').value = pn.date;
  $('#pnText').value = pn.text;
  paintPnPhoto(); paintPnLinks();
  closeSheets(); openSheet('projNoteEd');
  if(!note) setTimeout(() => $('#pnText').focus(), 350);
}
function paintPnPhoto(){
  if(!pn) return;
  const box = $('#pnPhoto'), has = !!pn.photoData;
  box.style.backgroundImage = has ? 'url("' + pn.photoData + '")' : '';
  box.classList.toggle('has', has);
  $('#pnPhotoDel').hidden = !has;
}
function paintPnLinks(){
  const box = $('#pnLinks'); if(!box) return;
  const links = linksInText($('#pnText').value);
  box.textContent = '';
  links.forEach(url => {
    const a = document.createElement('a'); a.className = 'chip'; a.href = url.href; a.textContent = linkAutoTitle(url); a.title = url.href;
    if(url.protocol === 'obsidian:') a.rel = 'noopener';
    else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    box.append(a);
  });
  box.hidden = !links.length;
}
async function dropPhoto(id){
  const ph = id && data.photos.get(id);
  if(ph) await put('photos', Object.assign({}, ph, {deletedAt:new Date().toISOString()}));
}
async function deleteProjectNote(note){
  if(!note) return;
  if(!await askConfirm('Удалить заметку?', 'Заметка уйдёт из ленты проекта. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
  if(await put('projectNotes', Object.assign({}, note, {deletedAt:new Date().toISOString()}))){
    await dropPhoto(note.photoId);
    renderProject(); toast('Заметка удалена');
  }
}

$('#pnText').addEventListener('input', paintPnLinks);
$('#pnPhotoDel').addEventListener('click', () => { if(pn){ pn.photoData = ''; pn.photoNew = false; paintPnPhoto(); } });
$('#pnFile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if(!f || !pn) return;
  try { pn.photoData = await shrink(f); pn.photoNew = true; paintPnPhoto(); }
  catch(err){ console.error(err); toast('Не получилось прочитать картинку'); }
});
$('#pnSave').addEventListener('click', async () => {
  if(!pn || !canWrite()) return;
  const text = $('#pnText').value.trim();
  if(!text){ toast('Напиши заметку'); $('#pnText').focus(); return; }
  const date = $('#pnDate').value || todayKey();
  let photoId = pn.oldPhotoId;
  if(pn.photoNew){
    const ph = {id:newId(), data:pn.photoData};
    if(!await put('photos', ph)) return;
    photoId = ph.id;
  } else if(!pn.photoData) photoId = null;
  const cur = pn.id ? data.projectNotes.get(pn.id) : null;
  const rec = Object.assign({}, cur || {}, {projectId:pn.projectId, date, text, photoId});
  if(await put('projectNotes', rec)){
    if(pn.oldPhotoId && pn.oldPhotoId !== photoId) await dropPhoto(pn.oldPhotoId);
    closeSheets(); pn = null; renderProject(); toast(cur ? 'Сохранено' : 'Заметка добавлена');
  }
});

/* ===== Фото крупно ===== */
function openPhotoView(src){ $('#photoViewImg').src = src; $('#photoView').hidden = false; }
function closePhotoView(){ $('#photoView').hidden = true; $('#photoViewImg').removeAttribute('src'); }
$('#photoView').addEventListener('click', closePhotoView);
document.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('#photoView').hidden) closePhotoView(); });

/* ===== Короткая ссылка Obsidian в настройках проекта ===== */
function paintPeNote(){
  const box = $('#peNoteLinks'); if(!box) return;
  const links = linksInText($('#peNote').value);
  box.textContent = '';
  links.forEach(url => {
    const a = document.createElement('a'); a.className = 'chip'; a.href = url.href; a.textContent = linkAutoTitle(url); a.title = url.href;
    if(url.protocol === 'obsidian:') a.rel = 'noopener';
    else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    box.append(a);
  });
  box.hidden = !links.length;
}
$('#peNote').addEventListener('input', paintPeNote);
