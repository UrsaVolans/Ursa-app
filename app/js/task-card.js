/* Карточка дела: создание и правка */
/* ===== Карточка дела: создание и правка ===== */
const PART_NAMES = {morning:'Утро', day:'День', evening:'Вечер', any:'Любое время'};
let ed = null;
/* «Когда» значками (#90): у выбранного рядом название */
const WHEN_IC = {
  today:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.6"/>',
  tomorrow:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M9 15h6m-2-2 2 2-2 2"/>',
  none:'<rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke-dasharray="3 2.6"/>',
  custom:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M12 12.5v5M9.5 15h5"/>',
  morning:'<path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 3v5m-2.5-2.5L12 3l2.5 2.5"/>',
  day:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  evening:'<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  any:'<circle cx="12" cy="12" r="8" stroke-dasharray="3 3.2"/>'
};
function iconChip(el, key, label, pressed){
  el.className = 'chip icchip' + (ed.grow === key ? ' grow' : '');
  el.setAttribute('aria-pressed', String(pressed)); el.setAttribute('aria-label', label); el.dataset.k = key;
  el.innerHTML = svgOf(WHEN_IC[key], 20, 1.8) + '<span></span>';
  el.querySelector('span').textContent = label;
}
/* 3 последние использованные сферы (кроме уже выбранных); если дел мало — добираем по порядку */
function recentSpheres(skip){
  const out = new Set(), add = id => { if(out.size < 3 && sphereOf(id) && !skip.has(id)) out.add(id); };
  [...data.tasks.values()].filter(t => !t.deletedAt).sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    .forEach(t => (t.sphereIds || []).forEach(add));
  liveSpheres().forEach(sp => add(sp.id));
  return out;
}
/* Порядок сфер в шторке: выбранные, потом последние, потом остальные. Пересчитывается при открытии
   и сворачивании, а пока выбираешь — стоит на месте, чтобы чипы не прыгали из-под пальца */
