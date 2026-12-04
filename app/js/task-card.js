/* Карточка дела: создание и правка */
/* ===== Карточка дела: создание и правка ===== */
const PART_NAMES = {morning:'Утро', day:'День', evening:'Вечер', any:'Любое время'};
let ed = null;
function plusDays(day, n){ const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); }
function openTaskEd(id, part, from, preset){
  const t = id ? data.tasks.get(id) : null;
  const day = ymd(selDay || nowDay());
  ed = {id:id || null, part:t ? (t.dayPart || 'any') : (part || 'any'), date:t ? (t.date || null) : day,
        spheres:new Set(t ? (t.sphereIds || []).filter(x => sphereOf(x)) : []), projectId:t ? t.projectId || null : null,
        delta:0, spentDay:t && t.date ? t.date : day, from:from || null};
  if(!t && preset && 'date' in preset) ed.date = preset.date;
  if(!t && preset){ (preset.sphereIds || []).filter(x => sphereOf(x)).forEach(x => ed.spheres.add(x)); ed.projectId = preset.projectId || null; ed.now = !!preset.now; ed.softSphere = [...ed.spheres][0] || null; }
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
  if(![document.activeElement].some(x => x && (x.id === 'tH' || x.id === 'tM'))){ $('#tH').value = Math.floor(spent / 60) || ''; $('#tM').value = spent % 60 || ''; }
  $('#tInbox').setAttribute('aria-pressed', String(!ed.spheres.size && !ed.projectId));
  const today = todayKey(), tom = plusDays(today, 1);
  const when = [['Сегодня', today], ['Завтра', tom], ['Без даты', null]];
  const box = $('#tWhen'); box.textContent = '';
  when.forEach(([label, v]) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = label; b.setAttribute('aria-pressed', String(ed.date === v)); b.addEventListener('click', () => { ed.date = v; paintEd(); }); box.append(b); });
  const custom = ed.date && ed.date !== today && ed.date !== tom;
  const dc = document.createElement('label'); dc.className = 'chip datechip'; dc.setAttribute('aria-pressed', String(!!custom)); dc.textContent = 'С датой';
  const di = document.createElement('input'); di.type = 'date'; di.value = ed.date || ''; di.setAttribute('aria-label', 'Выбрать дату');
  di.addEventListener('change', () => { ed.date = di.value || null; paintEd(); });
  dc.append(di); box.append(dc);
  if(custom){ const l = document.createElement('p'); l.className = 'whenline'; l.textContent = new Date(ed.date + 'T12:00').toLocaleDateString('ru-RU', {weekday:'long', day:'numeric', month:'long'}); box.append(l); }
  const pb = $('#tPart'); pb.textContent = '';
  PART_KEYS.forEach(k => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = PART_NAMES[k]; b.setAttribute('aria-pressed', String(ed.part === k)); b.addEventListener('click', () => { ed.part = k; paintEd(); }); pb.append(b); });
  const sb = $('#tSpheres'); sb.textContent = '';
  liveSpheres().forEach(sp => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(ed.spheres.has(sp.id)));
    const dot = document.createElement('i'); dot.style.background = sp.color; b.append(dot, document.createTextNode(sp.title));
    b.addEventListener('click', () => {
      /* сфера группы, из которой нажали «+», — только подсказка: первый выбор другой сферы её заменяет (29.11) */
      if(ed.softSphere && sp.id !== ed.softSphere && ed.spheres.size === 1 && ed.spheres.has(ed.softSphere)) ed.spheres.clear();
      ed.softSphere = null;
      ed.spheres.has(sp.id) ? ed.spheres.delete(sp.id) : ed.spheres.add(sp.id); paintEd(); }); sb.append(b); });
  if(!liveSpheres().length){ const p = document.createElement('p'); p.className = 'datainfo'; p.textContent = 'Сфер пока нет — дело попадёт во входящие'; sb.append(p); }
  const project = projectOf(ed.projectId);
  $('#tProjectName').textContent = project ? project.title || 'Без названия' : 'Без проекта';
  $('#tProject').setAttribute('aria-pressed', String(!!project));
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
$('#tMinus').addEventListener('click', () => { if(!ed) return; ed.delta = Math.max(-ed.baseSpent, ed.delta - 15); paintEd(); });
$('#tPlus').addEventListener('click', () => { if(!ed) return; ed.delta += 15; paintEd(); });
function closePop(){
  $('#tMoreBox').hidden = true; $('#tMore').setAttribute('aria-expanded', 'false');
  $('#tProjectPop').hidden = true; $('#tProject').setAttribute('aria-expanded', 'false');
}
function readHM(){ if(!ed) return; const v = Math.max(0, (parseInt($('#tH').value, 10) || 0) * 60 + (parseInt($('#tM').value, 10) || 0)); ed.delta = v - ed.baseSpent; const sp = v; }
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
      const gone = !(ibMode === 'some' ? isSomeday(rec) : isInbox(rec));
      if(gone) toast(ibMode === 'some' ? 'Получило дату — ушло из «когда-нибудь»' : 'Разложено — ушло из входящих');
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

