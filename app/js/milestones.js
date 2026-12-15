/* Вехи проекта (9.3) */
/* ===== Вехи проекта (задача 9.3): название · порядок · «достигнута» с датой, к делам не привязаны ===== */
const liveMs = pid => [...data.milestones.values()].filter(m => !m.deletedAt && m.projectId === pid)
  .sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.createdAt).localeCompare(String(b.createdAt)));
let msFill = 'a'; // вариант показа полосы вех: а — по делениям, б — заливка слева направо
const msFillMode = () => msFill;
/* Полоса-прогресс из делений на экране проекта (owner decision of 2026-11-30):
   вариант а — закрашены сами достигнутые деления, вариант б — заливка слева направо по количеству */
function msBar(p){
  const list = liveMs(p.id), achieved = list.filter(m => m.achieved).length;
  const sec = document.createElement('div'); sec.className = 'pjsec';
  sec.append(pjHead('Вехи', list.length ? achieved + ' из ' + list.length : ''));
  if(!list.length){
    const add = document.createElement('button'); add.className = 'pjaddv'; add.innerHTML = svgOf(GIC.plus, 18, 2) + 'Добавить вехи';
    add.addEventListener('click', () => { openProjEd(p.id); setTimeout(() => { const s = $('#peMsSec'); if(s && !s.hidden) s.scrollIntoView({block:'center'}); }, 380); });
    sec.append(add);
    return sec;
  }
  const sp = (p.sphereIds || []).map(sphereOf).filter(Boolean)[0], color = (sp && sp.color) || '#8B6CF0';
  const fillB = msFillMode() === 'b';
  const wrap = document.createElement('div'); wrap.className = 'msbar-wrap';
  const bar = document.createElement('div'); bar.className = 'msbar';
  list.forEach((m, i) => {
    const on = fillB ? i < achieved : !!m.achieved;
    const t = document.createElement('button'); t.className = 'mstick' + (on ? ' on' : '');
    if(on) t.style.background = color;
    t.setAttribute('aria-label', m.title + (m.achieved ? ' — достигнута' : ''));
    t.addEventListener('click', () => msCard(m, wrap, t));
    bar.append(t);
  });
  wrap.append(bar); sec.append(wrap);
  return sec;
}
/* Тап по делению → маленькая карточка над полосой: название, дата, кнопка отметки. Больше ничего */
let msCardEl = null, msCardTick = null;
function closeMsCard(){ if(msCardEl){ msCardEl.remove(); msCardEl = null; } msCardTick = null; }
document.addEventListener('pointerdown', e => { if(msCardEl && !e.target.closest('.mscard,.mstick')) closeMsCard(); });
function msCard(m, wrap, tick){
  /* повторный тап по тому же делению — карточка закрывается (01.12) */
  if(msCardEl && msCardTick === tick){ closeMsCard(); return; }
  closeMsCard();
  const card = document.createElement('div'); card.className = 'mscard';
  const tt = document.createElement('b'); tt.textContent = m.title || 'Без названия'; card.append(tt);
  if(m.achieved){
    const d = document.createElement('small'); d.textContent = new Date(m.achieved + 'T12:00').toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'});
    card.append(d);
  }
  const btn = document.createElement('button'); btn.className = 'btn ghost';
  btn.textContent = m.achieved ? 'Снять отметку' : '✓ Достигнута';
  btn.addEventListener('click', async () => { if(canWrite()){ closeMsCard(); await put('milestones', Object.assign({}, m, {achieved:m.achieved ? null : todayKey()})); } });
  card.append(btn);
  wrap.append(card); msCardEl = card; msCardTick = tick;
  /* карточка — ровно над выбранным делением, с ограничением по краям полосы */
  const cw = card.offsetWidth, ww = wrap.clientWidth, center = tick.offsetLeft + tick.offsetWidth / 2;
  card.style.left = Math.max(0, Math.min(center - cw / 2, ww - cw)) + 'px';
}
function msRow(m){
  const row = document.createElement('div'); row.className = 'msrow' + (m.achieved ? ' done' : ''); row.dataset.id = m.id;
  const chk = document.createElement('button'); chk.className = 'mscheck'; chk.setAttribute('role', 'checkbox');
  chk.setAttribute('aria-checked', String(!!m.achieved));
  chk.setAttribute('aria-label', m.achieved ? 'Снять отметку «достигнута»' : 'Отметить веху достигнутой');
  if(m.achieved) chk.innerHTML = svgOf(GIC.check, 13, 3);
  chk.addEventListener('click', async () => { if(canWrite()){ await put('milestones', Object.assign({}, m, {achieved:m.achieved ? null : todayKey()})); if(pe) paintPe(); } });
  const tt = document.createElement('span'); tt.className = 'mstitle'; tt.textContent = m.title || 'Без названия';
  row.append(chk, tt);
  if(m.achieved){
    const d = document.createElement('small'); d.className = 'msdate';
    d.textContent = new Date(m.achieved + 'T12:00').toLocaleDateString('ru-RU', {day:'numeric', month:'short', year:'numeric'});
    row.append(d);
  }
  const more = document.createElement('button'); more.className = 'msmore'; more.setAttribute('aria-label', 'Действия с вехой');
  more.innerHTML = svgOf('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', 20, 2);
  more.addEventListener('click', () => msMenu(m, row));
  row.append(more);
  bindLongPress(row, {start:y => startMsDrag(y, row), move:moveMsDrag, end:endMsDrag});
  return row;
}
/* «…» — переименовать и удалить */
let msMenuEl = null;
function closeMsMenu(){ if(msMenuEl){ msMenuEl.remove(); msMenuEl = null; } }
document.addEventListener('pointerdown', e => { if(msMenuEl && !e.target.closest('.mspop,.msmore')) closeMsMenu(); });
function msMenu(m, row){
  closeMsMenu();
  const pop = document.createElement('div'); pop.className = 'mspop';
  const rn = document.createElement('button'); rn.className = 'mrow'; rn.textContent = 'Переименовать';
  rn.addEventListener('click', () => { closeMsMenu(); msEditor(m, m.projectId, row.parentElement, row); });
  const del = document.createElement('button'); del.className = 'mrow red'; del.textContent = 'Удалить';
  del.addEventListener('click', async () => {
    closeMsMenu();
    if(!await askConfirm('Удалить веху «' + (m.title || '') + '»?', 'Веха уйдёт из списка. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
    if(canWrite()){ await put('milestones', Object.assign({}, m, {deletedAt:new Date().toISOString()})); if(pe) paintPe(); }
  });
  pop.append(rn, del); row.append(pop); msMenuEl = pop;
}
/* Название — инлайн-поле: Enter или потеря фокуса сохраняет, Escape отменяет */
function msEditor(m, pid, container, replaceRow){
  const row = document.createElement('div'); row.className = 'msrow';
  const inp = document.createElement('input'); inp.className = 'msinput'; inp.value = m ? m.title || '' : '';
  inp.placeholder = 'Название вехи'; inp.setAttribute('aria-label', 'Название вехи'); inp.maxLength = 200;
  row.append(inp);
  if(replaceRow) container.replaceChild(row, replaceRow); else container.append(row);
  inp.focus();
  let done = false;
  const save = async () => {
    if(done) return; done = true;
    const title = inp.value.trim();
    if(m && title && title !== m.title) await put('milestones', Object.assign({}, m, {title}));
    else if(!m && title){
      const order = 1 + Math.max(0, ...liveMs(pid).map(x => x.order || 0));
      await put('milestones', {id:newId(), projectId:pid, title, order, achieved:null});
    }
    if(pe) paintPe(); else renderProject();
  };
  inp.addEventListener('keydown', e => {
    if(e.key === 'Enter'){ e.preventDefault(); inp.blur(); }
    if(e.key === 'Escape'){ done = true; if(pe) paintPe(); else renderProject(); }
  });
  inp.addEventListener('blur', save);
}
/* Порядок — долгий тап и перетаскивание, как у дел */
function startMsDrag(y, row){
  if(!booted || !cloudOk){ canWrite(); return false; }
  const rows = [...row.parentElement.querySelectorAll('.msrow[data-id]')], idx = rows.indexOf(row), step = row.offsetHeight + 6;
  msd = {row, rows, idx, to:idx, step, y0:y, dy:0, raf:0};
  row.classList.add('drag'); rows.forEach(r => { if(r !== row) r.classList.add('shifting'); });
  return true;
}
function moveMsDrag(y){
  if(!msd) return; msd.dy = y - msd.y0;
  if(!msd.raf) msd.raf = requestAnimationFrame(() => {
    if(!msd) return; msd.raf = 0;
    const {dy, idx, step, rows, row} = msd;
    row.style.transform = 'translate3d(0,' + dy + 'px,0)';
    const to = Math.max(0, Math.min(rows.length - 1, idx + Math.round(dy / step))); msd.to = to;
    rows.forEach((r, i) => { if(r === row) return; let s = 0; if(to > idx && i > idx && i <= to) s = -step; if(to < idx && i < idx && i >= to) s = step; r.style.transform = s ? 'translate3d(0,' + s + 'px,0)' : ''; });
  });
}
async function endMsDrag(){
  if(!msd) return; const {idx, to, rows, raf} = msd; msd = null; if(raf) cancelAnimationFrame(raf);
  rows.forEach(r => { r.classList.remove('drag', 'shifting'); r.style.transform = ''; });
  if(idx === to){ if(pe) paintPe(); else renderProject(); return; }
  const ids = rows.map(r => r.dataset.id), [moved] = ids.splice(idx, 1); ids.splice(to, 0, moved);
  for(let i = 0; i < ids.length; i++){
    const m = data.milestones.get(ids[i]);
    if(m) data.milestones.set(ids[i], Object.assign({}, m, {order:i + 1}));
  }
  if(pe) paintPe(); else renderProject();
  for(const id of ids){ const m = data.milestones.get(id); if(m) await put('milestones', m); }
}
async function setNextStep(tid){
  const t = data.tasks.get(tid), p = t && t.projectId && data.projects.get(t.projectId);
  if(!p){ toast('Это дело не в проекте'); return; }
  if(await put('projects', Object.assign({}, p, {nextTaskId:tid}))) toast('Следующий шаг: ' + (t.title || ''));
}
/* Смена статуса — тапом, без окон и подтверждений (29.11). Повторный тап по активной кнопке возвращает «в процессе».
   Открытые дела остаются в проекте и уходят из «Сегодня» вместе с ним; вернула проект в работу — дела вернулись */
async function setProjStatus(id, status){
  const p = data.projects.get(id); if(!p || !canWrite()) return;
  const rec = Object.assign({}, p, {status, closedAt:status === 'done' || status === 'cancelled' ? new Date().toISOString() : null});
  if(!await put('projects', rec)) return;
  if(status === 'active'){ carriedFor = null; await autoCarry(); }
  renderData();
}
/* Перетащить дело в слот «Следующий шаг» долгим тапом — или вытащить из слота обратно в «С датой» / «Когда-нибудь» */
async function clearNextStep(pid){ const p = data.projects.get(pid); if(p && p.nextTaskId) await put('projects', Object.assign({}, p, {nextTaskId:null})); }
function startPjDrag(y, wrap){
  if(!booted || !cloudOk){ canWrite(); return false; }
  pjd = {wrap, y0:y, dy:0, raf:0, fromSlot:!!wrap.closest('#pjSlot'), zone:null};
  if(pjd.fromSlot){
    const t = data.tasks.get(wrap.dataset.id), key = t && t.date ? 'dated' : 'some';
    let zone = document.querySelector('#pjBody [data-sec="' + key + '"]');
    if(!zone){ /* раздела ещё нет — появляется прямо во время перетаскивания */
      zone = document.createElement('div'); zone.className = 'pjsec tmpzone'; zone.dataset.sec = key;
      zone.append(pjHead(key === 'dated' ? 'С датой' : 'Когда-нибудь'));
      
      document.querySelector('#pjBody [data-sec="next"]').after(zone);
    }
    zone.classList.add('target'); pjd.zone = zone;
  }
  wrap.classList.add('drag'); return true;
}
function movePjDrag(y){
  if(!pjd) return; pjd.dy = y - pjd.y0;
  if(!pjd.raf) pjd.raf = requestAnimationFrame(() => {
    if(!pjd) return; pjd.raf = 0;
    pjd.wrap.style.transform = 'translate3d(0,' + pjd.dy + 'px,0) scale(1.02)';
    const r = pjd.wrap.getBoundingClientRect(), cy = r.top + r.height / 2;
    if(pjd.fromSlot){ const b = pjd.zone.getBoundingClientRect(); pjd.zone.classList.toggle('over', cy > b.top - 24 && cy < b.bottom + 24); return; }
    const slot = $('#pjSlot'); if(!slot) return;
    const b = slot.getBoundingClientRect();
    slot.classList.toggle('over', cy > b.top - 24 && cy < b.bottom + 24);
  });
}
/* Приземление без прыжков: сразу рисуем новое место и плавно довозим карточку туда, где её отпустили (FLIP) */
function flipIn(id, from){
  const el = document.querySelector('#pjBody .twrap[data-id="' + id + '"]'); if(!el) return;
  const to = el.getBoundingClientRect(), dy = from.top - to.top;
  el.style.transition = 'none'; el.style.zIndex = 3; el.style.transform = 'translate3d(0,' + dy + 'px,0) scale(1.02)'; el.classList.add('landing');
  el.offsetWidth;
  el.style.transition = 'transform .32s cubic-bezier(.3,.7,.2,1)'; el.style.transform = ''; el.classList.remove('landing');
  setTimeout(() => { el.style.transition = ''; el.style.zIndex = ''; }, 340);
}
async function endPjDrag(){
  if(!pjd) return; const {wrap, raf, fromSlot, dy} = pjd; pjd = null; if(raf) cancelAnimationFrame(raf);
  const slot = $('#pjSlot'), over = slot && slot.classList.contains('over'); if(slot) slot.classList.remove('over');
  const id = wrap.dataset.id, t = data.tasks.get(id), p = t && projectOf(t.projectId);
  const next = fromSlot && Math.abs(dy) > 40 ? null : !fromSlot && over ? id : undefined;
  if(next === undefined || !p){ /* никуда не попала — плавно вернулась на место */
    wrap.classList.remove('drag'); wrap.classList.add('settle'); wrap.style.transform = '';
    setTimeout(() => { wrap.classList.remove('settle'); renderProject(); }, 270); return;
  }
  const from = wrap.getBoundingClientRect(), rec = Object.assign({}, p, {nextTaskId:next});
  data.projects.set(p.id, rec); renderProject(); flipIn(id, from);
  setTimeout(async () => { if(!await put('projects', rec)){ data.projects.set(p.id, p); renderProject(); } }, 360);
}
$('#pjBack').addEventListener('click', () => show('projects'));
$('#pjEdit').addEventListener('click', () => { if(curProj) openProjEd(curProj); });
$('#tNext').addEventListener('click', async () => { const t = ed && ed.id && data.tasks.get(ed.id); if(!t) return; closeSheets(); ed = null; const p = projectOf(t.projectId); if(p && p.nextTaskId === t.id) await clearNextStep(p.id); else await setNextStep(t.id); });