function orderSpheres(){
  const live = liveSpheres().map(sp => sp.id), picked = live.filter(id => ed.spheres.has(id)), recent = [...recentSpheres(ed.spheres)];
  ed.shown = new Set([...picked, ...recent]);
  ed.order = [...ed.shown, ...live.filter(id => !ed.shown.has(id))];
}
function plusDays(day, n){ const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); }
function openTaskEd(id, part, from, preset){
  const t = id ? data.tasks.get(id) : null;
  const day = ymd(selDay || nowDay());
  ed = {id:id || null, part:t ? (t.dayPart || 'any') : (part || 'any'), date:t ? (t.date || null) : day,
        spheres:new Set(t ? (t.sphereIds || []).filter(x => sphereOf(x)) : []), projectId:t ? t.projectId || null : null,
        delta:0, spentDay:t && t.date ? t.date : day, from:from || null};
  if(!t && preset && 'date' in preset) ed.date = preset.date;
  if(!t && preset){ (preset.sphereIds || []).filter(x => sphereOf(x)).forEach(x => ed.spheres.add(x)); ed.projectId = preset.projectId || null; ed.now = !!preset.now; ed.softSphere = [...ed.spheres][0] || null; }
  orderSpheres(); ed.allSpheres = false;
  $('#tTime').hidden = true; $('#tSpent').setAttribute('aria-expanded', 'false');
  ed.baseSpent = id ? spentOn(id, ed.spentDay) : 0;
  $('#tTitle').value = t ? t.title || '' : ''; $('#tNote').value = t ? t.note || '' : ''; paintNoteLinks();
  closePop();
  $('#tMore').hidden = !t;
  $('#tKind').hidden = !!t || from === 'inbox' || !$('#v-today').classList.contains('on');   // «Дело / Привычка» — только в «+» на «Сегодня» (#80)
  $('#tNext').hidden = !(t && t.status === 'open' && projectOf(t.projectId));
  $('#tNext span').textContent = t && projectOf(t.projectId) && projectOf(t.projectId).nextTaskId === t.id ? 'Убрать из следующего шага' : 'Сделать следующим шагом';
  paintEd(); closeSheets(); openSheet('taskEd');
  if(!t) setTimeout(() => $('#tTitle').focus(), 320);
}
function paintEd(){
  const spent = ed.baseSpent + ed.delta;
  $('#tSpent').textContent = fmtMin(spent); $('#tSpent').setAttribute('aria-label', 'Затрачено ' + fmtMin(spent) + ', ввести вручную');
  if(![document.activeElement].some(x => x && (x.id === 'tH' || x.id === 'tM'))){ $('#tH').value = Math.floor(spent / 60) || ''; $('#tM').value = spent % 60 || ''; }
  $('#tInbox').setAttribute('aria-pressed', String(!ed.spheres.size && !ed.projectId));
  const today = todayKey(), tom = plusDays(today, 1);
  const box = $('#tWhen'); box.textContent = '';
  [['today', 'Сегодня', today], ['tomorrow', 'Завтра', tom], ['none', 'Без даты', null]].forEach(([k, label, v]) => {
    const b = document.createElement('button'); iconChip(b, k, label, ed.date === v);
    b.addEventListener('click', () => { ed.date = v; ed.grow = k; paintEd(); }); box.append(b); });
  const custom = ed.date && ed.date !== today && ed.date !== tom;
  const dc = document.createElement('label'); iconChip(dc, 'custom', 'С датой', !!custom); dc.classList.add('datechip');
  const di = document.createElement('input'); di.type = 'date'; di.value = ed.date || ''; di.setAttribute('aria-label', 'Выбрать дату');
  di.addEventListener('change', () => { ed.date = di.value || null; ed.grow = 'custom'; paintEd(); });
  dc.append(di); box.append(dc);
  if(custom){ const l = document.createElement('p'); l.className = 'whenline'; l.textContent = new Date(ed.date + 'T12:00').toLocaleDateString('ru-RU', {weekday:'long', day:'numeric', month:'long'}); box.append(l); }
  const pb = $('#tPart'); pb.textContent = '';
  PART_KEYS.forEach(k => { const b = document.createElement('button'); iconChip(b, k, PART_NAMES[k], ed.part === k); b.addEventListener('click', () => { ed.part = k; ed.grow = k; paintEd(); }); pb.append(b); });
  const sb = $('#tSpheres'); sb.textContent = '';
  const place = sp => { const i = ed.order.indexOf(sp.id); return i < 0 ? ed.order.length : i; };
  const all = liveSpheres().sort((a, b) => place(a) - place(b)), list = ed.allSpheres ? all : all.filter(sp => ed.shown.has(sp.id) || ed.spheres.has(sp.id));
  list.forEach(sp => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(ed.spheres.has(sp.id))); b.dataset.id = sp.id;
    const name = document.createElement('span'); name.textContent = sp.title;
    const dot = document.createElement('i'); dot.style.background = sp.color; b.append(dot);
    b.append(name);
    b.addEventListener('click', () => {
      /* сфера группы, из которой нажали «+», — только подсказка: первый выбор другой сферы её заменяет (29.11) */
      if(ed.softSphere && sp.id !== ed.softSphere && ed.spheres.size === 1 && ed.spheres.has(ed.softSphere)) ed.spheres.clear();
      ed.softSphere = null;
      ed.spheres.has(sp.id) ? ed.spheres.delete(sp.id) : ed.spheres.add(sp.id); paintEd(); }); sb.append(b); });
  if(list.length < all.length){ const m = document.createElement('button'); m.className = 'chip sphmore'; m.textContent = 'ещё…'; m.addEventListener('click', revealSpheres); sb.append(m); }
  else if(ed.allSpheres && all.some(sp => !ed.shown.has(sp.id))){ const m = document.createElement('button'); m.className = 'chip sphmore'; m.textContent = 'свернуть'; m.addEventListener('click', collapseSpheres); sb.append(m); }
  if(!liveSpheres().length){ const p = document.createElement('p'); p.className = 'datainfo'; p.textContent = 'Сфер пока нет — дело попадёт во входящие'; sb.append(p); }
  const project = projectOf(ed.projectId);
  $('#tProjectName').textContent = project ? project.title || 'Без названия' : 'Без проекта';
  $('#tProject').setAttribute('aria-pressed', String(!!project));
}
/* «ещё…»: список раскрывается мягко — блок плавно растёт, новые сферы проявляются по очереди */
function revealSpheres(){
  const sb = $('#tSpheres'), from = sb.offsetHeight, had = new Set([...sb.querySelectorAll('.chip:not(.sphmore) span')].map(x => x.textContent));
  ed.allSpheres = true; paintEd();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || !sb.animate) return;
  sb.animate([{height:from + 'px', overflow:'hidden'}, {height:sb.offsetHeight + 'px', overflow:'hidden'}], {duration:320, easing:'cubic-bezier(.2,.8,.2,1)'});
  [...sb.children].filter(c => !had.has(c.textContent)).forEach((c, i) => c.animate(
    [{opacity:0, transform:'translateY(-6px) scale(.94)'}, {opacity:1, transform:'none'}],
    {duration:280, delay:60 + i * 40, easing:'ease-out', fill:'backwards'}));
}
/* «свернуть»: лишние гаснут, выбранные плавно переезжают в начало, блок сжимается */
async function collapseSpheres(){
  const sb = $('#tSpheres'), mine = ed;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !sb.animate;
  if(mine.closing) return;
  mine.closing = true;
  if(!calm){
    const keep = new Set([...mine.spheres, ...recentSpheres(mine.spheres)]);
    await Promise.all([...sb.querySelectorAll('.chip[data-id]')].filter(c => !keep.has(c.dataset.id))
      .map(c => c.animate([{opacity:1}, {opacity:0, transform:'scale(.94)'}], {duration:160, easing:'ease-in', fill:'forwards'}).finished.catch(() => {})));
  }
  mine.closing = false;
  if(ed !== mine) return;
  const from = sb.offsetHeight, was = new Map([...sb.querySelectorAll('.chip[data-id]')].map(c => [c.dataset.id, c.getBoundingClientRect()]));
  ed.allSpheres = false; orderSpheres(); paintEd();
  if(calm) return;
  sb.animate([{height:from + 'px'}, {height:sb.offsetHeight + 'px'}], {duration:320, easing:'cubic-bezier(.2,.8,.2,1)'});
  [...sb.children].forEach(c => {
    const old = was.get(c.dataset.id), now = c.getBoundingClientRect();
    c.animate(old ? [{transform:'translate(' + (old.left - now.left) + 'px,' + (old.top - now.top) + 'px)'}, {transform:'none'}] : [{opacity:0}, {opacity:1}],
      {duration:320, easing:'cubic-bezier(.2,.8,.2,1)'});
  });
}
function taskProjectChoices(){
  const year = curYear(), selected = projectOf(ed.projectId);
  const projects = liveProjects().filter(p => (!p.status || p.status === 'active') && (+p.year || year) === year)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  /* Уже связанный проект не теряется, даже если он неактивен или относится к другому году. */
  if(selected && !projects.some(p => p.id === selected.id)) projects.push(selected);
  return projects;
}
function openTaskProjects(){
  const box = $('#tProjectPop'); box.textContent = '';
  const appendChoice = p => {
    const selected = p ? ed.projectId === p.id : !ed.projectId;
    const b = document.createElement('button'); b.className = 'mrow project-choice'; b.dataset.project = p ? p.id : '';
    b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(selected));
    if(p){
      const sp = (p.sphereIds || []).map(sphereOf).filter(Boolean);
      if(sp.length){ const dot = document.createElement('i'); dot.className = 'project-dot'; dot.style.background = sp[0].color; b.append(dot); }
      const text = document.createElement('span'); text.className = 'project-text';
      const title = document.createElement('span'); title.textContent = p.title || 'Без названия'; text.append(title);
      if(sp.length){ const small = document.createElement('small'); small.textContent = sp.map(x => x.title).join(' · '); text.append(small); }
      b.append(text);
    } else {
      const text = document.createElement('span'); text.className = 'project-text'; text.textContent = 'Без проекта'; b.append(text);
    }
    if(selected){ const check = document.createElement('b'); check.className = 'project-check'; check.textContent = '✓'; check.setAttribute('aria-hidden', 'true'); b.append(check); }
    b.addEventListener('click', () => {
      ed.projectId = p ? p.id : null;
      if(p){ (p.sphereIds || []).filter(x => sphereOf(x)).forEach(x => ed.spheres.add(x)); ed.softSphere = null; }
      closePop(); paintEd();
    });
    box.append(b);
  };
  appendChoice(null); taskProjectChoices().forEach(appendChoice);
  box.hidden = false; $('#tProject').setAttribute('aria-expanded', 'true');
}
$('#tSpent').addEventListener('click', () => {
  const box = $('#tTime'); box.hidden = !box.hidden; $('#tSpent').setAttribute('aria-expanded', String(!box.hidden));
  if(!box.hidden) $('#tH').focus();
});
$('#tMinus').addEventListener('click', () => { if(!ed) return; ed.delta = Math.max(-ed.baseSpent, ed.delta - 15); paintEd(); });
$('#tPlus').addEventListener('click', () => { if(!ed) return; ed.delta += 15; paintEd(); });
function closePop(){
  $('#tMoreBox').hidden = true; $('#tMore').setAttribute('aria-expanded', 'false');
  $('#tProjectPop').hidden = true; $('#tProject').setAttribute('aria-expanded', 'false');
}
function readHM(){ if(!ed) return; const v = Math.max(0, (parseInt($('#tH').value, 10) || 0) * 60 + (parseInt($('#tM').value, 10) || 0)); ed.delta = v - ed.baseSpent; $('#tSpent').textContent = fmtMin(v); }
['#tH','#tM'].forEach(id => { $(id).addEventListener('input', readHM); $(id).addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); e.target.blur(); } }); });
document.addEventListener('pointerdown', e => {
  if(!$('#tMoreBox').hidden && !e.target.closest('#tMoreBox,#tMore')) closePop();
  if(!$('#tProjectPop').hidden && !e.target.closest('#tProjectPop,#tProject')) closePop();
});
$('#tInbox').addEventListener('click', () => { if(!ed) return; ed.spheres.clear(); ed.projectId = null; closePop(); paintEd(); });
$('#tProject').addEventListener('click', () => { if(!ed) return; if($('#tProjectPop').hidden) openTaskProjects(); else closePop(); });
$('#tMore').addEventListener('click', () => { if($('#tMoreBox').hidden){ $('#tMoreBox').hidden = false; $('#tMore').setAttribute('aria-expanded', 'true'); } else closePop(); });
$('#tTitle').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); saveTask(); } });
$('#tDone').addEventListener('click', () => saveTask());
async function saveTask(){
  if(!ed) return;
  const title = $('#tTitle').value.trim(), cur = ed.id ? data.tasks.get(ed.id) : null;
  if(!title && !cur){ closeSheets(); ed = null; return; }
  if(!canWrite()) return;
  const rec = Object.assign({}, cur || {status:'open', projectId:null, rating:null, carriedCount:0}, {
    title: title || cur.title, note: $('#tNote').value.trim(), sphereIds: [...ed.spheres], projectId:ed.projectId || null, dayPart: ed.part, date: ed.date
  });
  if(!cur || cur.date !== ed.date){ rec.firstPlannedDate = ed.date; rec.carriedCount = 0; }
  if(!cur || cur.dayPart !== ed.part || cur.date !== ed.date){
    rec.order = 1 + Math.max(0, ...[...data.tasks.values()].filter(t => !t.deletedAt && t.date === ed.date && (t.dayPart || 'any') === ed.part && t.id !== rec.id).map(t => t.order || 0));
  }
  if(!rec.id) rec.id = newId();
  if(!cur){ if(ed.now && rec.date) rec.nowDay = rec.date; }
  const e2 = ed; closeSheets(); ed = null;
  if(await put('tasks', rec)){
    if(e2.delta) await setSpent(rec.id, e2.spentDay, e2.baseSpent + e2.delta);
    fillTasks(); fillInbox();
    if(e2.from === 'inbox'){
      openSheet('inbox');
      if(!inInbox(rec)) toast('Разложено — ушло из входящих');
    } else if(!cur) toast(rec.date ? 'Добавлено' : 'Добавлено в «когда-нибудь»');
  }
}
$('#tTomorrow').addEventListener('click', async () => {
  const t = ed && ed.id && data.tasks.get(ed.id); if(!t) return;
  const tom = plusDays(todayKey(), 1); closeSheets(); ed = null;
  if(await put('tasks', Object.assign({}, t, {date:tom, firstPlannedDate:tom, carriedCount:0}))){ fillTasks(); toast('Перенесено на завтра'); }
});
$('#tDel').addEventListener('click', async () => {
  const t = ed && ed.id && data.tasks.get(ed.id); if(!t) return;
  if(!await askConfirm('Удалить «' + (t.title || '') + '»?', 'Дело уйдёт из всех списков. Вернуть можно из бэкапа или файла.', 'Удалить', true)) return;
  ed = null;
  if(await put('tasks', Object.assign({}, t, {deletedAt:new Date().toISOString()}))){ fillTasks(); toast('Удалено'); }
});

/* Короткие кликабельные ссылки в шторке дела (#82). В поле заметки остаётся полный адрес. */
function paintNoteLinks(){
  const box = $('#tNoteLinks'); if(!box) return;
  const links = linksInText($('#tNote').value);
  box.textContent = '';
  links.forEach(url => {
    const a = document.createElement('a');
    a.className = 'chip';
    a.href = url.href;
    a.textContent = linkAutoTitle(url);
    a.title = url.href;
    if(url.protocol === 'obsidian:') a.rel = 'noopener';
    else { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    box.append(a);
  });
  box.hidden = !links.length;
}
$('#tNote').addEventListener('input', paintNoteLinks);

