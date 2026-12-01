/* Карточка дела: создание и правка */
/* ===== Карточка дела: создание и правка ===== */
const PART_NAMES = {morning:'Утро', day:'День', evening:'Вечер', any:'Любое время'};
let ed = null;
function plusDays(day, n){ const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); }
function openTaskEd(id, part, from, preset){
  const t = id ? data.tasks.get(id) : null;
  const day = ymd(selDay || nowDay());
  ed = {id:id || null, part:t ? (t.dayPart || 'any') : (part || 'any'), date:t ? (t.date || null) : day,
        spheres:new Set(t ? (t.sphereIds || []).filter(x => sphereOf(x)) : []), delta:0, spentDay:t && t.date ? t.date : day, from:from || null};
  if(!t && preset && 'date' in preset) ed.date = preset.date;
  if(!t && preset){ (preset.sphereIds || []).filter(x => sphereOf(x)).forEach(x => ed.spheres.add(x)); ed.projectId = preset.projectId || null; ed.now = !!preset.now; ed.softSphere = [...ed.spheres][0] || null; }
  ed.baseSpent = id ? spentOn(id, ed.spentDay) : 0;
  $('#tTitle').value = t ? t.title || '' : ''; $('#tNote').value = t ? t.note || '' : '';
  closePop();
  $('#tMore').hidden = !t;
  $('#tNext').hidden = !(t && t.status === 'open' && projectOf(t.projectId));
  $('#tNext span').textContent = t && projectOf(t.projectId) && projectOf(t.projectId).nextTaskId === t.id ? 'Убрать из следующего шага' : 'Сделать следующим шагом';
  paintEd(); closeSheets(); openSheet('taskEd');
  if(!t) setTimeout(() => $('#tTitle').focus(), 320);
}
function paintEd(){
  const spent = ed.baseSpent + ed.delta;
  if(![document.activeElement].some(x => x && (x.id === 'tH' || x.id === 'tM'))){ $('#tH').value = Math.floor(spent / 60) || ''; $('#tM').value = spent % 60 || ''; }
  $('#tInbox').setAttribute('aria-pressed', String(!ed.spheres.size));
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
}
$('#tMinus').addEventListener('click', () => { if(!ed) return; ed.delta = Math.max(-ed.baseSpent, ed.delta - 15); paintEd(); });
$('#tPlus').addEventListener('click', () => { if(!ed) return; ed.delta += 15; paintEd(); });
function closePop(){ $('#tMoreBox').hidden = true; $('#tMore').setAttribute('aria-expanded', 'false'); }
function readHM(){ if(!ed) return; const v = Math.max(0, (parseInt($('#tH').value, 10) || 0) * 60 + (parseInt($('#tM').value, 10) || 0)); ed.delta = v - ed.baseSpent; const sp = v; }
['#tH','#tM'].forEach(id => { $(id).addEventListener('input', readHM); $(id).addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); e.target.blur(); } }); });
document.addEventListener('pointerdown', e => { if(!$('#tMoreBox').hidden && !e.target.closest('#tMoreBox,#tMore')) closePop(); });
$('#tInbox').addEventListener('click', () => { if(!ed) return; ed.spheres.clear(); paintEd(); });
$('#tMore').addEventListener('click', () => { if($('#tMoreBox').hidden){ $('#tMoreBox').hidden = false; $('#tMore').setAttribute('aria-expanded', 'true'); } else closePop(); });
$('#tTitle').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); saveTask(); } });
$('#tDone').addEventListener('click', () => saveTask());
async function saveTask(){
  if(!ed) return;
  const title = $('#tTitle').value.trim(), cur = ed.id ? data.tasks.get(ed.id) : null;
  if(!title && !cur){ closeSheets(); ed = null; return; }
  if(!canWrite()) return;
  const rec = Object.assign({}, cur || {status:'open', projectId:null, rating:null, carriedCount:0}, {
    title: title || cur.title, note: $('#tNote').value.trim(), sphereIds: [...ed.spheres], dayPart: ed.part, date: ed.date
  });
  if(!cur || cur.date !== ed.date){ rec.firstPlannedDate = ed.date; rec.carriedCount = 0; }
  if(!cur || cur.dayPart !== ed.part || cur.date !== ed.date){
    rec.order = 1 + Math.max(0, ...[...data.tasks.values()].filter(t => !t.deletedAt && t.date === ed.date && (t.dayPart || 'any') === ed.part && t.id !== rec.id).map(t => t.order || 0));
  }
  if(!rec.id) rec.id = newId();
  if(!cur){ if(ed.projectId) rec.projectId = ed.projectId; if(ed.now && rec.date) rec.nowDay = rec.date; }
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

